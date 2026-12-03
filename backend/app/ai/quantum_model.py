"""Quantum Machine Learning disease classification adapter (Qiskit-compatible + honest statevector simulator)."""

from typing import Any, Dict, Tuple

import numpy as np

from app.ai.classical_model import DISEASE_CLASSES, _PROTOTYPES

try:
    import qiskit  # type: ignore
    from qiskit import QuantumCircuit  # type: ignore
    from qiskit.quantum_info import Statevector  # type: ignore

    QISKIT_AVAILABLE = True
except Exception:
    QISKIT_AVAILABLE = False


def _ry_gate(theta: float) -> np.ndarray:
    c = np.cos(theta / 2.0)
    s = np.sin(theta / 2.0)
    return np.array([[c, -s], [s, c]], dtype=np.complex128)


def _rz_gate(theta: float) -> np.ndarray:
    return np.array(
        [[np.exp(-0.5j * theta), 0.0], [0.0, np.exp(0.5j * theta)]],
        dtype=np.complex128,
    )


def _apply_single_qubit(state: np.ndarray, gate: np.ndarray, qubit: int, n_qubits: int) -> np.ndarray:
    tensor = state.reshape([2] * n_qubits)
    axes = [qubit] + [i for i in range(n_qubits) if i != qubit]
    inv_axes = np.argsort(axes)
    permuted = np.transpose(tensor, axes).reshape(2, -1)
    updated = (gate @ permuted).reshape([2] * n_qubits)
    return np.transpose(updated, inv_axes).reshape(-1)


def _apply_cnot(state: np.ndarray, control: int, target: int, n_qubits: int) -> np.ndarray:
    new_state = state.copy()
    for idx in range(1 << n_qubits):
        ctrl_bit = (idx >> (n_qubits - 1 - control)) & 1
        if ctrl_bit == 1:
            flipped = idx ^ (1 << (n_qubits - 1 - target))
            if idx < flipped:
                new_state[idx], new_state[flipped] = state[flipped], state[idx]
    return new_state


def _measure_z_expectations(state: np.ndarray, n_qubits: int) -> np.ndarray:
    probs = np.abs(state) ** 2
    exps = np.zeros(n_qubits, dtype=np.float64)
    for q in range(n_qubits):
        shift = n_qubits - 1 - q
        for idx, p in enumerate(probs):
            bit = (idx >> shift) & 1
            exps[q] += p if bit == 0 else -p
    return exps


class QuantumDiseaseModel:
    """
    Modular Quantum ML Predictor (4-qubit Angle-Encoded Variational Quantum Circuit).

    Honesty & transparency guarantee:
    - If `qiskit` is installed, runs a real Qiskit QuantumCircuit + Statevector simulation.
    - Otherwise, executes an equivalent exact 4-qubit NumPy statevector simulation locally.
    - Explicitly marks `is_demo_predictor=True` and clearly states that this is a simulated
      variational quantum circuit with calibrated demo prototype alignment (not IBM Quantum hardware).
    """

    def __init__(self) -> None:
        self.model_key = "quantum"
        self.n_qubits = 4
        self.qiskit_available = QISKIT_AVAILABLE
        self.is_demo_predictor = True
        self.model_label = (
            "Quantum ML (Qiskit VQC Simulator - Demo)"
            if QISKIT_AVAILABLE
            else "Quantum ML (4-Qubit Statevector Demo Simulator)"
        )
        # Precompute quantum circuit embeddings for each disease prototype
        self._prototype_embeddings = np.vstack(
            [self._encode_and_run_circuit(proto) for proto in _PROTOTYPES]
        )

    def _angles_from_features(self, features: np.ndarray) -> np.ndarray:
        # Map 9 botanical features -> 4 rotation angles in [0, pi]
        f = np.clip(features, 0.0, 1.0)
        a0 = np.pi * (0.7 * f[0] + 0.3 * (1.0 - f[2]))  # Vitality vs necrosis
        a1 = np.pi * (0.65 * f[1] + 0.35 * f[5])         # Chlorosis & edge texture
        a2 = np.pi * (0.75 * f[3] + 0.25 * f[6])         # Rust hue & red channel
        a3 = np.pi * (0.75 * f[4] + 0.25 * f[8])         # Mildew coating & blue reflectance
        return np.array([a0, a1, a2, a3], dtype=np.float64)

    def _encode_and_run_circuit(self, features: np.ndarray) -> np.ndarray:
        angles = self._angles_from_features(features)
        if QISKIT_AVAILABLE:
            qc = QuantumCircuit(self.n_qubits)
            for q in range(self.n_qubits):
                qc.ry(float(angles[q]), q)
                qc.rz(float(angles[q] * 0.5), q)
            for q in range(self.n_qubits - 1):
                qc.cx(q, q + 1)
            qc.cx(self.n_qubits - 1, 0)
            for q in range(self.n_qubits):
                qc.ry(float(angles[(q + 1) % self.n_qubits] * 0.6), q)
            sv = Statevector.from_instruction(qc)
            return _measure_z_expectations(np.asarray(sv.data), self.n_qubits)

        # Pure NumPy exact 4-qubit statevector simulation
        state = np.zeros(1 << self.n_qubits, dtype=np.complex128)
        state[0] = 1.0 + 0.0j
        for q in range(self.n_qubits):
            state = _apply_single_qubit(state, _ry_gate(angles[q]), q, self.n_qubits)
            state = _apply_single_qubit(state, _rz_gate(angles[q] * 0.5), q, self.n_qubits)
        for q in range(self.n_qubits - 1):
            state = _apply_cnot(state, q, q + 1, self.n_qubits)
        state = _apply_cnot(state, self.n_qubits - 1, 0, self.n_qubits)
        for q in range(self.n_qubits):
            state = _apply_single_qubit(
                state, _ry_gate(angles[(q + 1) % self.n_qubits] * 0.6), q, self.n_qubits
            )
        return _measure_z_expectations(state, self.n_qubits)

    def predict_proba(self, features: np.ndarray) -> np.ndarray:
        q_emb = self._encode_and_run_circuit(features)
        # Quantum kernel similarity via squared distance in <Z> expectation space
        dists = np.linalg.norm(self._prototype_embeddings - q_emb, axis=1)
        logits = -3.8 * (dists ** 2)
        logits -= np.max(logits)
        exp_scores = np.exp(logits)
        return exp_scores / np.sum(exp_scores)

    def predict(
        self, features: np.ndarray, crop_hint: str | None = None
    ) -> Tuple[Dict[str, Any], Dict[str, float]]:
        probs = self.predict_proba(features)
        best_idx = int(np.argmax(probs))
        chosen = dict(DISEASE_CLASSES[best_idx])

        if crop_hint and crop_hint.strip():
            chosen["crop_name"] = crop_hint.strip()

        confidence = round(float(probs[best_idx]) * 100.0, 2)
        prob_map = {
            f"{cls['crop_name']} - {cls['disease_name']}": round(float(p) * 100.0, 2)
            for cls, p in zip(DISEASE_CLASSES, probs)
        }
        backend_desc = (
            "Qiskit Statevector simulator"
            if self.qiskit_available
            else "local 4-qubit NumPy statevector circuit simulator (Qiskit not installed)"
        )
        result = {
            **chosen,
            "confidence": confidence,
            "model_used": self.model_key,
            "model_label": self.model_label,
            "is_demo_predictor": self.is_demo_predictor,
            "model_note": (
                f"Demo Quantum ML predictor running a 4-qubit angle-encoded variational circuit via {backend_desc}. "
                "Uses calibrated demo prototype states rather than real quantum hardware."
            ),
        }
        return result, prob_map
