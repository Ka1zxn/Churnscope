# API and inference

The web client uses the same-origin `/api/v1` proxy. Call the API directly at http://127.0.0.1:8001 or use [Swagger](http://127.0.0.1:8001/docs). Start from the ChurnScope directory.

```powershell
$api = "http://127.0.0.1:8001/api/v1"
$customer = (Invoke-RestMethod "$api/model-info").sample
$body = $customer | ConvertTo-Json
Invoke-RestMethod "$api/predict" -Method Post -ContentType application/json -Body $body
Invoke-RestMethod "$api/explain" -Method Post -ContentType application/json -Body $body
$batch = @{csv_text = Get-Content -Raw data/samples/customers.csv} | ConvertTo-Json
Invoke-RestMethod "$api/predict-batch" -Method Post -ContentType application/json -Body $batch
Invoke-RestMethod "$api/drift-report" -Method Post -ContentType application/json -Body '{}'
```

| Method and path | Input and result |
|---|---|
| GET /health, /ready | Process liveness, then loaded model status |
| GET /api/v1/model-info | Version, dependencies, fields, allowed values and example |
| GET /api/v1/metrics | CV and validation comparison, winner test metrics, errors and importance |
| GET /api/v1/analytics | Snapshot totals, segment counts, correlations and quality checks |
| GET /api/v1/template | UTF-8 CSV with three illustrative rows |
| POST /api/v1/predict | One customer → one-based record number, risk, flag and segment |
| POST /api/v1/explain | Same body → prediction plus base, units, transformed factors and summary |
| POST /api/v1/predict-batch | JSON object containing csv_text → predictions in input order |
| POST /api/v1/business-simulation | Six inputs below → requested scenario first, then distinct comparison thresholds |
| POST /api/v1/drift-report | Optional csv_text and tolerance (default 0.15) → per-field and risk diagnostics. Omit csv_text for simulation |

```json
{"lifetime_value":600,"contact_cost":5,"incentive":30,"success":0.25,"budget":5000,"threshold":0.39}
```

High means risk at least the decision threshold. Medium starts at half the threshold. Low covers the rest. These are display bands. For the original demonstration row, the saved model produced a high score of 0.676197. See [input types](DATASET.md).

POST requests use JSON with a Content-Length up to 512,000 bytes. CSV text is limited to 500,000 characters and 1,000 records. The UI limits input files to 490,000 bytes. Encoding overhead can still exceed the HTTP cap. Split large files. Business validation failures return HTTP 422, e.g. `{"error":{"status":422,"message":"Record 1: invalid gender. Choose from Female, Male"}}`. Other cases include 411 for missing length, 413 for oversize, 415 for wrong media type and 503 when no compatible bundle is loaded. Input is validated synchronously before any batch prediction. No partial download is returned.
