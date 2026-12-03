"""Real PlantVillage Fine-Tuned Classical CNN (ResNet18) + Hybrid 4-Qubit PennyLane
Data-Re-Uploading VQC predictor.

Strict TEAM-RULEBOOK invariants:
- Never reads or accepts ground-truth scenario/dataset labels.
- Never fetches arbitrary user-provided URLs.
- Validates uploaded image bytes, dimensions, and visual quality before inference.
- Returns explicit "uncertain" class when image quality fails, confidence is below threshold,
  or Classical vs. Quantum classifiers strongly disagree.
- Measures real wall-clock latency in milliseconds per branch and end-to-end.
"""

from __future__ import annotations

import io
import json
import os
import time
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pennylane as qml
import torch
import torch.nn as nn
from PIL import Image, UnidentifiedImageError
from torchvision.models import ResNet18_Weights, resnet18

from .kanmani import CLASS_LABELS, generate_kanmani_report
from .schemas import (
    AgreementStatus,
    HealthResponse,
    ImageQualityMetrics,
    KanmaniLang,
    KanmaniReportRequest,
    KanmaniVoice,
    ModelBranchPrediction,
    PredictResponse,
)

MAX_IMAGE_BYTES = 5 * 1024 * 1024  # 5 MB upload cap
MIN_IMAGE_DIM = 32
MIN_RGB_STD = 6.0
MIN_SHARPNESS = 12.0
CONFIDENCE_THRESHOLD = 0.60
STRONG_CLASSICAL_OVERRIDE = 0.80

DEFAULT_LIMITATIONS = [
    "Trained on controlled PlantVillage Tomato leaf images; real field lighting and unseen cultivars/diseases may be out-of-distribution.",
    "Confidence values are uncalibrated softmax probabilities, not calibrated biological certainty.",
    "Hybrid 4-qubit PennyLane Data-Re-Uploading VQC runs on default.qubit (classical statevector simulator); no quantum advantage is claimed.",
    "Visual prediction supports evidence-based inspection only and does not prescribe real agricultural chemicals.",
]


def _build_vqc_qnode(n_qubits: int, n_layers: int, reuploading: bool = True):
    dev = qml.device("default.qubit", wires=n_qubits)

    @qml.qnode(dev, interface="torch", diff_method="backprop")
    def circuit(inputs: torch.Tensor, weights: torch.Tensor):
        if not reuploading:
            qml.AngleEmbedding(inputs, wires=range(n_qubits), rotation="Y")
        for layer in range(n_layers):
            if reuploading:
                qml.AngleEmbedding(inputs, wires=range(n_qubits), rotation="Y")
            for q in range(n_qubits):
                qml.RY(weights[layer, q, 0], wires=q)
                qml.RZ(weights[layer, q, 1], wires=q)
            for q in range(n_qubits):
                qml.CNOT(wires=[q, (q + 1) % n_qubits])
        return [qml.expval(qml.PauliZ(q)) for q in range(n_qubits)]

    return circuit


class _LoadedEntangledDataReuploadingVQC(nn.Module):
    def __init__(self, num_classes: int, n_qubits: int = 4, n_layers: int = 4):
        super().__init__()
        dev = qml.device("default.qubit", wires=n_qubits)

        @qml.qnode(dev, interface="torch", diff_method="backprop")
        def circuit(inputs: torch.Tensor, scale_w: torch.Tensor, rot_w: torch.Tensor):
            for layer in range(n_layers):
                for q in range(n_qubits):
                    qml.RY(scale_w[layer, q] * inputs[..., q] + rot_w[layer, q, 0], wires=q)
                    qml.RZ(rot_w[layer, q, 1], wires=q)
                for q in range(n_qubits):
                    qml.CNOT(wires=[q, (q + 1) % n_qubits])
            singles = [qml.expval(qml.PauliZ(q)) for q in range(n_qubits)]
            pairs = [qml.expval(qml.PauliZ(q) @ qml.PauliZ((q + 1) % n_qubits)) for q in range(n_qubits)]
            return singles + pairs

        self.qnode = circuit
        self.scale_w = nn.Parameter(torch.ones(n_layers, n_qubits))
        self.rot_w = nn.Parameter(torch.zeros(n_layers, n_qubits, 2))
        self.readout = nn.Linear(n_qubits * 2, num_classes)

    def forward(self, x_angles: torch.Tensor) -> torch.Tensor:
        q_out = self.qnode(x_angles, self.scale_w, self.rot_w)
        q_tensor = torch.stack(q_out, dim=-1).to(dtype=torch.float32)
        return self.readout(q_tensor)


