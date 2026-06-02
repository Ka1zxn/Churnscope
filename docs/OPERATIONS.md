# Install, verify and operate

Start from ChurnScope. The Windows scripts use the local .venv, npm.cmd and uv. PowerShell 7 is recommended. If local scripts are restricted, run the commands individually without changing system policy.

```powershell
uv sync --locked --python 3.12 --extra analysis
npm.cmd ci --prefix frontend
.venv/Scripts/python.exe -m churnscope.data
.venv/Scripts/python.exe -m churnscope.analysis
.venv/Scripts/python.exe -m churnscope.train --track
.venv/Scripts/python.exe -m churnscope.inference data/samples/customers.csv --explain
.venv/Scripts/python.exe scripts/notebooks.py
.venv/Scripts/python.exe -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8001 --no-access-log
# Second terminal
npm.cmd run dev --prefix frontend
# Third terminal
./scripts/test.ps1 -Browser
```

Linux and macOS use the equivalent commands below. Run each server in its own terminal. Use `source .venv/bin/activate` again when starting a new shell.

```bash
uv sync --locked --python 3.12 --extra analysis
source .venv/bin/activate
npm ci --prefix frontend
python -m churnscope.data
python -m churnscope.analysis
OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 python -m churnscope.train --track
python -m churnscope.inference data/samples/customers.csv
python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8001 --no-access-log
# Another terminal
npm run dev --prefix frontend
# From the project root with the environment active
python -m pytest --cov=churnscope --cov=backend
ruff check src backend tests
mypy src backend
npm run lint --prefix frontend
npm run build --prefix frontend
(cd frontend && npx playwright install chromium && npm test)
```

Windows browser checks use installed Edge. Use `BASE_URL` to override the browser target. Browser tests capture new screenshots under docs. The smoke tests expect the default dataset and an available current model. On an untrained checkout, tests requiring a real artifact skip. CI downloads the small checksum-pinned IBM sample before testing and requires outbound access. No credentials or paid services are needed.

## Artifacts and configuration

- `configs/train.json` contains folds, seed, sample size, tree count, split fractions, bootstrap count and AP tolerance. Keep enough examples of both classes in each fold. A subset run with `sample_rows` set to 1000 is useful for experimentation. Use a separate checkout for experiments because training activates a new version and replaces report files.
- Training saves `artifacts/<version>/pipeline.joblib` and `manifest.json` together. It updates `artifacts/current` only after saving both. To install a trusted export copy the entire version directory under artifacts and set `MODEL_VERSION` to its directory name. Restart the API. A version mismatch requires the original lockfile or retraining. Existing API processes keep their original model until restarted. Store the matching reports alongside any archive. Never send a bundle to a public registry without reviewing data rights.
- Inspect the stored results with notebook 05 and the model page. Notebook 04 reruns comparisons without changing the serving artifact. Execute notebooks sequentially. Outputs go to `artifacts/executed`. Local tracking uses `artifacts/tracking.db` when `--track` is enabled. Query with MLflow's client using `sqlite:///artifacts/tracking.db`. The skinny package does not promise a tracking web UI.
- See [.env.example](../.env.example). Set native variables in the shell, e.g. `$env:API_PORT='8101'` in **both** terminals and `$env:WEB_PORT='5183'` for Vite. Use the start scripts. Only Compose automatically reads the root .env here. Copy frontend/.env.example to frontend/.env.local for builds. Client variables are public. APP_NAME controls OpenAPI and VITE_APP_NAME the visible branding.
- Use one CPU training job and one Uvicorn worker on low-memory systems. Batch prediction caps memory. Windows development ran on a 7.37 GiB system. Optional plotting, SHAP, notebooks and MLflow add considerable installation weight. The default XGBoost runtime uses native contributions. If a custom forest wins, install the analysis extra for SHAP before requesting explanations. CPU training needs no Colab.

## Containers and deployment

Train natively first. Stop native servers or change host ports. From the root run `docker compose config`, `docker compose build`, `docker compose up -d --wait` and `docker compose down`. The API mounts artifacts read-only, waits for readiness and runs without root. Nginx serves the production bundle and proxies /api. Images exclude raw data and local models. The Linux XGBoost wheel can have larger dependencies. Use [Docker Compose health gates](https://docs.docker.com/compose/how-tos/startup-order/) and [uv container guidance](https://docs.astral.sh/uv/guides/integration/docker/).

The local Compose configuration passed validation. Docker Desktop was found off PATH, but its engine failed to start. Image builds and container startup remain unverified.

For a future [Render web service](https://render.com/docs/web-services), adapt Uvicorn to bind the provider's PORT on 0.0.0.0 inside its container, configure the trusted host and HTTPS origins and provision trusted persistent storage. The current configuration is local only. Assess paid memory, storage, build minutes and egress before provisioning. No deployment credentials or public deployment workflow are included.

## Security, testing and recovery

Loopback services have no user authentication. Restrict access to the host. Request logs record route templates, timing and status. Do not upload personal identifiers. Inputs are processed in memory and results can remain in browser downloads. Training artifacts contain reference inputs. Joblib can execute code. Only use locally trained or independently authenticated artifacts. A co-located hash detects corruption and cannot establish origin. Public use would require authentication, authorization, controlled retention, strong ingress limits and timeouts, restricted logs, rate limiting, transport protection, model provenance review and fairness review.

| Symptom | Diagnostic and action |
|---|---|
| Overview cannot connect | Check /health then /ready. Start both processes, verify ports and restart Vite after environment changes |
| 503 | Check artifacts/current, MODEL_VERSION and lock versions. Restore trusted files or retrain and restart |
| 422 | Inspect the indicated record. Check SeniorCitizen strings, service combinations and blank totals |
| uv cache denied | Set UV_CACHE_DIR to a writable local directory. Use the locked Python 3.12 environment |
| Charts or notebooks unavailable | Sync the analysis extra and use its kernel from the project directory |
| High memory or slow responses | Stop concurrent training, reduce batch size, run one process and use the native CPU path |
| Port already in use | Check the existing service before changing ports. Never terminate unrelated processes |

Test assertions cover schema and category failures, blank totals, train/test isolation, features, confusion counts, budget caps, drift, artifact corruption and reload, SHAP reconstruction, readiness, all domain routes, browser error states and CSV export. The 68% coverage figure measures pytest only. The independent full training run and notebooks are outside that measurement.
