# Architecture and decision record

## Data and training

```mermaid
flowchart TD
  Raw[Checked IBM file] --> Clean[Validate fields and normalize numbers]
  Clean --> Report[Snapshot aggregates]
  Clean --> Split[Remove ID and separate labels]
  Split --> CV[Training folds]
  CV --> Pipeline[Derive, encode and fit in each fold]
  Pipeline --> AP[Select by mean average precision]
  AP --> Fit[Full training partition fit]
  Split --> Val[Validation partition]
  Fit --> Choose[Threshold and permutation importance]
  Val --> Choose
  Choose --> Test[Single test evaluation]
  Test --> Save[Bundle and manifest]
  Report --> Save
  Save --> Track[Optional SQLite MLflow run]
```

## Inference and HTTP lifecycle

```mermaid
sequenceDiagram
  participant Browser
  participant API
  participant Inference
  participant Pipeline
  API->>Pipeline: Check version and digest, load once
  Browser->>API: POST JSON
  API->>API: Limit body, validate schema and business rules
  API->>Inference: Normalized frame
  Inference->>Pipeline: Transform then predict
  Pipeline-->>Inference: Probability and optional contributions
  Inference-->>API: Risk, band and flag
  API-->>Browser: Validated JSON or structured error
```

## Local deployment

```mermaid
flowchart LR
  B[Browser] -->|5173| W[Vite or Nginx]
  W -->|/api| A[Uvicorn and FastAPI]
  D[Developer] -->|8001 docs and readiness| A
  A --> R[Read-only model directory in Compose]
```

## Decisions

| Problem | Decision and reason | Trade-off and reason to revisit |
|---|---|---|
| Make data entry and analysis reusable | FastAPI over Flask for request schemas and OpenAPI, React over Streamlit for typed forms, charts and CSV downloads | Two builds. A notebook may suffice for internal model research |
| Evaluate ranking with unequal classes | AP for selection, ROC-AUC and Brier as complementary checks. Logistic regression gives a scaled linear benchmark. Boosting tests interactions | AP depends on prevalence. Revisit utility after collecting treatment outcomes |
| Separate settings from test results | F1 on validation gives recall a role without a known cost ratio | Change the policy when budget, contact harm and response estimates are validated |
| Audit small experiments | Local JSON and CSV alongside optional MLflow SQLite | Single-writer workflow. Move to a managed registry for concurrent authors and approvals |
| Keep preprocessing identical | Versioned joblib pipeline and immutable training snapshot versus separate transforms in the API | Requires trusted artifacts and matching libraries. Evaluate a constrained serving format before accepting external models |
| Explain scores efficiently | Native XGBoost contributions avoid importing SHAP into the default API. The alternative forest explainer needs the analysis extra | Values are sensitive to dependence assumptions and model choice. Use controlled experiments to infer effects |

See the [scikit-learn encoder](https://scikit-learn.org/stable/modules/generated/sklearn.preprocessing.OneHotEncoder.html), [XGBoost Python API](https://xgboost.readthedocs.io/en/stable/python/python_api.html), [MLflow tracking](https://mlflow.org/docs/latest/ml/tracking/), [FastAPI request bodies](https://fastapi.tiangolo.com/tutorial/body/) and [Tailwind Vite integration](https://tailwindcss.com/docs/installation/using-vite).
