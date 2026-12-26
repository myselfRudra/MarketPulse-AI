# MarketPulse AI

A beginner-friendly full-stack business intelligence MVP. Upload a CSV or Excel sales report, view revenue and product analytics, and ask simple questions about the uploaded data.

## Features
- CSV, XLSX and XLS upload
- Column validation and basic data cleaning with Pandas
- Revenue, estimated profit, units sold and product count KPIs
- Daily revenue and category revenue charts
- Product performance table
- Data-grounded starter Q&A endpoint (rule-based, no LLM key required)
- Sample sales dataset included

## Stack
- Backend: Python, FastAPI, Pandas
- Frontend: React, Vite, Recharts, Lucide
- Demo data storage: CSV file on disk

> This is a learning MVP, not production-ready software. It currently uses a local CSV file for the active dataset and a deterministic Q&A assistant. It does not yet include user accounts, tenant isolation, database persistence, real-time inventory, or an LLM integration. Add those before handling real client data.

## Requirements
- Python 3.10+
- Node.js 18+
- npm

## Run the backend

```bash
cd backend
python -m venv venv
```

Windows PowerShell:

```powershell
.\venv\Scripts\Activate.ps1
```

macOS/Linux:

```bash
source venv/bin/activate
```

Install and run:

```bash
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Backend: http://127.0.0.1:8000
API docs: http://127.0.0.1:8000/docs

The app loads `backend/data/sample_sales.csv` by default. Uploading a file replaces the active dataset at `backend/data/current_sales.csv`.

## Run the frontend

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the URL printed by Vite, normally http://localhost:5173.

If the backend runs somewhere else, create `frontend/.env`:

```env
VITE_API_URL=http://127.0.0.1:8000
```

## Expected upload columns

Required columns (common aliases are accepted):
- `date`
- `product`
- `quantity`
- `unit_price`

Optional:
- `category`
- `unit_cost` (needed for meaningful profit calculations)

Example:

```csv
date,product,category,quantity,unit_price,unit_cost
2026-11-01,Notebook,Stationery,24,65,38
```

## API endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/` | Welcome/status |
| GET | `/api/health` | Health check |
| GET | `/api/summary` | KPI summary |
| GET | `/api/products` | Product ranking |
| GET | `/api/daily-sales` | Daily revenue series |
| GET | `/api/categories` | Revenue by category |
| POST | `/api/upload` | Upload CSV/Excel file |
| POST | `/api/ask` | Ask a data question |

## Suggested next upgrades
1. Add MySQL/PostgreSQL persistence and upload history.
2. Add authentication and per-business data isolation.
3. Add inventory quantity fields and actual stock alerts.
4. Add LLM-based natural-language query planning with strict read-only SQL and validation.
5. Add tests, Docker Compose, deployment and monitoring.
