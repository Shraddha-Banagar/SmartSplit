from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import settings
from app.database import engine, Base
from app import models  # noqa: F401 - register models
from app.routes import auth, groups, expenses, receipts, settlements, reports

# Create tables (simple bootstrap; Alembic can be added for prod migrations)
Base.metadata.create_all(bind=engine)

app = FastAPI(title=settings.APP_NAME, version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list or ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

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
