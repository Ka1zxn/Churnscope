"""Trusted local training outputs only. Checksums detect corruption, not authorship."""

import hashlib
import json
import os
import platform
from datetime import UTC, datetime
from importlib.metadata import version
from pathlib import Path

import joblib

from .data import FIELDS, SHA


def versions() -> dict:
    return {
        p: version(p)
        for p in ["numpy", "pandas", "scikit-learn", "joblib", "scipy", "xgboost"]
    }


def save(bundle: dict, root: Path = Path("artifacts")) -> Path:
    now = datetime.now(UTC)
    name = now.strftime("%Y%m%dT%H%M%S%fZ")
    folder = root / name
    folder.mkdir(parents=True)
    path = folder / "pipeline.joblib"
    joblib.dump(bundle, path, compress=3)
    manifest = {
        "model": bundle["metrics"]["winner"],
        "version": name,
        "created": now.isoformat(),
        "python": platform.python_version(),
        "data_sha256": SHA,
        "dependencies": versions(),
        "features": FIELDS,
        "preprocessing": 1,
        "config": bundle["config"],
        "evaluation": bundle["metrics"]["test"],
        "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
        "limitations": "IBM snapshot only. No causal or future-period validation.",
    }
    (folder / "manifest.json").write_text(json.dumps(manifest, indent=2))
    pointer = root / (name + ".tmp")
    pointer.write_text(name)
    pointer.replace(root / "current")
    return folder


def load(root: Path | None = None) -> dict:
    root = root or Path(os.getenv("ARTIFACT_ROOT", "artifacts"))
    name = os.getenv("MODEL_VERSION") or (root / "current").read_text().strip()
    if not name.isalnum():
        raise ValueError("Invalid version")
    folder = root / name
    manifest = json.loads((folder / "manifest.json").read_text())
    if (
        manifest["dependencies"] != versions()
        or manifest["features"] != FIELDS
        or manifest["preprocessing"] != 1
        or manifest["data_sha256"] != SHA
        or manifest["version"] != name
        or manifest["python"].split(".")[:2]
        != list(platform.python_version_tuple()[:2])
    ):
        raise ValueError("Incompatible model. Restore locked environment or retrain.")
    with (folder / "pipeline.joblib").open("rb") as handle:
        if hashlib.file_digest(handle, "sha256").hexdigest() != manifest["sha256"]:
            raise ValueError("Corrupt model")
        handle.seek(0)
        return {**joblib.load(handle), "manifest": manifest}
