"""Basic smoke tests for the ML service — run with `pytest` inside the venv."""
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_healthz():
    res = client.get("/healthz")
    assert res.status_code == 200
    assert res.json()["ok"] is True


def test_predict_yield():
    payload = {
        "cropCategory": "cereal",
        "soilType": "loamy",
        "season": "kharif",
        "temperatureC": 27,
        "rainfallMm": 900,
        "humidity": 60,
        "waterAvailability": "medium",
        "areaHectares": 1,
    }
    res = client.post("/predict/yield", json=payload)
    assert res.status_code == 200
    body = res.json()
    assert body["tonsPerHa"] > 0
    assert body["totalTons"] == body["tonsPerHa"]
