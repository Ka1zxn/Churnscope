"""Keep all learned transformations inside each training fold."""

import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.dummy import DummyClassifier
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import FunctionTransformer, OneHotEncoder, StandardScaler
from xgboost import XGBClassifier

from .data import ADDONS, CATS, NUM

EXTRA = ["services", "first_year", "avg_bill", "fixed_term", "bundle"]


def features(x: pd.DataFrame, extra: bool = False) -> pd.DataFrame:
    x = x.copy()
    x["TotalCharges"] = x.TotalCharges.fillna(0)
    if extra:
        x["services"] = x[ADDONS + ["MultipleLines", "PhoneService"]].eq("Yes").sum(
            axis=1
        ) + x.InternetService.ne("No").astype(int)
        x["first_year"] = x.tenure.le(12).astype(int)
        x["avg_bill"] = x.TotalCharges.div(x.tenure.clip(lower=1)).where(
            x.tenure.gt(0), 0
        )
        x["fixed_term"] = x.Contract.ne("Month-to-month").astype(int)
        x["bundle"] = (x.PhoneService.eq("Yes") & x.InternetService.ne("No")).astype(
            int
        )
    return x


def pipeline(model, extra: bool = False) -> Pipeline:
    numeric = (
        StandardScaler() if isinstance(model, LogisticRegression) else "passthrough"
    )
    encoder = ColumnTransformer(
        [
            ("numeric", numeric, NUM + (EXTRA if extra else [])),
            (
                "category",
                OneHotEncoder(handle_unknown="ignore", sparse_output=False),
                list(CATS),
            ),
        ],
        verbose_feature_names_out=False,
    )
    return Pipeline(
        [
            ("derive", FunctionTransformer(features, kw_args={"extra": extra})),
            ("encode", encoder),
            ("model", model),
        ]
    )


def candidates(cfg: dict):
    seed = cfg["seed"]
    yield "Dummy", pipeline(DummyClassifier(strategy="prior"))
    for extra in [False, True]:
        suffix = " + features" if extra else ""
        for strength, weight in [(0.1, None), (1.0, None), (0.1, "balanced")]:
            name = f"Logistic C={strength}" + (" balanced" if weight else "")
            yield (
                name + suffix,
                pipeline(
                    LogisticRegression(
                        C=strength, class_weight=weight, max_iter=500, random_state=seed
                    ),
                    extra,
                ),
            )
        yield (
            "Random forest" + suffix,
            pipeline(
                RandomForestClassifier(
                    n_estimators=cfg["trees"],
                    min_samples_leaf=5,
                    n_jobs=1,
                    random_state=seed,
                ),
                extra,
            ),
        )
        for depth in [2, 4]:
            yield (
                f"XGBoost depth {depth}" + suffix,
                pipeline(
                    XGBClassifier(
                        n_estimators=cfg["trees"],
                        learning_rate=0.07,
                        max_depth=depth,
                        n_jobs=1,
                        random_state=seed,
                        tree_method="hist",
                    ),
                    extra,
                ),
            )
