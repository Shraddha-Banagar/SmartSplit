import re
from datetime import datetime, date
from typing import Optional, List
from pydantic import BaseModel, field_validator


class ReceiptItem(BaseModel):
    name: str
    price: float


class ReceiptExtract(BaseModel):
    merchant: Optional[str] = None
    date: Optional[date] = None
    currency: Optional[str] = None
    subtotal: Optional[float] = None
    tax: Optional[float] = None
    discount: Optional[float] = None
    total: Optional[float] = None
    items: List[ReceiptItem] = []
    category: Optional[str] = None
    confidence: float = 0.0
    requires_review: bool = True
    raw_text_preview: str = ""
    warnings: List[str] = []

    @field_validator("total", "subtotal", "tax", "discount")
    @classmethod
    def money_valid(cls, v):
        if v is None:
            return None
        if v < 0 or v > 1_000_000:
            return None
        return round(float(v), 2)

    @field_validator("currency")
    @classmethod
    def currency_valid(cls, v):
        if v:
            v = v.upper().strip()
            if len(v) == 3 and v.isalpha():
                return v
        return None

    @field_validator("merchant")
    @classmethod
    def merchant_clean(cls, v):
        if v:
            v = re.sub(r"\s+", " ", v).strip()[:120]
            return v or None
        return None


def _parse_amount(s: str) -> Optional[float]:
    s = s.strip().replace(" ", "")
    if re.search(r",\d{2}$", s) and re.search(r"\.\d{3}", s):
        s = s.replace(".", "").replace(",", ".")
    elif re.search(r"\.\d{2}$", s) and re.search(r",\d{3}", s):
        s = s.replace(",", "")
    elif re.search(r",\d{2}$", s):
        s = s.replace(",", ".")
    else:
        s = s.replace(",", "")
    try:
        val = float(s)
        if 0 <= val < 1_000_000:
            return round(val, 2)
    except Exception:
        return None
    return None


