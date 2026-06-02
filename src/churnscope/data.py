"""IBM Telco input contract. Training is strict. Scoring can flag new categories."""

import hashlib
from pathlib import Path
from urllib.request import urlopen

import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split

URL = "https://raw.githubusercontent.com/IBM-Labs/telco-customer-churn-on-icp4d/master/data/Telco-Customer-Churn.csv"
SHA = "16320c9c1ec72448db59aa0a26a0b95401046bef5d02fd3aeb906448e3055e91"
RAW = Path("data/raw/telco.csv")
NUM = ["tenure", "MonthlyCharges", "TotalCharges"]
ADDONS = [
    "OnlineSecurity",
    "OnlineBackup",
    "DeviceProtection",
    "TechSupport",
    "StreamingTV",
    "StreamingMovies",
]
YES = ["No", "Yes"]
CATS = {
    "gender": ["Female", "Male"],
    "SeniorCitizen": ["0", "1"],
    "Partner": YES,
    "Dependents": YES,
    "PhoneService": YES,
    "MultipleLines": [*YES, "No phone service"],
    "InternetService": ["DSL", "Fiber optic", "No"],
    **{k: [*YES, "No internet service"] for k in ADDONS},
    "Contract": ["Month-to-month", "One year", "Two year"],
    "PaperlessBilling": YES,
    "PaymentMethod": [
        "Bank transfer (automatic)",
        "Credit card (automatic)",
        "Electronic check",
        "Mailed check",
    ],
}
FIELDS = [*NUM, *CATS]


def acquire(path: Path = RAW) -> Path:
    if path.exists():
        raw = path.read_bytes()
    else:
        with urlopen(URL, timeout=30) as response:
            raw = response.read(2_000_000)
    if hashlib.sha256(raw).hexdigest() != SHA:
        raise ValueError("IBM file checksum changed. Check the source before training.")
    if not path.exists():
        path.parent.mkdir(exist_ok=True, parents=True)
        with path.open("xb") as handle:
            handle.write(raw)
    return path


def check(mask: pd.Series, message: str) -> None:
    if mask.any():
        raise ValueError(f"Record {np.flatnonzero(mask)[0] + 1}: {message}")


def clean(
    frame: pd.DataFrame, training: bool = False, allow_unknown: bool = False
) -> pd.DataFrame:
    cols = FIELDS + (["customerID", "Churn"] if training else [])
    if frame.empty or not frame.columns.is_unique or set(frame) != set(cols):
        raise ValueError(
            "Use exactly the template columns and include at least one record."
        )
    d = frame[cols].copy()
    if training:
        check(
            d.customerID.isna()
            | d.customerID.str.strip().eq("")
            | d.customerID.duplicated(),
            "missing or duplicate customerID",
        )
        check(~d.Churn.isin(YES), "invalid Churn label")
    for col, choices in CATS.items():
        d[col] = d[col].fillna("").astype(str).str.strip()
        check(
            ~d[col].str.fullmatch(r"[A-Za-z0-9][A-Za-z0-9 ()./-]{0,59}"),
            f"missing or invalid {col}",
        )
        if not allow_unknown:
            check(
                ~d[col].isin(choices),
                f"invalid {col}. Choose from {', '.join(choices)}",
            )
    for col, limit in zip(NUM, [1200, 100000, 100000000]):
        raw = d[col].fillna("").astype(str).str.strip()
        val = pd.to_numeric(raw, errors="coerce")
        optional = col == "TotalCharges" and raw.eq("") & d.tenure.eq(0)
        check(
            (~val.between(0, limit)) & ~optional
            if col == "TotalCharges"
            else ~val.between(0, limit),
            f"check {col} (0 to {limit})",
        )
        d[col] = val
    check(d.tenure.mod(1).ne(0), "tenure must be whole months")
    for col in ADDONS:
        check(
            d.InternetService.eq("No") != d[col].eq("No internet service"),
            f"{col} conflicts with InternetService",
        )
    check(
        d.PhoneService.eq("No") != d.MultipleLines.eq("No phone service"),
        "MultipleLines conflicts with PhoneService",
    )
    return d


def read() -> pd.DataFrame:
    return clean(
        pd.read_csv(acquire(), dtype=str, keep_default_na=False), training=True
    )


def split(d: pd.DataFrame, cfg: dict) -> tuple:
    seed = cfg["seed"]

    def divide(frame, size):
        return train_test_split(
            frame, test_size=size, stratify=frame.Churn, random_state=seed
        )

    if cfg["sample_rows"] and cfg["sample_rows"] < len(d):
        _, d = divide(d, cfg["sample_rows"])
    pool, test = divide(d, cfg["test_fraction"])
    train, val = divide(pool, cfg["validation_fraction"] / (1 - cfg["test_fraction"]))
    return train, val, test


if __name__ == "__main__":
    frame = read()
    print(frame.shape, frame.Churn.value_counts(), frame.isna().sum())
