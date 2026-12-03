"""Live HTTP end-to-end verification against running FastAPI + Vite servers."""

import io
import time
import requests
from PIL import Image, ImageDraw

API = "http://127.0.0.1:8000"
UI = "http://127.0.0.1:5173"


def make_leaf_png(blight: bool = True) -> bytes:
    img = Image.new("RGB", (224, 224), color=(70, 95, 45) if blight else (34, 152, 46))
    if blight:
        draw = ImageDraw.Draw(img)
        for x in range(25, 200, 35):
            for y in range(25, 200, 35):
                draw.ellipse((x, y, x + 22, y + 22), fill=(32, 24, 18))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def wait_for_url(url: str, timeout: float = 20.0) -> None:
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            r = requests.get(url, timeout=1.5)
            if r.status_code == 200:
                return
        except Exception:
            pass
        time.sleep(0.4)
    raise RuntimeError(f"Timed out waiting for {url}")


def main() -> None:
    wait_for_url(f"{API}/api/health")
    wait_for_url(UI)

    # 1. Frontend HTML + Vite /api proxy
    ui_html = requests.get(UI, timeout=5)
    assert ui_html.status_code == 200 and "<div id=\"root\"></div>" in ui_html.text
    proxied_health = requests.get(f"{UI}/api/health", timeout=5)
    assert proxied_health.status_code == 200 and proxied_health.json()["status"] == "ok"
    print("[PASS] Vite dev server and /api proxy healthy")

    # 2. Disease detection across all 3 models
    png = make_leaf_png(blight=True)
    last_detection = None
    for model in ("classical", "quantum", "hybrid"):
        r = requests.post(
            f"{API}/api/detect",
            files={"file": (f"{model}.png", png, "image/png")},
            data={"model_type": model, "field_zone": "Field Zone A"},
            timeout=10,
        )
        assert r.status_code == 200, r.text
        last_detection = r.json()
        print(
            f"[PASS] /api/detect ({model}) -> {last_detection['crop_name']} / "
            f"{last_detection['disease_name']} ({last_detection['confidence']}%)"
        )

    # 3. Treatment recommendation
    rec_res = requests.post(
        f"{API}/api/treatment/recommend",
        json={
            "disease_name": last_detection["disease_name"],
            "crop_name": last_detection["crop_name"],
            "detection_id": last_detection["detection_id"],
            "severity": last_detection["severity"],
        },
        timeout=5,
    )
    assert rec_res.status_code == 200, rec_res.text
    rec = rec_res.json()
    print(f"[PASS] /api/treatment/recommend -> {rec['treatment_category']}")

    # 4. Start live autonomous robot simulation (auto_advance=True)
    start_res = requests.post(
        f"{API}/api/robot/start",
        json={
            "detection_id": last_detection["detection_id"],
            "crop_name": last_detection["crop_name"],
            "disease_name": last_detection["disease_name"],
            "field_zone": "Field Zone A",
            "treatment_checklist": rec["treatment_checklist"],
            "auto_advance": True,
        },
        timeout=5,
    )
    assert start_res.status_code == 200, start_res.text
    seen_states = [start_res.json()["state"]]

    # Wait for automatic progression up to ARRIVED_AT_FIELD safety gate
    deadline = time.time() + 15.0
    arrived = False
    while time.time() < deadline:
        st = requests.get(f"{API}/api/robot/status", timeout=5).json()
        if st["state"] not in seen_states:
            seen_states.append(st["state"])
        if st["state"] == "ARRIVED_AT_FIELD" and st["awaiting_manual_authorization"]:
            arrived = True
            break
        time.sleep(0.35)

    assert arrived, f"Robot did not reach ARRIVED_AT_FIELD in time. Seen: {seen_states}"
    print(f"[PASS] Live robot auto-progressed to safety gate: {' -> '.join(seen_states)}")

    # 5. Authorize treatment and wait for COMPLETED
    auth_res = requests.post(
        f"{API}/api/robot/command",
        json={"command": "authorize_treatment"},
        timeout=5,
    )
    assert auth_res.status_code == 200, auth_res.text

    completed = False
    deadline = time.time() + 8.0
    while time.time() < deadline:
        st = requests.get(f"{API}/api/robot/status", timeout=5).json()
        if st["state"] not in seen_states:
            seen_states.append(st["state"])
        if st["state"] == "COMPLETED":
            completed = True
            break
        time.sleep(0.35)

    assert completed, f"Robot did not reach COMPLETED. Seen: {seen_states}"
    print(f"[PASS] Full 10-step autonomous flow completed: {' -> '.join(seen_states)}")

    # 6. Verify jobs, dashboard, history, settings
    jobs = requests.get(f"{API}/api/robot/jobs", timeout=5).json()
    assert len(jobs) >= 1 and jobs[0]["current_state"] == "COMPLETED"
    summary = requests.get(f"{API}/api/dashboard/summary", timeout=5).json()
    assert summary["total_crops_scanned"] >= 3
    history = requests.get(f"{API}/api/history", timeout=5).json()
    assert len(history["detections"]) >= 3 and len(history["treatments"]) >= 1
    settings = requests.get(f"{API}/api/settings", timeout=5).json()
    assert settings["backend_connected"] is True
    print("[PASS] /api/robot/jobs, /api/dashboard/summary, /api/history, /api/settings verified")


if __name__ == "__main__":
    main()
