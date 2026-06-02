"""Descriptive statistics for a snapshot, never a time series."""

import json
from pathlib import Path

import pandas as pd

from .data import CATS, NUM, read


def groups(d: pd.DataFrame, key: pd.Series) -> list:
    table = d.Churn.eq("Yes").groupby(key, observed=True).agg(["size", "sum", "mean"])
    return [
        {
            "label": str(k),
            "customers": int(row["size"]),
            "churned": int(row["sum"]),
            "rate": float(row["mean"]),
        }
        for k, row in table.iterrows()
    ]


def describe(d: pd.DataFrame) -> dict:
    outliers = {}
    for col in NUM:
        a, b = d[col].quantile([0.25, 0.75])
        outliers[col] = int(
            (
                ~d[col].between(a - 1.5 * (b - a), b + 1.5 * (b - a)) & d[col].notna()
            ).sum()
        )
    return {
        "customers": len(d),
        "churned": int(d.Churn.eq("Yes").sum()),
        "monthly": d.MonthlyCharges.mean(),
        "missing": d.isna().sum().to_dict(),
        "duplicate_ids": int(d.customerID.duplicated().sum()),
        "iqr_outliers": outliers,
        "numeric": d[NUM].describe().to_dict(),
        "correlations": d[NUM].corr().to_dict(),
        "segments": {
            **{c: groups(d, d[c]) for c in CATS},
            "tenure": groups(
                d,
                pd.cut(
                    d.tenure,
                    [-1, 6, 12, 18, 24, 30, 36, 42, 48, 54, 60, 66, 72, 1200],
                    labels=[
                        "0–6",
                        "7–12",
                        "13–18",
                        "19–24",
                        "25–30",
                        "31–36",
                        "37–42",
                        "43–48",
                        "49–54",
                        "55–60",
                        "61–66",
                        "67–72",
                        "73+",
                    ],
                ),
            ),
            **{c: groups(d, pd.qcut(d[c], 5, duplicates="drop")) for c in NUM[1:]},
        },
    }


def plots(d: pd.DataFrame) -> None:
    import matplotlib.pyplot as plt
    import seaborn as sns

    folder = Path("reports/figures")
    folder.mkdir(exist_ok=True, parents=True)
    for name, cols in [
        ("billing", ["Contract", "PaymentMethod", "InternetService", "SeniorCitizen"]),
        (
            "services",
            ["OnlineSecurity", "OnlineBackup", "DeviceProtection", "TechSupport"],
        ),
    ]:
        fig, axes = plt.subplots(2, 2, figsize=(12, 6), layout="constrained")
        for ax, k in zip(axes.flat, cols):
            sns.barplot(
                data=d.assign(churn_pct=100 * d.Churn.eq("Yes")),
                x="churn_pct",
                y=k,
                errorbar=None,
                ax=ax,
                color="#326ae1",
            )
            ax.set(xlim=(0, 55), xlabel="Observed churn (%)", ylabel="", title=k)
        fig.savefig(folder / f"{name}.png")
        plt.close(fig)


if __name__ == "__main__":
    d = read()
    plots(d)
    Path("reports/metrics").mkdir(exist_ok=True, parents=True)
    Path("reports/metrics/quality.json").write_text(
        json.dumps(describe(d), indent=2), encoding="utf8"
    )
    print(describe(d)["segments"]["Contract"])
