"""Unified AI model registry and prediction facade."""

from typing import Any, Dict, List, Optional, Tuple

from app.ai.classical_model import ClassicalDiseaseModel
from app.ai.hybrid_model import HybridDiseaseModel
from app.ai.preprocessing import preprocess_leaf_image
from app.ai.quantum_model import QISKIT_AVAILABLE, QuantumDiseaseModel


class DiseasePredictorRegistry:
    """Singleton registry holding Classical, Quantum, and Hybrid predictors."""

    def __init__(self) -> None:
        self.classical = ClassicalDiseaseModel()
        self.quantum = QuantumDiseaseModel()
        self.hybrid = HybridDiseaseModel(self.classical, self.quantum)
        self._models = {
            "classical": self.classical,
            "quantum": self.quantum,
            "hybrid": self.hybrid,
        }

    def list_models(self) -> List[Dict[str, Any]]:
        return [
            {
                "key": "classical",
                "label": self.classical.model_label,
                "is_demo_predictor": self.classical.is_demo_predictor,
                "description": "Scikit-learn Random Forest over 9 botanical color, lesion, and texture features.",
            },
            {
                "key": "quantum",
                "label": self.quantum.model_label,
                "is_demo_predictor": self.quantum.is_demo_predictor,
                "description": (
                    "4-qubit angle-encoded variational quantum circuit simulator "
                    f"({'Qiskit Statevector' if QISKIT_AVAILABLE else 'NumPy Statevector fallback'})."
                ),
            },
            {
                "key": "hybrid",
                "label": self.hybrid.model_label,
                "is_demo_predictor": self.hybrid.is_demo_predictor,
                "description": "Calibrated 65% Classical RF + 35% Quantum VQC kernel fusion.",
            },
        ]

    def predict_from_bytes(
        self,
        image_bytes: bytes,
        filename: str,
        model_type: str = "hybrid",
        crop_hint: Optional[str] = None,
    ) -> Tuple[Dict[str, Any], Dict[str, float], Dict[str, Any]]:
        key = (model_type or "hybrid").lower()
        if key not in self._models:
            key = "hybrid"

        features, summary = preprocess_leaf_image(image_bytes, filename=filename)
        prediction, prob_map = self._models[key].predict(features, crop_hint=crop_hint)
        return prediction, prob_map, summary


predictor_registry = DiseasePredictorRegistry()
