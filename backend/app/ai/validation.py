import json
import httpx
from typing import Optional
from app.config import settings
from app.ai.extraction_service import ReceiptExtract, ReceiptItem


async def extract_with_gemini(text: str) -> Optional[ReceiptExtract]:
    """
    Optional Gemini fallback. Returns validated ReceiptExtract or None.
    NEVER used for financial calculations - only for field extraction assistance.
    """
    if not settings.GEMINI_API_KEY or not text.strip():
        return None

    prompt = f"""Extract receipt fields from the OCR text below. Return ONLY valid JSON with these keys:
{{"merchant": string|null, "date": "YYYY-MM-DD"|null, "currency": "INR"|null, "subtotal": number|null, "tax": number|null, "discount": number|null, "total": number|null, "items": [{{"name": string, "price": number}}], "category": string|null}}
Rules:
- total/subtotal/tax/discount must be numbers (no currency symbol). Use null if unsure.
- date must be ISO YYYY-MM-DD or null.
- currency must be 3-letter ISO code or null.
- category one of: food, groceries, transport, accommodation, entertainment, shopping, utilities, general.
- items: list of purchased items with name and price; empty list if unsure.
- No explanation, JSON only.

OCR TEXT:
{text[:4000]}"""

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{settings.GEMINI_MODEL}:generateContent?key={settings.GEMINI_API_KEY}"
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.1, "maxOutputTokens": 600}
    }
    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.post(url, json=payload)
            resp.raise_for_status()
            data = resp.json()
        text_out = data["candidates"][0]["content"]["parts"][0]["text"].strip()
        if text_out.startswith("```"):
            text_out = text_out.split("\n", 1)[1].rsplit("```", 1)[0]
        parsed = json.loads(text_out.strip())
        items = []
        for it in (parsed.get("items") or []):
            try:
                if it.get("name") and it.get("price") is not None:
                    items.append(ReceiptItem(name=str(it["name"])[:80], price=round(float(it["price"]), 2)))
            except Exception:
                continue
        return ReceiptExtract(
            merchant=parsed.get("merchant"),
            date=parsed.get("date"),
            currency=parsed.get("currency"),
            subtotal=parsed.get("subtotal"),
            tax=parsed.get("tax"),
            discount=parsed.get("discount"),
            total=parsed.get("total"),
            items=items,
            category=parsed.get("category") or "general",
            confidence=0.75,
            requires_review=True,
            raw_text_preview=text[:800],
        )
    except Exception:
        return None