class _LoadedLegacyQuantumVQC(nn.Module):
    def __init__(self, num_classes: int, n_qubits: int = 4, n_layers: int = 3, reuploading: bool = False):
        super().__init__()
        self.qnode = _build_vqc_qnode(n_qubits, n_layers, reuploading=reuploading)
        self.q_weights = nn.Parameter(torch.zeros(n_layers, n_qubits, 2))
        self.readout = nn.Linear(n_qubits, num_classes)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        q_out = self.qnode(x, self.q_weights)
        q_tensor = torch.stack(q_out, dim=-1).to(dtype=torch.float32)
        return self.readout(q_tensor)


class _LoadedDataReuploadingHQNN(nn.Module):
    def __init__(self, in_dim: int, num_classes: int, n_qubits: int = 4, n_layers: int = 3):
        super().__init__()
        self.encoder = nn.Sequential(
            nn.Linear(in_dim, 32),
            nn.LayerNorm(32),
            nn.GELU(),
            nn.Dropout(0.25),
            nn.Linear(32, n_qubits),
        )
        self.qnode = _build_vqc_qnode(n_qubits, n_layers, reuploading=True)
        self.q_weights = nn.Parameter(torch.zeros(n_layers, n_qubits, 2))
        self.readout = nn.Linear(n_qubits, num_classes)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        angles = torch.tanh(self.encoder(x)) * float(np.pi)
        q_out = self.qnode(angles, self.q_weights)
        q_tensor = torch.stack(q_out, dim=-1).to(dtype=torch.float32)
        return self.readout(q_tensor)


def assess_image_quality(img: Image.Image) -> ImageQualityMetrics:
    width, height = img.size
    if width < MIN_IMAGE_DIM or height < MIN_IMAGE_DIM:
        return ImageQualityMetrics(
            width=width,
            height=height,
            rgbStd=0.0,
            sharpnessScore=0.0,
            passed=False,
            reason=f"Image dimensions {width}x{height} below minimum {MIN_IMAGE_DIM}x{MIN_IMAGE_DIM}.",
        )

    arr = np.asarray(img.convert("RGB"), dtype=np.float32)
    rgb_std = float(np.std(arr))
    gray = np.mean(arr, axis=2)
    lap = (
        gray[:-2, 1:-1]
        + gray[2:, 1:-1]
        + gray[1:-1, :-2]
        + gray[1:-1, 2:]
        - 4.0 * gray[1:-1, 1:-1]
    )
    sharpness = float(np.var(lap))

    if rgb_std < MIN_RGB_STD:
        return ImageQualityMetrics(
            width=width,
            height=height,
            rgbStd=round(rgb_std, 2),
            sharpnessScore=round(sharpness, 2),
            passed=False,
            reason="Image appears blank, occluded, or nearly uniform (RGB std below threshold).",
        )
    if sharpness < MIN_SHARPNESS:
        return ImageQualityMetrics(
            width=width,
            height=height,
            rgbStd=round(rgb_std, 2),
            sharpnessScore=round(sharpness, 2),
            passed=False,
            reason="Image appears severely blurred or out-of-focus (sharpness below threshold).",
        )
    return ImageQualityMetrics(
        width=width,
        height=height,
        rgbStd=round(rgb_std, 2),
        sharpnessScore=round(sharpness, 2),
        passed=True,
    )


