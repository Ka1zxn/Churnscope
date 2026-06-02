"""Execute each notebook in its own kernel. Keep generated output private."""

import os
from pathlib import Path

import nbformat
from nbclient import NotebookClient

os.environ["OMP_NUM_THREADS"] = "1"
os.environ["OPENBLAS_NUM_THREADS"] = "1"
os.environ.setdefault("IPYTHONDIR", str(Path("artifacts/ipython").resolve()))
out = Path("artifacts/executed")
out.mkdir(parents=True, exist_ok=True)
for path in sorted(Path("notebooks").glob("*.ipynb")):
    print("Running", path, flush=True)
    nb = nbformat.read(path, as_version=4)
    NotebookClient(nb, timeout=300, kernel_name="python3").execute()
    nbformat.write(nb, out / path.name)
