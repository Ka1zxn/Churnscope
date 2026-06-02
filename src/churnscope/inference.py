"""Shared serving and CLI path. No training data file is needed at serving time."""

import argparse
import csv
import io
import json
from pathlib import Path

import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from xgboost import DMatrix, XGBClassifier

from .artifact import load
from .data import FIELDS, clean


def parse_csv(text: str, allow_unknown: bool = False) -> pd.DataFrame:
    try:
        reader = csv.reader(io.StringIO(text.lstrip("\ufeff")), strict=True)
        cols = next(reader, [])
        if len(cols) != len(FIELDS) or set(cols) != set(FIELDS):
            raise ValueError(
                "Incorrect CSV header. Download the template and keep all columns."
            )
        rows: list[list[str]] = []
        for row in reader:
            if len(row) != len(cols) or len(rows) >= 1000:
                raise ValueError(
                    f"Check record {len(rows) + 1}. Use 19 fields and at most 1,000 records."
                )
            rows.append(row)
    except csv.Error as exc:
        raise ValueError("Invalid CSV quoting or field length") from exc
    return clean(pd.DataFrame(rows, columns=cols), allow_unknown=allow_unknown)


def predict(bundle: dict, x: pd.DataFrame) -> list:
    cutoff = bundle["metrics"]["threshold"]
    probs = bundle["pipeline"].predict_proba(x)[:, 1]
    return [
        {
            "record": i,
            "risk": float(p),
            "flagged": bool(p >= cutoff),
            "segment": "High"
            if p >= cutoff
            else ("Medium" if p >= cutoff / 2 else "Low"),
        }
        for i, p in enumerate(probs, 1)
    ]


def contributions(bundle: dict, x: pd.DataFrame) -> tuple:
    pipe = bundle["pipeline"]
    model = pipe[-1]
    z = pipe[:-1].transform(x)
    if isinstance(model, XGBClassifier):
        parts = model.get_booster().predict(DMatrix(z), pred_contribs=True)
        return parts[:, :-1], float(parts[0, -1]), "log-odds"
    if isinstance(model, LogisticRegression):
        mean = pipe[:-1].transform(bundle["background"]).mean(axis=0)
        return (
            (z - mean) * model.coef_[0],
            float(model.intercept_[0] + mean @ model.coef_[0]),
            "log-odds",
        )
    if isinstance(model, RandomForestClassifier):
        import shap

        result = shap.TreeExplainer(model)(z)
        return result.values[:, :, 1], float(result.base_values[0, 1]), "probability"
    raise ValueError("Baseline does not support explanations")


def explain(bundle: dict, x: pd.DataFrame) -> dict:
    parts, base, unit = contributions(bundle, x)
    names = bundle["pipeline"]["encode"].get_feature_names_out()
    factors = sorted(
        [{"name": k, "value": float(v)} for k, v in zip(names, parts[0])],
        key=lambda r: -abs(r["value"]),
    )
    return {
        **predict(bundle, x)[0],
        "base": base,
        "unit": unit,
        "factors": factors,
        "summary": f"{factors[0]['name']} has the largest contribution relative to the model baseline. Contributions describe the prediction, not causes.",
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("file", type=Path)
    parser.add_argument("--explain", action="store_true")
    args = parser.parse_args()
    x = parse_csv(args.file.read_text(encoding="utf8"))
    model = load()
    print(
        json.dumps(
            explain(model, x.iloc[:1]) if args.explain else predict(model, x), indent=2
        )
    )
