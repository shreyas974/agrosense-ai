"""Real PlantVillage Classical CNN (ResNet18) + PennyLane 4-Qubit VQC predictor.

Strict TEAM-RULEBOOK invariants:
- Never reads or accepts ground-truth scenario/dataset labels.
- Never fetches arbitrary user-provided URLs.
- Validates uploaded image bytes, dimensions, and basic visual quality before inference.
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
    "Quantum 4-qubit VQC runs on PennyLane default.qubit (classical statevector simulator) over 4-d PCA features; no quantum advantage is claimed.",
    "Visual prediction supports evidence-based inspection only and does not prescribe real agricultural chemicals.",
]


def _build_vqc_qnode(n_qubits: int, n_layers: int):
    dev = qml.device("default.qubit", wires=n_qubits)

    @qml.qnode(dev, interface="torch", diff_method="backprop")
    def circuit(inputs: torch.Tensor, weights: torch.Tensor):
        qml.AngleEmbedding(inputs, wires=range(n_qubits), rotation="Y")
        for layer in range(n_layers):
            for q in range(n_qubits):
                qml.RY(weights[layer, q, 0], wires=q)
                qml.RZ(weights[layer, q, 1], wires=q)
            for q in range(n_qubits):
                qml.CNOT(wires=[q, (q + 1) % n_qubits])
        return [qml.expval(qml.PauliZ(q)) for q in range(n_qubits)]

    return circuit


class _LoadedQuantumVQC(nn.Module):
    def __init__(self, num_classes: int, n_qubits: int = 4, n_layers: int = 3):
        super().__init__()
        self.qnode = _build_vqc_qnode(n_qubits, n_layers)
        self.q_weights = nn.Parameter(torch.zeros(n_layers, n_qubits, 2))
        self.readout = nn.Linear(n_qubits, num_classes)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        q_out = self.qnode(x, self.q_weights)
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
    # Discrete Laplacian energy as deterministic sharpness proxy.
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
        self.backbone: nn.Module | None = None
        self.transform: Any = None
        self.classical_bundle: dict[str, Any] | None = None
        self.quantum_model: _LoadedQuantumVQC | None = None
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
                # Deliberately ignore any label field even if tampered with.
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
        classical_path = self.checkpoints_dir / "classical_resnet18_head.joblib"
        quantum_path = self.checkpoints_dir / "quantum_vqc.pt"
        if not (classical_path.exists() and quantum_path.exists()):
            self.loaded = False
            return

        bundle = joblib.load(classical_path)
        q_ckpt = torch.load(quantum_path, map_location="cpu", weights_only=False)

        weights = ResNet18_Weights.DEFAULT
        backbone = resnet18(weights=weights)
        backbone.fc = nn.Identity()
        backbone.eval()
        backbone.to(self.device)
        for p in backbone.parameters():
            p.requires_grad_(False)

        classes = list(bundle["classes"])
        q_model = _LoadedQuantumVQC(
            num_classes=len(classes),
            n_qubits=int(q_ckpt["nQubits"]),
            n_layers=int(q_ckpt["nLayers"]),
        )
        q_model.load_state_dict(q_ckpt["stateDict"])
        q_model.eval()

        self.backbone = backbone
        self.transform = weights.transforms()
        self.classical_bundle = bundle
        self.quantum_model = q_model
        self.classes = classes
        self.classical_version = str(bundle.get("modelVersion", "classical-resnet18-lr-v1"))
        self.quantum_version = str(q_ckpt.get("modelVersion", "quantum-vqc-4q-pennylane-v1"))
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
        if not self.loaded or self.backbone is None or self.classical_bundle is None or self.quantum_model is None:
            raise RuntimeError(
                "Trained model checkpoints unavailable. Run research/prepare_plantvillage.py, "
                "research/classical/train_classical.py, and research/quantum/train_quantum.py."
            )

        t_total_start = time.perf_counter()
        rgb = validate_and_decode_image(raw_bytes)
        quality = assess_image_quality(rgb)

        # Shared frozen CNN embedding extraction.
        t_feat_start = time.perf_counter()
        with torch.no_grad():
            tensor = self.transform(rgb).unsqueeze(0).to(self.device)
            emb = self.backbone(tensor).cpu().numpy()
        feat_ms = (time.perf_counter() - t_feat_start) * 1000.0

        # Classical branch: ResNet18 512-d + StandardScaler + LogisticRegression.
        t_c_start = time.perf_counter()
        scaler_512 = self.classical_bundle["scaler_512"]
        clf_512 = self.classical_bundle["clf_512"]
        emb_s = scaler_512.transform(emb)
        c_probs = clf_512.predict_proba(emb_s)[0]
        c_idx = int(np.argmax(c_probs))
        c_cls = self.classes[c_idx]
        c_conf = float(c_probs[c_idx])
        c_ms = feat_ms + (time.perf_counter() - t_c_start) * 1000.0

        # Quantum branch: same 512-d scaled embedding -> PCA(4) -> [0, pi] -> PennyLane 4-qubit VQC.
        t_q_start = time.perf_counter()
        pca_4 = self.classical_bundle["pca_4"]
        angle_scaler = self.classical_bundle["angle_scaler"]
        z_raw = pca_4.transform(emb_s)
        z_angles = np.clip(angle_scaler.transform(z_raw), 0.0, float(np.pi))
        with torch.no_grad():
            q_logits = self.quantum_model(torch.tensor(z_angles, dtype=torch.float32))
            q_probs = torch.softmax(q_logits, dim=-1).cpu().numpy()[0]
        q_idx = int(np.argmax(q_probs))
        q_cls = self.classes[q_idx]
        q_conf = float(q_probs[q_idx])
        q_ms = feat_ms + (time.perf_counter() - t_q_start) * 1000.0

        c_en, c_kn = self._display_pair(c_cls)
        q_en, q_kn = self._display_pair(q_cls)

        classical_branch = ModelBranchPrediction(
            modelVersion=self.classical_version or "classical-resnet18-lr-v1",
            architecture="Frozen ResNet18 (512-d) + LogisticRegression",
            predictedClass=c_cls,
            displayNameEn=c_en,
            displayNameKn=c_kn,
            confidence=round(c_conf, 4),
            scoreCalibration="uncalibrated",
            probabilities={cls: round(float(c_probs[i]), 4) for i, cls in enumerate(self.classes)},
            latencyMs=round(c_ms, 2),
        )
        quantum_branch = ModelBranchPrediction(
            modelVersion=self.quantum_version or "quantum-vqc-4q-pennylane-v1",
            architecture="Frozen ResNet18 -> PCA(4) -> 4-qubit PennyLane VQC",
            predictedClass=q_cls,
            displayNameEn=q_en,
            displayNameKn=q_kn,
            confidence=round(q_conf, 4),
            scoreCalibration="uncalibrated",
            probabilities={cls: round(float(q_probs[i]), 4) for i, cls in enumerate(self.classes)},
            latencyMs=round(q_ms, 2),
        )

        uncertainty_reason: str | None = None
        if not quality.passed:
            final_class = "uncertain"
            final_conf = 0.0
            agreement: AgreementStatus = "uncertain"
            uncertainty_reason = quality.reason
        elif c_cls == q_cls:
            if c_conf >= CONFIDENCE_THRESHOLD:
                final_class = c_cls
                final_conf = c_conf
                agreement = "agree"
            else:
                final_class = "uncertain"
                final_conf = c_conf
                agreement = "uncertain"
                uncertainty_reason = (
                    f"Both models agreed on {c_cls}, but uncalibrated score ({c_conf:.2f}) "
                    f"is below threshold ({CONFIDENCE_THRESHOLD:.2f})."
                )
        else:
            agreement = "discrepancy"
            if c_conf >= STRONG_CLASSICAL_OVERRIDE:
                final_class = c_cls
                final_conf = c_conf
                uncertainty_reason = (
                    f"Discrepancy: Classical CNN predicted {c_cls} ({c_conf:.2f}) while "
                    f"4-qubit Quantum VQC predicted {q_cls} ({q_conf:.2f}); operator review advised."
                )
            else:
                final_class = "uncertain"
                final_conf = c_conf
                uncertainty_reason = (
                    f"Discrepancy with moderate confidence: Classical={c_cls} ({c_conf:.2f}) vs "
                    f"Quantum={q_cls} ({q_conf:.2f}); marked uncertain for operator review."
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
                "Real PlantVillage Tomato trained Classical ResNet18 + 4-qubit PennyLane VQC "
                "(CPU inference; no ground-truth label supplied)."
            ),
            latencyMs=round(total_ms, 2),
            kanmani=kanmani_report,
        )
