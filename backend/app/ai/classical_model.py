"""Classical Machine Learning disease classification model (scikit-learn RandomForest + modular CNN/PyTorch hook)."""

from typing import Any, Dict, List, Tuple

import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.preprocessing import StandardScaler


# Target classes aligned with SQLite disease knowledge base
DISEASE_CLASSES: List[Dict[str, Any]] = [
    {"crop_name": "Tomato", "disease_name": "Healthy", "is_healthy": True, "severity": "None"},
    {"crop_name": "Tomato", "disease_name": "Early Blight", "is_healthy": False, "severity": "Moderate"},
    {"crop_name": "Potato", "disease_name": "Late Blight", "is_healthy": False, "severity": "High"},
    {"crop_name": "Corn (Maize)", "disease_name": "Common Rust", "is_healthy": False, "severity": "Moderate"},
    {"crop_name": "Apple", "disease_name": "Powdery Mildew", "is_healthy": False, "severity": "Moderate"},
    {"crop_name": "Rice", "disease_name": "Bacterial Leaf Blight", "is_healthy": False, "severity": "High"},
]


# Synthetic prototype centers over the 9 botanical features:
# [greenness_index, chlorosis_ratio, necrotic_spot_ratio, rust_hue_ratio,
#  mildew_white_ratio, edge_density, mean_r, mean_g, mean_b]
_PROTOTYPES = np.array(
    [
        # 0: Healthy (high greenness, low lesion/chlorosis/rust/mildew)
        [0.72, 0.02, 0.02, 0.01, 0.02, 0.14, 0.22, 0.56, 0.20],
        # 1: Early Blight (moderate chlorosis halo + dark concentric necrotic spots + higher edge density)
        [0.42, 0.24, 0.20, 0.05, 0.03, 0.34, 0.44, 0.42, 0.20],
        # 2: Late Blight (dark water-soaked necrotic blotches, low greenness)
        [0.28, 0.12, 0.36, 0.03, 0.04, 0.28, 0.29, 0.27, 0.22],
        # 3: Common Rust (orange-brown pustules, elevated rust_hue_ratio)
        [0.40, 0.14, 0.08, 0.28, 0.02, 0.30, 0.52, 0.38, 0.18],
        # 4: Powdery Mildew (white-gray powdery surface coating)
        [0.46, 0.06, 0.04, 0.01, 0.35, 0.24, 0.56, 0.62, 0.54],
        # 5: Bacterial Leaf Blight (strong straw-yellow chlorosis streaks)
        [0.36, 0.38, 0.09, 0.04, 0.08, 0.22, 0.56, 0.52, 0.24],
    ],
    dtype=np.float64,
)


class ClassicalDiseaseModel:
    """
    Demo Classical ML Predictor using scikit-learn RandomForestClassifier trained on
    calibrated botanical spectral/lesion prototype distributions.

    Integration note: Replace `_train_demo_classifier` with `joblib.load("plant_model.pkl")`
    or a TensorFlow/PyTorch CNN backbone when real PlantVillage weights are supplied.
    """

    def __init__(self) -> None:
        self.model_key = "classical"
        self.model_label = "Classical ML (Random Forest Demo Predictor)"
        self.is_demo_predictor = True
        self.scaler = StandardScaler()
        self.classifier = self._train_demo_classifier()

    def _train_demo_classifier(self) -> RandomForestClassifier:
        rng = np.random.default_rng(42)
        samples_per_class = 80
        X_list = []
        y_list = []

        spread = np.array([0.07, 0.05, 0.05, 0.04, 0.05, 0.06, 0.07, 0.07, 0.06])
        for class_idx, center in enumerate(_PROTOTYPES):
            noise = rng.normal(loc=0.0, scale=spread, size=(samples_per_class, len(center)))
            pts = np.clip(center + noise, 0.0, 1.0)
            X_list.append(pts)
            y_list.append(np.full(samples_per_class, class_idx, dtype=np.int64))

        X = np.vstack(X_list)
        y = np.concatenate(y_list)
        X_scaled = self.scaler.fit_transform(X)

        clf = RandomForestClassifier(
            n_estimators=120,
            max_depth=8,
            random_state=42,
        )
        clf.fit(X_scaled, y)
        return clf

    def predict_proba(self, features: np.ndarray) -> np.ndarray:
        scaled = self.scaler.transform(features.reshape(1, -1))
        probs = self.classifier.predict_proba(scaled)[0]
        return probs

    def predict(
        self, features: np.ndarray, crop_hint: str | None = None
    ) -> Tuple[Dict[str, Any], Dict[str, float]]:
        probs = self.predict_proba(features)
        best_idx = int(np.argmax(probs))
        chosen = dict(DISEASE_CLASSES[best_idx])

        if crop_hint and crop_hint.strip():
            # Allow user/farmer crop metadata to refine host crop when provided
            chosen["crop_name"] = crop_hint.strip()

        confidence = round(float(probs[best_idx]) * 100.0, 2)
        prob_map = {
            f"{cls['crop_name']} - {cls['disease_name']}": round(float(p) * 100.0, 2)
            for cls, p in zip(DISEASE_CLASSES, probs)
        }
        result = {
            **chosen,
            "confidence": confidence,
            "model_used": self.model_key,
            "model_label": self.model_label,
            "is_demo_predictor": self.is_demo_predictor,
            "model_note": (
                "Demo Classical Random Forest trained on synthetic botanical spectral/lesion "
                "prototypes for hackathon testing. Connect a trained PlantVillage CNN/RF model for production."
            ),
        }
        return result, prob_map
