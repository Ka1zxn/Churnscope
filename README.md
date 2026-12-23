# ChurnScope
A local telecom retention workbench. Estimate churn risk for an individual or a CSV, inspect the model’s reasoning, and compare the hypothetical cost of outreach under a budget.

![Live dashboard captured with Edge](docs/overview.png)

The [Loopo interface](docs/UI_DESIGN_DECISIONS.md) includes a [mobile layout](docs/overview-mobile.png), Ctrl+K page search and adjustable table density. Only density is saved in browser preferences.

## Languages and technologies

| Area | Technologies |
|---|---|
| Languages | Python, TypeScript, HTML, CSS, PowerShell |
| Machine learning | scikit-learn, XGBoost, pandas, NumPy, MLflow |
| Backend | FastAPI, Pydantic, Uvicorn |
| Frontend | React, Vite, Tailwind CSS, Recharts |
| Testing and delivery | pytest, Playwright, Ruff, ESLint, Docker Compose, GitHub Actions |

## What the model learned

On the [IBM Telco sample](docs/DATASET.md), 1,869 of 7,043 customers churned. Month-to-month customers accounted for 1,655 of these cases. Contract, tenure and internet service are informative associations. The dataset does not establish which intervention would prevent churn.

| Candidate on original fields | Mean training CV average precision | Validation ROC-AUC |
|---|---:|---:|
| Prior baseline | 0.265 | 0.500 |
| Logistic regression, C=1 | 0.665 | 0.836 |
| Random forest | 0.666 | 0.834 |
| XGBoost, depth 2 | **0.676** | **0.840** |

The selected pipeline used the 19 original predictors. The decision rule maximized validation F1 at **0.39**. On 1,409 held-out customers it achieved ROC-AUC **0.844**, average precision **0.662**, precision **59.3%**, recall **67.9%** and F1 **0.633**. It caught only one of 45 churn cases on fixed-term plans. Review [errors and uncertainty](docs/MODEL_CARD.md) before considering any outreach. See [all 13 candidates](reports/metrics/comparison.csv).

## Run locally

Use uv, CPython 3.12 and Node 24 or 26 with npm. Start in this directory. The first training run downloads about 1 MB from IBM if missing. No API key or GPU is required. Skip setup and training when using the prepared workspace.

```powershell
./scripts/setup.ps1
./scripts/train.ps1
./scripts/start.ps1 api
# In another terminal in ChurnScope
./scripts/start.ps1 web
```

Open [the app](http://127.0.0.1:5173) and [interactive API docs](http://127.0.0.1:8001/docs). [Cross-platform commands, configuration, tests, Docker and troubleshooting](docs/OPERATIONS.md)

## One-minute demo

1. In Customer mix, switch Contract to Payment Method. Toggle All and Churned to compare the two populations.
2. Click Predict risk and score the included editable example. Inspect the signed contributions. The example is illustrative, and the displayed prediction comes from the saved model.
3. In Batch scoring, download the CSV template, upload it, score all three rows and download the report.
4. Compare thresholds in Retention plan. Simulate drift under Data drift and inspect the warnings. End with the missed cases in Model report.

![Prediction and local explanation](docs/prediction.png)

## How it fits together

```mermaid
flowchart LR
  IBM[IBM CSV] --> Q[Schema and quality checks] --> S[Stratified split]
  S --> P[scikit-learn pipeline and XGBoost] --> A[Versioned local artifact]
  P --> R[MLflow and metrics]
  A --> I[Shared inference] --> F[FastAPI]
  I --> C[Python CLI]
  F <--> W[React, TypeScript and Recharts]
```

- `src/churnscope` owns data, modeling, evaluation, inference, scenarios and drift. `backend/app` handles HTTP validation and model lifecycle. `frontend/src` contains the Vite and Tailwind client.
- `configs`, `scripts`, `tests`, `notebooks` and `reports` support reproduction. Local training creates ignored `artifacts` and `data/raw` directories.
- [Architecture and decisions](docs/ARCHITECTURE.md) · [API examples](docs/API.md) · [Model card](docs/MODEL_CARD.md) · [Data dictionary and attribution](docs/DATASET.md)

The highest-value next experiment is a future-period validation split on newly collected records, followed by a randomized outreach trial. This AI-assisted study has no production deployment or measured financial outcome. Project licensing is pending owner review.