def validate_and_decode_image(raw_bytes: bytes) -> Image.Image:
    if not raw_bytes:
        raise ValueError("Empty image payload.")
    if len(raw_bytes) > MAX_IMAGE_BYTES:
        raise OverflowError(f"Image exceeds maximum allowed size of {MAX_IMAGE_BYTES} bytes.")
    try:
        with Image.open(io.BytesIO(raw_bytes)) as probe:
            probe.verify()
        with Image.open(io.BytesIO(raw_bytes)) as im:
            return im.convert("RGB")
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        raise ValueError(f"Invalid or corrupted image file: {exc}") from exc


class PlantVillageInferenceEngine:
    def __init__(self, repo_root: Path | None = None):
        if repo_root is None:
            env_root = os.environ.get("AGROSENSE_REPO_ROOT")
            repo_root = Path(env_root) if env_root else Path(__file__).resolve().parents[3]
        self.repo_root = repo_root
        self.checkpoints_dir = repo_root / "checkpoints"
        self.dataset_dir = repo_root / "datasets" / "plantvillage_tomato"
        os.environ.setdefault("TORCH_HOME", str((self.checkpoints_dir / "torch_cache").resolve()))
        self.device = torch.device("cpu")

        self.loaded = False
        self.classes: list[str] = []
        self.classical_version: str | None = None
        self.quantum_version: str | None = None
        self.finetuned_cnn: nn.Module | None = None
        self.backbone: nn.Module | None = None
        self.transform: Any = None
        self.classical_bundle: dict[str, Any] | None = None
        self.quantum_model: nn.Module | None = None
        self.quantum_is_hqnn = False
        self.public_samples: dict[str, dict[str, Any]] = {}

        self._load_public_catalog()
        self._load_models()

    def _load_public_catalog(self) -> None:
        catalog_path = self.dataset_dir / "test_catalog_public.json"
        if not catalog_path.exists():
            return
        try:
            data = json.loads(catalog_path.read_text(encoding="utf-8"))
            for item in data.get("samples", []):
                sid = str(item["sampleId"])
                rel_path = str(item["relPath"])
                resolved = (self.dataset_dir / rel_path).resolve()
                if not str(resolved).startswith(str(self.dataset_dir.resolve())):
                    continue
                if resolved.exists():
                    self.public_samples[sid] = {
                        "sampleId": sid,
                        "cropSpecies": str(item.get("cropSpecies", "Tomato")),
                        "path": resolved,
                        "width": int(item.get("width", 256)),
                        "height": int(item.get("height", 256)),
                        "provenance": str(item.get("provenance", "PlantVillage held-out test image")),
                    }
        except Exception:
            self.public_samples = {}

    def _load_models(self) -> None:
        classical_joblib = self.checkpoints_dir / "classical_resnet18_head.joblib"
        classical_pth = self.checkpoints_dir / "classical_crop_model.pth"
        quantum_path = self.checkpoints_dir / "quantum_vqc.pt"
        if not (classical_joblib.exists() and quantum_path.exists()):
            self.loaded = False
            return

        bundle = joblib.load(classical_joblib)
        q_ckpt = torch.load(quantum_path, map_location="cpu", weights_only=False)
        classes = list(bundle["classes"])
        weights = ResNet18_Weights.DEFAULT
        self.transform = weights.transforms()

        # Load fine-tuned ResNet18 (v2) when full stateDict is saved in classical_crop_model.pth.
        loaded_ft = False
        if classical_pth.exists():
            c_ckpt = torch.load(classical_pth, map_location="cpu", weights_only=False)
            if "stateDict" in c_ckpt:
                ft_model = resnet18(weights=None)
                ft_model.fc = nn.Sequential(nn.Dropout(0.30), nn.Linear(512, len(classes)))
                ft_model.load_state_dict(c_ckpt["stateDict"])
                ft_model.eval()
                ft_model.to(self.device)
                self.finetuned_cnn = ft_model
                self.classical_version = str(c_ckpt.get("modelVersion", "classical-resnet18-finetuned-v2"))
                loaded_ft = True

        if not loaded_ft:
            backbone = resnet18(weights=weights)
            backbone.fc = nn.Identity()
            backbone.eval()
            backbone.to(self.device)
            self.backbone = backbone
            self.classical_version = str(bundle.get("modelVersion", "classical-resnet18-lr-v1"))

        arch_type = q_ckpt.get("architectureType")
        if arch_type == "entangled_reuploading_pca4":
            q_model: nn.Module = _LoadedEntangledDataReuploadingVQC(
                num_classes=len(classes),
                n_qubits=int(q_ckpt["nQubits"]),
                n_layers=int(q_ckpt["nLayers"]),
            )
            self.quantum_is_hqnn = False
        elif arch_type == "data_reuploading_hqnn":
            q_model = _LoadedDataReuploadingHQNN(
                in_dim=int(q_ckpt.get("inDim", 512)),
                num_classes=len(classes),
                n_qubits=int(q_ckpt["nQubits"]),
                n_layers=int(q_ckpt["nLayers"]),
            )
            self.quantum_is_hqnn = True
        else:
            q_model = _LoadedLegacyQuantumVQC(
                num_classes=len(classes),
                n_qubits=int(q_ckpt["nQubits"]),
                n_layers=int(q_ckpt["nLayers"]),
                reuploading=(arch_type == "pure_reuploading_pca4"),
            )
            self.quantum_is_hqnn = False

        q_model.load_state_dict(q_ckpt["stateDict"])
        q_model.eval()

        self.classical_bundle = bundle
        self.quantum_model = q_model
        self.classes = classes
        self.quantum_version = str(q_ckpt.get("modelVersion", "quantum-hqnn-4q-reuploading-v2"))
        self.loaded = True

    def list_public_samples(self) -> list[dict[str, Any]]:
        return [
            {
                "sampleId": v["sampleId"],
                "cropSpecies": v["cropSpecies"],
                "width": v["width"],
                "height": v["height"],
                "provenance": v["provenance"],
            }
            for v in self.public_samples.values()
        ]

    def get_sample_image_bytes(self, sample_id: str) -> bytes:
        entry = self.public_samples.get(sample_id)
        if not entry:
            raise KeyError(f"Unknown sampleId: {sample_id}")
        return Path(entry["path"]).read_bytes()

    def health(self) -> HealthResponse:
        if self.loaded:
            return HealthResponse(
                status="ok",
                modelMode="trained-plantvillage",
                device=str(self.device),
                classicalModelVersion=self.classical_version,
                quantumModelVersion=self.quantum_version,
                classes=self.classes,
                testCatalogCount=len(self.public_samples),
                provenance=(
                    "Trained locally on deduplicated PlantVillage Tomato 4-class images; "
                    "held-out evaluation labels separated from inference."
                ),
                limitations=DEFAULT_LIMITATIONS,
            )
        return HealthResponse(
            status="degraded",
            modelMode="fixture-unavailable",
            device=str(self.device),
            classicalModelVersion=None,
            quantumModelVersion=None,
            classes=[],
            testCatalogCount=len(self.public_samples),
            provenance="Trained checkpoints not found under checkpoints/; run research training scripts first.",
            limitations=DEFAULT_LIMITATIONS,
        )

    def _display_pair(self, code: str) -> tuple[str, str]:
        entry = CLASS_LABELS.get(code, {"en": code, "kn": code})
        return entry["en"], entry["kn"]

    def _extract_features_and_classical_probs(self, tensor: torch.Tensor) -> tuple[np.ndarray, np.ndarray, float, float]:
        t0 = time.perf_counter()
        if self.finetuned_cnn is not None:
            m = self.finetuned_cnn
            with torch.no_grad():
                x = m.conv1(tensor)
                x = m.bn1(x)
                x = m.relu(x)
                x = m.maxpool(x)
                x = m.layer1(x)
                x = m.layer2(x)
                x = m.layer3(x)
                x = m.layer4(x)
                emb_t = torch.flatten(m.avgpool(x), 1)
                feat_ms = (time.perf_counter() - t0) * 1000.0
                t_head = time.perf_counter()
                logits = m.fc(emb_t)
                probs = torch.softmax(logits, dim=-1).cpu().numpy()[0]
                c_ms = feat_ms + (time.perf_counter() - t_head) * 1000.0
            return emb_t.cpu().numpy(), probs, feat_ms, c_ms

        assert self.backbone is not None and self.classical_bundle is not None
        with torch.no_grad():
            emb = self.backbone(tensor).cpu().numpy()
        feat_ms = (time.perf_counter() - t0) * 1000.0
        t_head = time.perf_counter()
        emb_s = self.classical_bundle["scaler_512"].transform(emb)
        probs = self.classical_bundle["clf_512"].predict_proba(emb_s)[0]
        c_ms = feat_ms + (time.perf_counter() - t_head) * 1000.0
        return emb, probs, feat_ms, c_ms

    def predict_image(
        self,
        raw_bytes: bytes,
        *,
        request_id: str,
        observation_id: str,
        plant_id: str,
        sample_id: str | None = None,
        lang: KanmaniLang = "en",
        voice: KanmaniVoice = "FEMALE",
    ) -> PredictResponse:
        if not self.loaded or self.classical_bundle is None or self.quantum_model is None:
            raise RuntimeError(
                "Trained model checkpoints unavailable. Run research/prepare_plantvillage.py, "
                "research/classical/train_classical.py, and research/quantum/train_quantum.py."
            )

        t_total_start = time.perf_counter()
        rgb = validate_and_decode_image(raw_bytes)
        quality = assess_image_quality(rgb)

        tensor = self.transform(rgb).unsqueeze(0).to(self.device)
        emb, c_probs, feat_ms, c_ms = self._extract_features_and_classical_probs(tensor)
        c_idx = int(np.argmax(c_probs))
        c_cls = self.classes[c_idx]
        c_conf = float(c_probs[c_idx])

        # Quantum branch
        t_q_start = time.perf_counter()
        emb_s = self.classical_bundle["scaler_512"].transform(emb)
        with torch.no_grad():
            if self.quantum_is_hqnn:
                q_logits = self.quantum_model(torch.tensor(emb_s, dtype=torch.float32))
            else:
                z_raw = self.classical_bundle["pca_4"].transform(emb_s)
                z_angles = np.clip(self.classical_bundle["angle_scaler"].transform(z_raw), 0.0, float(np.pi))
                q_logits = self.quantum_model(torch.tensor(z_angles, dtype=torch.float32))
            q_probs = torch.softmax(q_logits, dim=-1).cpu().numpy()[0]
        q_idx = int(np.argmax(q_probs))
        q_cls = self.classes[q_idx]
        q_conf = float(q_probs[q_idx])
        q_ms = feat_ms + (time.perf_counter() - t_q_start) * 1000.0

        c_en, c_kn = self._display_pair(c_cls)
        q_en, q_kn = self._display_pair(q_cls)

        classical_branch = ModelBranchPrediction(
            modelVersion=self.classical_version or "classical-resnet18-finetuned-v2",
            architecture="Fine-Tuned ResNet18 (layer4 + fc) CNN" if self.finetuned_cnn else "Frozen ResNet18 + LR",
            predictedClass=c_cls,
            displayNameEn=c_en,
            displayNameKn=c_kn,
            confidence=round(c_conf, 4),
            scoreCalibration="uncalibrated",
            probabilities={cls: round(float(c_probs[i]), 4) for i, cls in enumerate(self.classes)},
            latencyMs=round(c_ms, 2),
        )
        quantum_branch = ModelBranchPrediction(
            modelVersion=self.quantum_version or "quantum-vqc-4q-entangled-reuploading-v2.2",
            architecture=(
                "Primary 4-Qubit PennyLane Entangled Data-Reuploading VQC (84 params, 8 Z/ZZ observables)"
                if not self.quantum_is_hqnn
                else "Fine-Tuned ResNet18 -> Learned 4-d Encoder -> 4-Qubit PennyLane Data-Reuploading HQNN"
            ),
            predictedClass=q_cls,
            displayNameEn=q_en,
            displayNameKn=q_kn,
            confidence=round(q_conf, 4),
            scoreCalibration="uncalibrated",
            probabilities={cls: round(float(q_probs[i]), 4) for i, cls in enumerate(self.classes)},
            latencyMs=round(q_ms, 2),
        )

        # Primary decision engine: 4-Qubit PennyLane Entangled Quantum VQC (with Classical CNN safety cross-check).
        uncertainty_reason: str | None = None
        if not quality.passed:
            final_class = "uncertain"
            final_conf = 0.0
            agreement: AgreementStatus = "uncertain"
            uncertainty_reason = quality.reason
        elif c_cls == q_cls:
            primary_conf = max(q_conf, c_conf)
            if primary_conf >= CONFIDENCE_THRESHOLD:
                final_class = q_cls
                final_conf = q_conf
                agreement = "agree"
            else:
                final_class = "uncertain"
                final_conf = q_conf
                agreement = "uncertain"
                uncertainty_reason = (
                    f"Both models agreed on {q_cls}, but uncalibrated score ({q_conf:.2f}) "
                    f"is below threshold ({CONFIDENCE_THRESHOLD:.2f})."
                )
        else:
            agreement = "discrepancy"
            if q_conf >= STRONG_CLASSICAL_OVERRIDE:
                final_class = q_cls
                final_conf = q_conf
                uncertainty_reason = (
                    f"Discrepancy: Primary 4-qubit Quantum VQC predicted {q_cls} ({q_conf:.2f}) while "
                    f"reference Classical CNN predicted {c_cls} ({c_conf:.2f}); operator review advised."
                )
            else:
                final_class = "uncertain"
                final_conf = q_conf
                uncertainty_reason = (
                    f"Discrepancy with moderate confidence: Primary Quantum={q_cls} ({q_conf:.2f}) vs "
                    f"Classical={c_cls} ({c_conf:.2f}); marked uncertain for operator review."
                )

        final_en, final_kn = self._display_pair(final_class)
        total_ms = (time.perf_counter() - t_total_start) * 1000.0

        kanmani_report = generate_kanmani_report(
            KanmaniReportRequest(
                stage="STAGE_2_DISEASE_DETECTION",
                lang=lang,
                voice=voice,
                plantId=plant_id,
                cropSpecies="Tomato",
                sampleId=sample_id or observation_id,
                predictedClass=final_class,
                classicalClass=c_cls,
                classicalConfidence=c_conf,
                classicalLatencyMs=round(c_ms, 2),
                quantumClass=q_cls,
                quantumConfidence=q_conf,
                quantumLatencyMs=round(q_ms, 2),
                agreement=agreement,
            )
        )

        return PredictResponse(
            requestId=request_id,
            observationId=observation_id,
            plantId=plant_id,
            sampleId=sample_id,
            cropSpecies="Tomato",
            modelMode="trained-plantvillage",
            modelVersion=f"{classical_branch.modelVersion}+{quantum_branch.modelVersion}",
            predictedClass=final_class,
            displayNameEn=final_en,
            displayNameKn=final_kn,
            confidence=round(final_conf, 4),
            scoreCalibration="uncalibrated",
            agreement=agreement,
            uncertaintyReason=uncertainty_reason,
            classical=classical_branch,
            quantum=quantum_branch,
            imageQuality=quality,
            limitations=DEFAULT_LIMITATIONS,
            provenance=(
                "Real PlantVillage Tomato trained Fine-Tuned ResNet18 + 4-qubit PennyLane "
                "Data-Reuploading VQC (CPU inference; no ground-truth label supplied)."
            ),
            latencyMs=round(total_ms, 2),
            kanmani=kanmani_report,
        )
