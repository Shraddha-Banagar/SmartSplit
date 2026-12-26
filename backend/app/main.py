from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from app.config import settings
from app.database import engine, Base
from app import models  # noqa: F401 - register models
from app.routes import auth, groups, expenses, receipts, settlements, reports

# Create tables (simple bootstrap; Alembic can be added for prod migrations)
Base.metadata.create_all(bind=engine)

app = FastAPI(title=settings.APP_NAME, version="1.0.0")

# Allow local dev web and Expo/mobile origins.
app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"^(https?|exp)://(localhost|127\.0\.0\.1|10\.0\.2\.2|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}):\d+$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    # Return a real message (and keep CORS headers via middleware) instead of a generic 500 body.
    return JSONResponse(status_code=500, content={"detail": f"Internal server error: {type(exc).__name__}: {exc}"})

app.include_router(auth.router)
app.include_router(auth.users_router)
app.include_router(groups.router)
app.include_router(expenses.router)
app.include_router(receipts.router)
app.include_router(settlements.router)
app.include_router(reports.router)


@app.get("/api/health")
def health():
    return {"status": "ok", "app": settings.APP_NAME}
