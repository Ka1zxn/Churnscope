from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from backend.app.main import app

base = "/api/v1/"


def test_missing(monkeypatch, tmp_path):
    monkeypatch.setenv("ARTIFACT_ROOT", str(tmp_path))
    with TestClient(app) as client:
        assert client.get("/health").status_code == 200
        assert client.get("/ready").status_code == 503
        assert client.get(base + "metrics").json()["error"]["status"] == 503


@pytest.fixture(scope="module")
def client():
    if not Path("artifacts/current").exists():
        pytest.skip("Train to run real API checks")
    with TestClient(app) as client:
        yield client


def test_workflow(client):
    for path in ["/ready", "/openapi.json", base + "analytics", base + "metrics"]:
        assert client.get(path).status_code == 200
    row = client.get(base + "model-info").json()["sample"]
    prediction = client.post(base + "predict", json=row).json()
    assert 0 <= prediction["risk"] <= 1
    assert client.post(base + "explain", json=row).json()["risk"] == prediction["risk"]
    text = client.get(base + "template").text
    assert (
        client.post(base + "predict-batch", json={"csv_text": text}).json()[0]
        == prediction
    )
    assert any(r["warning"] for r in client.post(base + "drift-report", json={}).json())
    body = dict(
        lifetime_value=500,
        contact_cost=1,
        incentive=5,
        success=0.5,
        budget=100,
        threshold=0.3,
    )
    assert client.post(base + "business-simulation", json=body).json()[0]["cost"] <= 100
    for bad in [
        {"tenure": -2},
        {"gender": "unknown"},
        {"foo": 3},
        {"MonthlyCharges": True},
        {"TotalCharges": None},
    ]:
        assert client.post(base + "predict", json={**row, **bad}).status_code == 422
    assert (
        client.post(
            base + "predict", json={**row, "tenure": 0, "TotalCharges": None}
        ).status_code
        == 200
    )


@pytest.mark.parametrize(
    "endpoint,data,status",
    [
        ("predict", {}, 422),
        ("predict-batch", {"csv_text": ""}, 422),
        ("predict-batch", {"csv_text": "x" * 513000}, 413),
        ("business-simulation", {"success": 4}, 422),
        ("predict-batch", {"csv_text": "bad.csv"}, 422),
    ],
)
def test_invalid(client, endpoint, data, status):
    response = client.post(base + endpoint, json=data)
    assert response.status_code == status and response.json()["error"]["message"]
    assert client.post(base + "predict", content=b"not json").status_code == 415
