from app.ai.preprocessing import preprocess_for_ocr
from app.ai.ocr_service import run_ocr
from app.ai.extraction_service import extract_fields_deterministic, ReceiptExtract
from app.ai.validation import extract_with_gemini


async def scan_receipt(image_bytes: bytes) -> ReceiptExtract:
    """
    Full pipeline: preprocess -> OCR -> deterministic extract -> optional Gemini fallback/merge.
    Always returns a ReceiptExtract (possibly empty) so manual entry remains available.
    """
    try:
        images = preprocess_for_ocr(image_bytes)
    except Exception:
        images = []
    if not images:
        try:
            import numpy as np, cv2
            arr = np.frombuffer(image_bytes, dtype=np.uint8)
            img = cv2.imdecode(arr, cv2.IMREAD_GRAYSCALE)
            images = [img] if img is not None else []
        except Exception:
            images = []

    text = ""
    if images:
        try:
            text, _engine = run_ocr(images)
        except Exception:
            text = ""

    deterministic = extract_fields_deterministic(text) if text else ReceiptExtract(raw_text_preview="", confidence=0.0, requires_review=True)

    # Gemini fallback: only if key configured AND deterministic is weak
    if deterministic.confidence < 0.5:
        gemini = await extract_with_gemini(text)
        if gemini:
            merged = ReceiptExtract(
                merchant=deterministic.merchant or gemini.merchant,
                date=deterministic.date or gemini.date,
                currency=deterministic.currency or gemini.currency,
                subtotal=deterministic.subtotal if deterministic.subtotal is not None else gemini.subtotal,
                tax=deterministic.tax if deterministic.tax is not None else gemini.tax,
                discount=deterministic.discount if deterministic.discount is not None else gemini.discount,
                total=deterministic.total if deterministic.total is not None else gemini.total,
                items=deterministic.items if deterministic.items else gemini.items,
                category=deterministic.category if deterministic.category != "general" else (gemini.category or "general"),
                confidence=max(deterministic.confidence, gemini.confidence),
                requires_review=True,
                raw_text_preview=(text or "")[:800],
                warnings=list(dict.fromkeys((deterministic.warnings or []) + (gemini.warnings or []))),
            )
            return merged

    return deterministic
