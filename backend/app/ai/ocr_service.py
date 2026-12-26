from typing import Tuple, List
from app.config import settings

_paddle_instance = None


def _ocr_paddle(images: List) -> str:
    from paddleocr import PaddleOCR
    global _paddle_instance
    if _paddle_instance is None:
        _paddle_instance = PaddleOCR(use_angle_cls=True, lang="en", show_log=False)
    ocr = _paddle_instance
    best_text = ""
    for img in images:
        try:
            result = ocr.ocr(img, cls=True)
            lines = []
            if result:
                for page in result:
                    if not page:
                        continue
                    for line in page:
                        txt = line[1][0]
                        conf = line[1][1]
                        if conf > 0.3 and txt.strip():
                            lines.append(txt.strip())
            text = "\n".join(lines)
            if len(text) > len(best_text):
                best_text = text
        except Exception:
            continue
    return best_text


def _ocr_tesseract(images: List) -> str:
    import pytesseract
    best_text = ""
    for img in images:
        try:
            text = pytesseract.image_to_string(img).strip()
            if len(text) > len(best_text):
                best_text = text
        except Exception:
            continue
    return best_text


def run_ocr(images: List) -> Tuple[str, str]:
    """
    Returns (text, engine_used). Tries configured engine then falls back.
    Never raises - returns empty string on failure so manual entry still works.
    """
    engine = (settings.OCR_ENGINE or "paddle").lower()
    engines = [engine] + [e for e in ["paddle", "tesseract"] if e != engine]
    for eng in engines:
        try:
            if eng == "paddle":
                text = _ocr_paddle(images)
            else:
                text = _ocr_tesseract(images)
            if text and len(text.strip()) >= 5:
                return text.strip(), eng
        except Exception:
            continue
    return "", "none"
