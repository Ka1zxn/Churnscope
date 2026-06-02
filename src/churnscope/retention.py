"""Scenario arithmetic and descriptive distribution shifts."""

from decimal import Decimal

import numpy as np
import pandas as pd
from scipy.stats import ks_2samp

from .data import FIELDS, NUM


def simulate(
    scores,
    *,
    lifetime_value: float,
    contact_cost: float,
    incentive: float,
    success: float,
    budget: float,
    threshold: float,
) -> list:
    unit = Decimal(str(contact_cost)) + Decimal(str(incentive))
    cap = int(Decimal(str(budget)) // unit) if unit else len(scores)
    ranked = np.sort(np.asarray(scores, dtype=float))[::-1]
    rows = []
    for t in dict.fromkeys([threshold, 0.2, 0.4, 0.6, 0.8]):
        selected = ranked[ranked >= t][:cap]
        cost = float(unit * len(selected))
        avoided = float(selected.sum() * success * lifetime_value)
        rows.append(
            {
                "threshold": t,
                "selected": len(selected),
                "cost": cost,
                "avoided": avoided,
                "net": avoided - cost,
            }
        )
    return rows


def drift(bundle: dict, current: pd.DataFrame | None, tolerance: float) -> list:
    ref = bundle["reference"]
    if current is None:
        current = ref.sample(min(len(ref), 750), random_state=7).copy()
        current["MonthlyCharges"] += 40
        current["Contract"] = "Month-to-month"
    scores = bundle["pipeline"].predict_proba(current)[:, 1]
    result = []
    for col in [*FIELDS, "risk"]:
        if col == "risk":
            a, b = pd.Series(bundle["reference_scores"]), pd.Series(scores)
        else:
            a, b = ref[col], current[col]
        am, bm = float(a.isna().mean()), float(b.isna().mean())
        unseen = []
        if col in [*NUM, "risk"]:
            method = "KS"
            distance = (
                float(ks_2samp(a.dropna(), b.dropna(), method="asymp").statistic)
                if b.notna().any()
                else 1.0
            )
        else:
            method = "TV"
            unseen = sorted(set(b) - set(a))
            distance = float(
                a.value_counts(normalize=True)
                .sub(b.value_counts(normalize=True), fill_value=0)
                .abs()
                .sum()
                / 2
            )
        result.append(
            {
                "field": col,
                "method": method,
                "distance": distance,
                "missing_reference": am,
                "missing_current": bm,
                "unseen": unseen,
                "warning": bool(unseen)
                or distance >= tolerance
                or abs(am - bm) >= tolerance,
            }
        )
    return sorted(result, key=lambda row: -row["distance"])
