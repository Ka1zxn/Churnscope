# IBM Telco data and input contract

[IBM-Labs sample repository](https://github.com/IBM-Labs/telco-customer-churn-on-icp4d) · [CSV](https://raw.githubusercontent.com/IBM-Labs/telco-customer-churn-on-icp4d/master/data/Telco-Customer-Churn.csv) · [Upstream licence](https://github.com/IBM-Labs/telco-customer-churn-on-icp4d/blob/master/LICENSE)

The repository identifies Apache-2.0. A separate data licence and a numbered CSV release were not established. Keep the raw file, trained bundle containing reference rows and MLflow store private. Review dataset rights before redistribution. The original three-row scoring template contains illustrative inputs created for this app.

Run `python -m churnscope.data` from the project root with the installed environment. Alternatively save the linked CSV unchanged as `data/raw/telco.csv`. SHA-256 of the verified snapshot is `16320c9c1ec72448db59aa0a26a0b95401046bef5d02fd3aeb906448e3055e91`. Conversion of line endings changes this value. Acquisition refuses unexpected bytes or a mismatched existing file.

## Data dictionary

| Field | Meaning and accepted values |
|---|---|
| customerID | Unique customer key, used only for integrity checks |
| Churn | Reported departure in the last month, Yes positive and No negative. Training label only |
| gender | Female or Male in this sample. Restricted representation |
| SeniorCitizen | String 0 or 1 for recorded senior status |
| Partner, Dependents | Has partner or dependents respectively, Yes or No |
| tenure | Whole months as customer, observed 0–72 |
| PhoneService | Phone subscription, Yes or No |
| MultipleLines | Yes, No or No phone service |
| InternetService | DSL, Fiber optic or No |
| OnlineSecurity, OnlineBackup | Security and backup subscriptions |
| DeviceProtection, TechSupport | Device protection and support subscriptions |
| StreamingTV, StreamingMovies | TV and movie subscriptions |
| Contract | Month-to-month, One year or Two year |
| PaperlessBilling | Yes or No |
| PaymentMethod | Bank transfer (automatic), Credit card (automatic), Electronic check or Mailed check |
| MonthlyCharges | Current billed amount per month |
| TotalCharges | Cumulative billed amount. Null or blank accepted only at zero tenure |

All six internet add-ons accept Yes or No when connected and require No internet service otherwise. Phone service and MultipleLines must agree. The public scoring schema excludes both training-only fields. Numeric caps are engineering guardrails of 1,200 months, 100,000 monthly and 100,000,000 total. Values beyond the observed training range need review even when accepted.

## Evidence

[Quality summary](../reports/metrics/quality.json) covers 7,043 rows × 21 columns with no duplicate IDs. All eleven missing totals were at tenure zero, so preprocessing uses zero accrued charges. The 1.5 × interquartile range rule flagged no numeric outliers. We did not trim long-tenure accounts. Explore [billing](../reports/figures/billing.png) and [service](../reports/figures/services.png) rates in notebook 01.

The snapshot lacks precise feature observation dates, cancellation dates, sampling weights, experimental assignments and post-intervention outcomes. Reconstruct point-in-time inputs before operational forecasting. Demographic fields can reproduce historical inequity. Review alternatives that omit them and examine proxy effects on independent data.