def extract_fields_deterministic(text: str) -> ReceiptExtract:
    """
    Rule-based extraction from OCR text. Deterministic, no LLM.
    """
    lines = [l.strip() for l in text.splitlines() if l.strip()]
    lower = text.lower()
    result = ReceiptExtract(raw_text_preview=text[:800], confidence=0.0, requires_review=True)
    score = 0.0

    # merchant
    for line in lines[:6]:
        if len(line) < 3:
            continue
        if re.match(r"^[\d\s/.\-:$€£₹]+$", line):
            continue
        if re.search(r"(receipt|invoice|tax invoice|vat|tel|phone|date|time|total|subtotal|gst)", line.lower()):
            continue
        result.merchant = line[:120]
        score += 0.15
        break

    # date
    date_patterns = [
        (r"(\d{4}[/-]\d{1,2}[/-]\d{1,2})", ["%Y-%m-%d", "%Y/%m/%d"]),
        (r"(\d{1,2}[/-]\d{1,2}[/-]\d{4})", ["%d/%m/%Y", "%m/%d/%Y", "%d-%m-%Y", "%m-%d-%Y"]),
        (r"(\d{1,2}[/-]\d{1,2}[/-]\d{2})", ["%d/%m/%y", "%m/%d/%y", "%d-%m-%y"]),
        (r"(\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{2,4})", ["%d %b %Y", "%d %B %Y", "%d %b %y"]),
    ]
    for pat, fmts in date_patterns:
        m = re.search(pat, text, re.IGNORECASE)
        if m:
            for fmt in fmts:
                try:
                    result.date = datetime.strptime(m.group(1), fmt).date()
                    score += 0.15
                    break
                except Exception:
                    continue
        if result.date:
            break

    def find_amount_for(keywords, exclude=None):
        exclude = exclude or []
        for kw in keywords:
            for line in lines:
                ll = line.lower()
                if kw in ll and not any(ex in ll for ex in exclude):
                    matches = re.findall(r"([0-9][0-9,]*[.][0-9]{2}|[0-9][0-9.]*[,][0-9]{2}|[0-9]+[.][0-9]{2})", line)
                    if matches:
                        val = _parse_amount(matches[-1])
                        if val is not None:
                            return val
        return None

    result.total = find_amount_for(["grand total", "amount due", "total due", "balance due", "net total", "total amount", "total"], exclude=["subtotal"])
    result.subtotal = find_amount_for(["subtotal", "sub total", "sub-total"])
    result.tax = find_amount_for(["tax", "gst", "vat", "cgst", "sgst"])
    result.discount = find_amount_for(["discount", "savings"])

    if result.total is None:
        all_amounts = []
        for m in re.finditer(r"(?<!\d)([0-9][0-9,]*\.[0-9]{2})(?!\d)", text):
            v = _parse_amount(m.group(1))
            if v is not None:
                all_amounts.append(v)
        if all_amounts:
            result.total = max(all_amounts)
    if result.total is not None:
        score += 0.35

    # currency
    currency_map = {"₹": "INR", "rs": "INR", "inr": "INR", "$": "USD", "€": "EUR", "£": "GBP"}
    for sym, code in currency_map.items():
        if sym in lower[:300] or sym in text[:300]:
            result.currency = code
            score += 0.1
            break
    if not result.currency:
        m = re.search(r"\b(USD|EUR|GBP|INR|MYR|SGD|AUD|CAD|JPY)\b", text.upper())
        if m:
            result.currency = m.group(1)
            score += 0.1
    if not result.currency:
        result.currency = "INR"  # product default

    # items heuristic: lines with a name and trailing price, excluding totals
    skip_words = ["total", "subtotal", "tax", "vat", "gst", "discount", "change", "cash", "card", "balance", "due", "thank"]
    for line in lines:
        ll = line.lower()
        if any(w in ll for w in skip_words):
            continue
        m = re.match(r"^(.+?)\s+([0-9][0-9,]*\.[0-9]{2})\s*$", line)
        if m:
            name = m.group(1).strip(" .:-")
            price = _parse_amount(m.group(2))
            if name and len(name) >= 2 and price is not None and 0 < price < (result.total or 10**9):
                # avoid qty-only lines
                if not re.fullmatch(r"[0-9xX\s@.]+", name):
                    result.items.append(ReceiptItem(name=name[:80], price=price))
    if result.items:
        score += 0.1

    # category heuristic
    cat_keywords = {
        "food": ["restaurant", "cafe", "coffee", "food", "meal", "lunch", "dinner", "breakfast", "pizza", "burger", "bakery", "bar"],
        "groceries": ["grocery", "supermarket", "market", "mart", "walmart", "costco", "aldi", "bigbasket"],
        "transport": ["uber", "lyft", "taxi", "grab", "fuel", "gas", "petrol", "parking", "train", "transit", "ola"],
        "accommodation": ["hotel", "inn", "airbnb", "resort", "lodging", "hostel"],
        "entertainment": ["cinema", "movie", "theatre", "concert", "ticket", "museum"],
        "shopping": ["store", "shop", "retail", "amazon", "mall", "flipkart"],
        "utilities": ["electric", "water", "internet", "phone bill", "utility"],
    }
    for cat, kws in cat_keywords.items():
        if any(kw in lower for kw in kws):
            result.category = cat
            score += 0.05
            break
    if not result.category:
        result.category = "general"

    # arithmetic validation
    if result.total is not None and result.subtotal is not None:
        tax = result.tax or 0.0
        disc = result.discount or 0.0
        expected = round(result.subtotal + tax - disc, 2)
        if abs(expected - result.total) > 0.05:
            result.warnings.append(f"Amount mismatch: subtotal+tax-discount={expected:.2f} but total={result.total:.2f}. Please review.")
        else:
            score += 0.1
    elif result.total is None:
        result.warnings.append("Total not detected confidently. Please enter it manually.")

    if not result.date:
        result.warnings.append("Date not detected. Please confirm.")
    if not result.merchant:
        result.warnings.append("Merchant not detected.")

    result.confidence = min(round(score, 2), 0.95)
    result.requires_review = True  # always require confirmation per spec
    return result
