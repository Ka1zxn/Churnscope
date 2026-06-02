import numpy as np
from sklearn import metrics as m
from sklearn.calibration import calibration_curve


def scores(y, p, t: float) -> dict:
    pred = p >= t
    return {
        "accuracy": float(m.accuracy_score(y, pred)),
        "balanced_accuracy": float(m.balanced_accuracy_score(y, pred)),
        "precision": float(m.precision_score(y, pred, zero_division=0)),
        "recall": float(m.recall_score(y, pred, zero_division=0)),
        "f1": float(m.f1_score(y, pred, zero_division=0)),
        "roc_auc": float(m.roc_auc_score(y, p)),
        "ap": float(m.average_precision_score(y, p)),
        "brier": float(m.brier_score_loss(y, p)),
        "matrix": m.confusion_matrix(y, pred, labels=[0, 1]).tolist(),
    }


def sweep(y, p) -> list:
    return [{"threshold": i / 100, **scores(y, p, i / 100)} for i in range(5, 96, 1)]


def curves(y, p) -> dict:
    fpr, tpr, _ = m.roc_curve(y, p)
    precision, recall, _ = m.precision_recall_curve(y, p)
    observed, estimated = calibration_curve(y, p, n_bins=10, strategy="quantile")
    return {
        "roc": np.column_stack([fpr, tpr]).tolist(),
        "pr": np.column_stack([recall, precision]).tolist(),
        "calibration": np.column_stack([estimated, observed]).tolist(),
    }


def interval(y, p, cfg: dict) -> list:
    rng = np.random.default_rng(cfg["seed"])
    values = []
    for _ in range(cfg["bootstrap"]):
        i = rng.integers(len(y), size=len(y))
        if len(np.unique(y[i])) == 2:
            values.append(m.roc_auc_score(y[i], p[i]))
    return np.percentile(values, [2.5, 97.5]).tolist()


def errors(frame, p, t: float) -> dict:
    result = {}
    for col in ["Contract", "SeniorCitizen", "gender", "InternetService"]:
        rows = []
        for label, group in frame.assign(prob=p).groupby(col):
            truth = group.Churn.eq("Yes")
            flags = group.prob.ge(t)
            rows.append(
                {
                    "label": label,
                    "size": len(group),
                    "actual": int(truth.sum()),
                    "fp": int((~truth & flags).sum()),
                    "fn": int((truth & ~flags).sum()),
                    "tp": int((truth & flags).sum()),
                }
            )
        result[col] = rows
    return result
