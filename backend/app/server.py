"""Production entry point: one server for both the API (/api) and the built website."""
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from app.config import ROOT
from app.main import app

site = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
site.mount("/api", app)
site.mount("/", StaticFiles(directory=ROOT / "frontend" / "dist", html=True))
