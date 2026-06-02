"""Run from the project root. All selection happens before the test prediction."""

import argparse
import json
from pathlib import Path
from time import perf_counter

import pandas as pd
from sklearn.inspection import permutation_importance
from sklearn.model_selection import StratifiedKFold, cross_val_score

from .analysis import describe
from .artifact import save
from .data import FIELDS, SHA, read, split
from .evaluation import curves, errors, interval, scores, sweep
from .models import candidates


def xy(frame):
    return frame[FIELDS], frame.Churn.eq("Yes").to_numpy(dtype=int)


def compare(train, val, cfg):
    x, y = xy(train)
    vx, vy = xy(val)
    folds = StratifiedKFold(cfg["folds"], shuffle=True, random_state=cfg["seed"])
    rows = []
    fitted = {}
    for name, pipe in candidates(cfg):
        start = perf_counter()
        ap = cross_val_score(
            pipe,
            x,
            y,
            cv=folds,
            scoring="average_precision",
            error_score="raise",
            n_jobs=1,
        )
        cv_time = perf_counter() - start
        start = perf_counter()
        pipe.fit(x, y)
        duration = perf_counter() - start
        start = perf_counter()
        prob = pipe.predict_proba(vx)[:, 1]
        batch_ms = (perf_counter() - start) * 1000
        rows.append(
            {
                "model": name,
                "cv_ap": ap.mean(),
                "cv_sd": ap.std(),
                "cv_seconds": cv_time,
                "fit_seconds": duration,
                "batch_ms": batch_ms,
                **scores(vy, prob, 0.5),
            }
        )
        print(name, round(ap.mean(), 4), flush=True)
        fitted[name] = pipe
    # Prefer a simple, unweighted linear model within tolerance of the best AP.
    limit = max(row["cv_ap"] for row in rows) - cfg["ap_tolerance"]
    shortlist = [row for row in rows if row["cv_ap"] >= limit]
    winner = min(
        shortlist,
        key=lambda r: (
            not r["model"].startswith("Logistic"),
            "balanced" in r["model"],
            "+" in r["model"],
            -r["cv_ap"],
        ),
    )["model"]
    return winner, fitted[winner], rows


def run(
    cfg: dict, root: Path = Path("artifacts"), out: Path = Path("reports/metrics")
) -> Path:
    train, val, test = split(read(), cfg)
    name, pipe, rows = compare(train, val, cfg)
    vx, vy = xy(val)
    vp = pipe.predict_proba(vx)[:, 1]
    grid = sweep(vy, vp)
    threshold = max(grid, key=lambda r: r["f1"])["threshold"]
    perm = permutation_importance(
        pipe, vx, vy, n_repeats=4, random_state=cfg["seed"], scoring="average_precision"
    )
    importance = sorted(
        [
            {"field": k, "drop": a, "sd": b}
            for k, a, b in zip(FIELDS, perm.importances_mean, perm.importances_std)
        ],
        key=lambda r: -r["drop"],
    )
    tx, ty = xy(test)
    start = perf_counter()
    tp = pipe.predict_proba(tx)[:, 1]
    batch_ms = 1000 * (perf_counter() - start)
    result = {
        "winner": name,
        "threshold": threshold,
        "validation": scores(vy, vp, threshold),
        "comparison": rows,
        "sizes": [len(train), len(val), len(test)],
        "test": scores(ty, tp, threshold),
        "test_batch_ms": batch_ms,
        "auc_interval": interval(ty, tp, cfg),
        "errors": errors(test, tp, threshold),
        "importance": importance,
    }
    background = train[FIELDS].sample(min(100, len(train)), random_state=cfg["seed"])
    bundle = {
        "pipeline": pipe,
        "config": cfg,
        "metrics": result,
        "analytics": describe(pd.concat([train, val, test])),
        "background": background,
        "reference": train[FIELDS],
        "reference_scores": pipe.predict_proba(train[FIELDS])[:, 1],
        "scenario": vp,
    }
    folder = save(bundle, root)
    out.mkdir(exist_ok=True, parents=True)
    for key, content in [
        ("metrics", result),
        ("curves", curves(ty, tp)),
        ("config", cfg),
    ]:
        (out / f"{key}.json").write_text(json.dumps(content, indent=2, allow_nan=False))
    for key, table in [
        ("comparison", rows),
        ("thresholds", grid),
        ("test", [result["test"]]),
        ("importance", importance),
    ]:
        pd.DataFrame(table).to_csv(out / f"{key}.csv", index=False)
    print(folder, name, threshold, result["test"], flush=True)
    return folder


def track(folder: Path) -> None:
    import mlflow

    manifest = json.loads((folder / "manifest.json").read_text())
    mlflow.set_tracking_uri("sqlite:///artifacts/tracking.db")
    mlflow.set_experiment("Telco")
    from .artifact import load

    bundle = load(folder.parent)
    if manifest != bundle["manifest"]:
        raise ValueError("Activate this model before tracking")
    with mlflow.start_run(run_name=manifest["version"]):
        mlflow.log_params(
            {**manifest["config"], "dataset": SHA, "winner": manifest["model"]}
        )
        mlflow.log_metrics(
            {k: v for k, v in manifest["evaluation"].items() if k != "matrix"}
        )
        mlflow.log_artifact(str(folder / "manifest.json"))
        for row in bundle["metrics"]["comparison"]:
            with mlflow.start_run(run_name=row["model"], nested=True):
                mlflow.log_metrics(
                    {k: v for k, v in row.items() if k not in ["model", "matrix"]}
                )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--config", type=Path, default=Path("configs/train.json"))
    parser.add_argument("--track", action="store_true")
    args = parser.parse_args()
    folder = run(json.loads(args.config.read_text()))
    if args.track:
        track(folder)
