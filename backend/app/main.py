from pathlib import Path
from datetime import datetime
import re
import shutil
import pandas as pd
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

BASE_DIR = Path(__file__).resolve().parents[1]
DATA_DIR = BASE_DIR / "data"
DATA_DIR.mkdir(exist_ok=True)
CURRENT_FILE = DATA_DIR / "current_sales.csv"
SAMPLE_FILE = DATA_DIR / "sample_sales.csv"

app = FastAPI(
    title="MarketPulse AI",
    description="Business intelligence API for sales and inventory insights.",
    version="1.0.0",
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

REQUIRED_COLUMNS = {"date", "product", "quantity", "unit_price"}
COLUMN_ALIASES = {
    "sales_date": "date", "order_date": "date", "transaction_date": "date",
    "item": "product", "product_name": "product", "item_name": "product",
    "qty": "quantity", "units": "quantity", "units_sold": "quantity",
    "price": "unit_price", "selling_price": "unit_price", "unitprice": "unit_price",
    "cost": "unit_cost", "cost_price": "unit_cost", "purchase_price": "unit_cost",
    "product_category": "category", "type": "category",
}

class Question(BaseModel):
    question: str = Field(min_length=3, max_length=500)



def normalize_columns(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()

    # Standardize column names
    df.columns = [
        re.sub(r"[^a-z0-9]+", "_", str(c).strip().lower()).strip("_")
        for c in df.columns
    ]

    # Convert alternative column names to standard names
    df = df.rename(
        columns={c: COLUMN_ALIASES.get(c, c) for c in df.columns}
    )

    # Handle duplicate columns created by aliases or uploaded files
    if df.columns.duplicated().any():
        cleaned_columns = {}

        for col in dict.fromkeys(df.columns):
            matching = df.loc[:, df.columns == col]

            if matching.shape[1] > 1:
                cleaned_columns[col] = matching.bfill(axis=1).iloc[:, 0]
            else:
                cleaned_columns[col] = matching.iloc[:, 0]

        df = pd.DataFrame(cleaned_columns, index=df.index)

    # Validate required columns
    missing = REQUIRED_COLUMNS - set(df.columns)

    if missing:
        raise ValueError(
            "Missing required columns: " + ", ".join(sorted(missing))
        )

    # Add optional columns if missing
    if "unit_cost" not in df.columns:
        df["unit_cost"] = 0

    if "category" not in df.columns:
        df["category"] = "Uncategorized"

    # Clean data
    df["date"] = pd.to_datetime(df["date"], errors="coerce")

    for col in ["quantity", "unit_price", "unit_cost"]:
        df[col] = pd.to_numeric(df[col], errors="coerce")

    df["product"] = df["product"].astype(str).str.strip()
    df["category"] = df["category"].fillna("Uncategorized").astype(str)

    df = df.dropna(subset=["date", "quantity", "unit_price"])
    df = df[df["quantity"] >= 0]

    # Calculate business metrics
    df["revenue"] = df["quantity"] * df["unit_price"]
    df["cost"] = df["quantity"] * df["unit_cost"]
    df["profit"] = df["revenue"] - df["cost"]

    if df.empty:
        raise ValueError("No valid sales rows found after cleaning.")

    return df



def load_sales() -> pd.DataFrame:
    path = CURRENT_FILE if CURRENT_FILE.exists() else SAMPLE_FILE
    if not path.exists():
        raise HTTPException(status_code=404, detail="No sales data available. Upload a CSV or Excel file.")
    try:
        raw = pd.read_csv(path)
        return normalize_columns(raw)
    except Exception as exc:
        raise HTTPException(status_code=422, detail=f"Could not read sales data: {exc}")


def money(value: float) -> float:
    return round(float(value), 2)

@app.get("/")
def home():
    return {"message": "Welcome to MarketPulse AI", "status": "running", "docs": "/docs"}

@app.get("/api/health")
def health():
    return {"status": "healthy", "application": "MarketPulse AI"}

@app.get("/api/summary")
def summary():
    df = load_sales()
    total_revenue = df["revenue"].sum()
    total_cost = df["cost"].sum()
    total_profit = df["profit"].sum()
    return {
        "total_revenue": money(total_revenue),
        "total_profit": money(total_profit),
        "total_orders": int(len(df)),
        "units_sold": int(df["quantity"].sum()),
        "profit_margin": money((total_profit / total_revenue * 100) if total_revenue else 0),
        "products_count": int(df["product"].nunique()),
        "date_from": df["date"].min().strftime("%Y-%m-%d"),
        "date_to": df["date"].max().strftime("%Y-%m-%d"),
    }

@app.get("/api/products")
def products():
    df = load_sales()
    grouped = df.groupby("product", as_index=False).agg(
        units_sold=("quantity", "sum"), revenue=("revenue", "sum"), profit=("profit", "sum")
    ).sort_values("revenue", ascending=False)
    return [{**row, "revenue": money(row["revenue"]), "profit": money(row["profit"]), "units_sold": int(row["units_sold"])} for row in grouped.to_dict(orient="records")]

@app.get("/api/daily-sales")
def daily_sales():
    df = load_sales()
    grouped = df.groupby(df["date"].dt.strftime("%Y-%m-%d"), as_index=False)["revenue"].sum()
    grouped = grouped.rename(columns={"date": "day"}).sort_values("day")
    return [{"day": row["day"], "revenue": money(row["revenue"])} for row in grouped.to_dict(orient="records")]

@app.get("/api/categories")
def categories():
    df = load_sales()
    grouped = df.groupby("category", as_index=False)["revenue"].sum().sort_values("revenue", ascending=False)
    return [{"category": row["category"], "revenue": money(row["revenue"])} for row in grouped.to_dict(orient="records")]

@app.post("/api/upload")
async def upload_sales(file: UploadFile = File(...)):
    suffix = Path(file.filename or "").suffix.lower()
    if suffix not in {".csv", ".xlsx", ".xls"}:
        raise HTTPException(status_code=400, detail="Upload a CSV or Excel file (.csv, .xlsx, .xls).")
    temp_path = DATA_DIR / f"upload_{datetime.utcnow().timestamp()}{suffix}"
    try:
        with temp_path.open("wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
        raw = pd.read_csv(temp_path) if suffix == ".csv" else pd.read_excel(temp_path)
        clean = normalize_columns(raw)
        clean.to_csv(CURRENT_FILE, index=False)
        return {"message": "Sales file uploaded and validated.", "rows_processed": int(len(clean)), "filename": file.filename}
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=422, detail=f"Unable to process file: {exc}")
    finally:
        temp_path.unlink(missing_ok=True)

@app.post("/api/ask")
def ask(payload: Question):
    """A deterministic starter assistant. It answers from calculated data, not invented LLM output."""
    df = load_sales()
    q = payload.question.lower()
    total_revenue = float(df["revenue"].sum())
    total_profit = float(df["profit"].sum())
    best = df.groupby("product")["revenue"].sum().sort_values(ascending=False)
    if any(k in q for k in ["best", "top", "highest", "most revenue", "selling the most"]):
        name = str(best.index[0])
        amount = money(best.iloc[0])
        answer = f"{name} is the top product by revenue, generating ₹{amount:,.2f}."
        evidence = {"product": name, "revenue": amount}
    elif any(k in q for k in ["profit", "margin"]):
        margin = (total_profit / total_revenue * 100) if total_revenue else 0
        answer = f"Total estimated profit is ₹{money(total_profit):,.2f}, with a profit margin of {money(margin)}%. This uses the unit_cost column in your file; if it is missing, profit is not meaningful."
        evidence = {"profit": money(total_profit), "profit_margin_percent": money(margin)}
    elif any(k in q for k in ["revenue", "sales", "turnover"]):
        answer = f"Total recorded revenue across {len(df)} sales rows is ₹{money(total_revenue):,.2f}."
        evidence = {"total_revenue": money(total_revenue), "sales_rows": int(len(df))}
    elif any(k in q for k in ["slow", "poor", "least", "lowest"]):
        name = str(best.index[-1])
        amount = money(best.iloc[-1])
        answer = f"{name} has the lowest recorded revenue at ₹{amount:,.2f}. Consider reviewing its pricing, visibility and demand before changing stock levels."
        evidence = {"product": name, "revenue": amount}
    elif any(k in q for k in ["restock", "stock", "inventory"]):
        units = df.groupby("product")["quantity"].sum().sort_values(ascending=False).head(3)
        answer = "Your top three products by recorded units sold are: " + ", ".join(f"{k} ({int(v)} units)" for k, v in units.items()) + ". This is a sales-based signal, not a live stock count; upload inventory quantities for true restocking advice."
        evidence = {"top_products_by_units": [{"product": k, "units_sold": int(v)} for k, v in units.items()]}
    else:
        answer = "I can currently answer questions about total revenue, profit, top-selling products, lowest-revenue products and sales-based restocking signals. Try: 'Which product generated the highest revenue?'"
        evidence = {}
    return {"question": payload.question, "answer": answer, "evidence": evidence, "mode": "rule-based analytics assistant"}
