import json
from pathlib import Path

import numpy as np
import pandas as pd
import pytest
from sklearn.linear_model import LogisticRegression

from churnscope import artifact
from churnscope.data import FIELDS, clean, split
from churnscope.evaluation import scores
from churnscope.inference import explain, parse_csv, predict
from churnscope.models import features, pipeline
from churnscope.retention import drift, simulate

sample = Path("data/samples/customers.csv").read_text()
x = parse_csv(sample)


@pytest.mark.parametrize(
    "field,value",
    [
        ("tenure", -1),
        ("tenure", 0.1),
        ("MonthlyCharges", "nan"),
        ("MonthlyCharges", "inf"),
        ("Contract", "Other"),
        ("PhoneService", "No"),
        ("OnlineSecurity", "No internet service"),
        ("TotalCharges", ""),
        ("SeniorCitizen", "2"),
    ],
)
def test_bad_fields(field, value):
    with pytest.raises(ValueError):
        clean(x.assign(**{field: value}))


@pytest.mark.parametrize(
    "text",
    [
        "",
        "x,y\n1,2",
        sample + "1,2",
        sample + '"bad',
        sample + ("\n".join([sample.splitlines()[1]] * 1001)),
    ],
)
def test_bad_csv(text):
    with pytest.raises(ValueError):
        parse_csv(text)


def test_blank_and_features():
    row = clean(x.iloc[:1].assign(tenure=0, TotalCharges=""))
    assert features(row, True).avg_bill.iloc[0] == 0
    assert features(row).TotalCharges.iloc[0] == 0
    assert set(FIELDS).isdisjoint({"customerID", "Churn"})


def test_target_and_split():
    d = pd.concat([x] * 20, ignore_index=True).assign(
        customerID=[str(i) for i in range(60)], Churn=["Yes", "No", "No"] * 20
    )
    with pytest.raises(ValueError):
        clean(d.assign(customerID="repeat"), True)
    with pytest.raises(ValueError):
        clean(d.assign(Churn="maybe"), True)
    parts = split(clean(d, True), json.loads(Path("configs/train.json").read_text()))
    assert (
        sum(map(len, parts))
        == len(set.union(*(set(f.customerID) for f in parts)))
        == 60
    )
    assert all(f.Churn.nunique() == 2 for f in parts)


def test_scenario():
    rows = simulate(
        [0.3, 0.8, 0.9],
        lifetime_value=100,
        contact_cost=2,
        incentive=3,
        success=0.5,
        budget=9,
        threshold=0.2,
    )
    assert rows[0]["selected"] == 1
    assert rows[0]["net"] == 40


def test_scores():
    assert scores([0, 0, 1, 1], np.array([0.1, 0.6, 0.2, 0.8]), 0.5)["matrix"] == [
        [1, 1],
        [1, 1],
    ]


def test_round_trip(tmp_path):
    model = pipeline(LogisticRegression(), True).fit(x, [1, 0, 0])
    bundle = {
        "pipeline": model,
        "config": {},
        "metrics": {"winner": "logistic", "threshold": 0.4, "test": {}},
        "background": x,
        "reference": x,
        "reference_scores": model.predict_proba(x)[:, 1],
    }
    folder = artifact.save(bundle, tmp_path)
    restored = artifact.load(tmp_path)
    assert predict(restored, x) == predict(bundle, x)
    result = explain(restored, x[:1])
    assert 1 / (
        1 + np.exp(-result["base"] - sum(f["value"] for f in result["factors"]))
    ) == pytest.approx(result["risk"])
    assert not any(r["warning"] for r in drift(restored, x, 0.1))
    report = drift(restored, x.assign(Contract="New"), 0.1)
    assert any(r["unseen"] == ["New"] and r["warning"] for r in report)
    (folder / "pipeline.joblib").write_bytes(b"broken")
    with pytest.raises(ValueError, match="Corrupt"):
        artifact.load(tmp_path)


def test_actual_artifact():
    if not Path("artifacts/current").exists():
        pytest.skip("No local training run")
    b = artifact.load()
    exp = explain(b, x[:1])
    z = exp["base"] + sum(f["value"] for f in exp["factors"])
    assert (
        z if exp["unit"] == "probability" else 1 / (1 + np.exp(-z))
    ) == pytest.approx(exp["risk"], abs=1e-5)
