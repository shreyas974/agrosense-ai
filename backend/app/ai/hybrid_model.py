"""Hybrid Classical + Quantum ensemble disease classifier."""

from typing import Any, Dict, Tuple

import numpy as np

from app.ai.classical_model import DISEASE_CLASSES, ClassicalDiseaseModel
from app.ai.quantum_model import QuantumDiseaseModel


class HybridDiseaseModel:
    """
    Combines Classical Random Forest probabilities (65%) and Quantum VQC Kernel
    probabilities (35%) into a unified hybrid prediction.
    """

    def __init__(
        self,
        classical_model: ClassicalDiseaseModel,
        quantum_model: QuantumDiseaseModel,
        classical_weight: float = 0.65,
    ) -> None:
        self.model_key = "hybrid"
        self.model_label = "Hybrid Classical + Quantum ML (Demo Ensemble)"
        self.is_demo_predictor = True
        self.classical_model = classical_model
        self.quantum_model = quantum_model
        self.classical_weight = classical_weight
        self.quantum_weight = 1.0 - classical_weight

    def predict(
        self, features: np.ndarray, crop_hint: str | None = None
    ) -> Tuple[Dict[str, Any], Dict[str, float]]:
        c_probs = self.classical_model.predict_proba(features)
        q_probs = self.quantum_model.predict_proba(features)
        fused = (self.classical_weight * c_probs) + (self.quantum_weight * q_probs)
        fused = fused / np.sum(fused)

        best_idx = int(np.argmax(fused))
        chosen = dict(DISEASE_CLASSES[best_idx])

        if crop_hint and crop_hint.strip():
            chosen["crop_name"] = crop_hint.strip()

        confidence = round(float(fused[best_idx]) * 100.0, 2)
        prob_map = {
            f"{cls['crop_name']} - {cls['disease_name']}": round(float(p) * 100.0, 2)
            for cls, p in zip(DISEASE_CLASSES, fused)
        }
        result = {
            **chosen,
            "confidence": confidence,
            "model_used": self.model_key,
            "model_label": self.model_label,
            "is_demo_predictor": self.is_demo_predictor,
            "model_note": (
                "Hybrid Demo Predictor fusing Classical Random Forest (65%) with a 4-qubit "
                "simulated Variational Quantum Circuit kernel (35%)."
            ),
        }
        return result, prob_map
