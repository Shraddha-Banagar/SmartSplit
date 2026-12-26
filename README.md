# SmartSplit

AI-powered group expense-sharing platform (Tricount-inspired) with manual-first expense tracking, deterministic settlements, and optional receipt OCR extraction.

## Stack
- Frontend: React + Vite + Tailwind CSS + Axios + Recharts
- Backend: FastAPI + SQLAlchemy + Pydantic v2 + PostgreSQL
- Storage: Supabase Storage / S3-compatible private bucket (signed URLs)
- OCR/AI: OpenCV + PaddleOCR (primary), optional Tesseract fallback, optional Gemini structured extraction fallback

## Project Structure
See repository tree in the task description.

## Prerequisites
- Python 3.11+
- Node.js 18+
- PostgreSQL (local or Supabase Postgres)

## Backend Setup
```bash
cd backend
python -m venv .venv
# Windows PowerShell
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env  # then edit values
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

## Frontend Setup
```bash
cd frontend
npm install
copy .env.example .env  # then edit values
npm run dev
```

## Environment Variables
### backend/.env
- `DATABASE_URL` - PostgreSQL URL (e.g. `postgresql+psycopg2://user:pass@localhost:5432/smartsplit`)
- `SECRET_KEY` - JWT signing secret
- `ACCESS_TOKEN_EXPIRE_MINUTES` - token TTL
- `CORS_ORIGINS` - comma-separated frontend origins
- `STORAGE_PROVIDER` - `supabase` or `local` (local for dev)
- `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `SUPABASE_BUCKET` - for Supabase Storage
- `SIGNED_URL_EXPIRE_SECONDS` - signed URL TTL
- `GEMINI_API_KEY` - optional; enables Gemini fallback extraction
- `OCR_ENGINE` - `paddle` (default) or `tesseract`

### frontend/.env
- `VITE_API_URL` - backend base URL (e.g. `http://localhost:8000`)

### mobile/.env
- `EXPO_PUBLIC_API_URL` - optional override for the backend base URL; leave empty to auto-detect from the Expo dev server host (`http://<LAN host>:8000`). For Android emulator set `http://10.0.2.2:8000`; for a physical device use the computer's LAN IP. The backend must listen on `0.0.0.0:8000`.

## Core Rules
- Manual expense entry always works; receipt scanning is optional assistance.
- All financial math (splits, rounding, balances, settlement optimization) is deterministic backend logic.
- Receipt files are stored privately; API returns short-lived signed URLs.
- OCR/LLM extraction is validated with Pydantic and never treated as financial authority.

## API Overview
- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- `GET/POST /api/groups`, `GET/PATCH/DELETE /api/groups/{id}`, member management
- `GET/POST /api/groups/{id}/expenses`, `PATCH/DELETE /api/expenses/{id}`
- `POST /api/receipts/scan` (multipart image) -> extracted fields + receipt id
- `GET/POST /api/groups/{id}/settlements`, `GET /api/groups/{id}/balances`
- `GET /api/groups/{id}/reports/summary`, `GET /api/groups/{id}/reports/export?format=csv|pdf`

## Tests
```bash
cd backend
pytest -q
```

## Deployment Notes
- Frontend: Vercel (set `VITE_API_URL`)
- Backend: Render/Railway (set env vars, use managed Postgres)
- Configure CORS_ORIGINS to deployed frontend URL.
