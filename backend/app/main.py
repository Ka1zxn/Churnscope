import json
import logging
import os
import time
from contextlib import asynccontextmanager
from pathlib import Path

import pandas as pd
from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, PlainTextResponse
from starlette.exceptions import HTTPException as StarletteError
from starlette.middleware.trustedhost import TrustedHostMiddleware

from churnscope import artifact
from churnscope.data import CATS, clean
from churnscope.inference import explain, parse_csv, predict
from churnscope.retention import drift, simulate

from .schemas import (
    Batch,
    Customer,
    Drift,
    Explanation,
    Metrics,
    Outcome,
    Prediction,
    Scenario,
    Shift,
    Summary,
)

logger = logging.getLogger("uvicorn.error")
prefix = "/api/v1"
template = Path("data/samples/customers.csv")


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.bundle = None
    try:
        app.state.bundle = artifact.load()
    except (OSError, ValueError, KeyError, ImportError, EOFError) as exc:
        logger.warning(
            json.dumps({"event": "model_unavailable", "type": type(exc).__name__})
        )
    yield


app = FastAPI(
    title=os.getenv("APP_NAME", "ChurnScope"), version="1.0", lifespan=lifespan
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv(
        "WEB_ORIGINS", "http://127.0.0.1:5173,http://localhost:5173"
    ).split(","),
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)
app.add_middleware(
    TrustedHostMiddleware,
    allowed_hosts=["localhost", "127.0.0.1", "testserver", "backend"],
)


def error(status: int, message: str):
    return JSONResponse(
        {"error": {"status": status, "message": message}}, status_code=status
    )


@app.middleware("http")
async def limit(request: Request, call_next):
    start = time.monotonic()
    if request.method == "POST":
        if request.headers.get("content-type", "").split(";")[0] != "application/json":
            return error(415, "Send an application/json body.")
        size = request.headers.get("content-length", "")
        if not size.isdecimal() or "transfer-encoding" in request.headers:
            return error(411, "Content-Length required.")
        if int(size) > 512000:
            return error(413, "Body exceeds 512,000 bytes.")
    response = await call_next(request)
    route = request.scope.get("route")
    logger.info(
        json.dumps(
            {
                "route": getattr(route, "path", "unknown"),
                "status": response.status_code,
                "ms": round((time.monotonic() - start) * 1000, 1),
            }
        )
    )
    response.headers["Cache-Control"] = "no-store"
    return response


@app.exception_handler(RequestValidationError)
async def invalid(request, exc):
    issue = exc.errors()[0]
    return error(422, f"{'.'.join(map(str, issue['loc']))} — {issue['msg']}")


@app.exception_handler(StarletteError)
async def unavailable(request, exc):
    return error(exc.status_code, str(exc.detail))


@app.exception_handler(ValueError)
async def invalid_data(request, exc):
    return error(422, str(exc))


def model(request: Request) -> dict:
    if request.app.state.bundle is None:
        raise HTTPException(
            503,
            "Model unavailable. Run python -m churnscope.train from the project and restart the API.",
        )
    return request.app.state.bundle


@app.get("/health")
def health() -> dict:
    return {"status": "alive"}


@app.get("/ready")
def ready(b=Depends(model)) -> dict:
    return {"status": "ready", "version": b["manifest"]["version"]}


@app.get(prefix + "/model-info")
def info(b=Depends(model)) -> dict:
    return {
        **b["manifest"],
        "categories": CATS,
        "sample": parse_csv(template.read_text()).iloc[0].to_dict(),
    }


@app.get(prefix + "/metrics")
def metrics(b=Depends(model)) -> Metrics:
    return Metrics(**b["metrics"])


@app.get(prefix + "/analytics")
def analytics(b=Depends(model)) -> Summary:
    return Summary(**b["analytics"])


@app.get(prefix + "/template", response_class=PlainTextResponse)
def example():
    return PlainTextResponse(
        template.read_text(),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=customers.csv"},
    )


@app.post(prefix + "/predict", response_model=Prediction)
def single(body: Customer, b=Depends(model)):
    return predict(b, clean(pd.DataFrame([body.model_dump()])))[0]


@app.post(prefix + "/explain", response_model=Explanation)
def local(body: Customer, b=Depends(model)):
    return explain(b, clean(pd.DataFrame([body.model_dump()])))


@app.post(prefix + "/predict-batch", response_model=list[Prediction])
def batch(body: Batch, b=Depends(model)):
    return predict(b, parse_csv(body.csv_text))


@app.post(prefix + "/business-simulation", response_model=list[Outcome])
def simulation(body: Scenario, b=Depends(model)):
    return simulate(b["scenario"], **body.model_dump())


@app.post(prefix + "/drift-report", response_model=list[Shift])
def monitoring(body: Drift, b=Depends(model)):
    incoming = (
        None if body.csv_text is None else parse_csv(body.csv_text, allow_unknown=True)
    )
    return drift(b, incoming, body.tolerance)
