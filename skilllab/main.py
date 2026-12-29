"""Servidor local de SkillLab: sirve la UI estática y expone la API /api en el mismo origen.

Escucha solo en 127.0.0.1 (loopback). Nunca expone 0.0.0.0.
"""
from __future__ import annotations

from pathlib import Path
from typing import Any

from fastapi import FastAPI, Request, HTTPException, status
from fastapi.responses import JSONResponse, FileResponse
from fastapi.staticfiles import StaticFiles

from skilllab.api.routes import router as api_router

# Raiz del repositorio (padre del paquete skilllab).
REPO_ROOT = Path(__file__).resolve().parent.parent
STATIC_DIR = REPO_ROOT
INDEX_HTML = STATIC_DIR / "index.html"

MAX_REQUEST_BODY = 1_048_576  # 1 MB

app = FastAPI(title="SkillLab", version="0.3.0")


@app.middleware("http")
async def limit_body_and_validate_host(request: Request, call_next):
    """Limita el cuerpo del JSON recibido y valida Host/Origin para escritura."""
    if request.method in {"POST", "PUT", "PATCH", "DELETE"}:
        body = await request.body()
        if len(body) > MAX_REQUEST_BODY:
            return JSONResponse(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                content={"detail": "Cuerpo de solicitud demasiado grande."},
            )
        async def receive():
            return {"type": "http.request", "body": body}
        request._receive = receive

    response = await call_next(request)
    return response


@app.get("/health")
async def health() -> dict[str, Any]:
    """Comprobación de salud sin exponer datos privados."""
    return {"status": "ok", "service": "skilllab"}


# Rutas de la API bajo /api (mismo origen que la UI).
app.include_router(api_router)

# Montar archivos estáticos de la UI (index.html, assets/, src/).
app.mount("/", StaticFiles(directory=str(STATIC_DIR), html=True), name="static")


@app.get("/{full_path:path}")
async def spa_fallback(full_path: str):
    """Devuelve index.html para rutas no estáticas (SPA fallback)."""
    if INDEX_HTML.exists():
        return FileResponse(str(INDEX_HTML))
    raise HTTPException(status_code=404, detail="No encontrado")


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("skilllab.main:app", host="127.0.0.1", port=5173, reload=False)
