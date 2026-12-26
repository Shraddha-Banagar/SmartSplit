def preprocess_for_ocr(image_bytes: bytes) -> list:
    """
    Returns a list of preprocessed images (numpy arrays) to try OCR on.
    Deterministic, no LLM. Gracefully degrades to original if processing fails.
    """
    try:
        import cv2
        import numpy as np
    except Exception:
        return []
    try:
        arr = np.frombuffer(image_bytes, dtype=np.uint8)
        img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
        if img is None:
            return []

        results = []
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        results.append(gray)

        h, w = gray.shape[:2]
        if max(h, w) < 1200:
            scale = 1200 / max(h, w)
            up = cv2.resize(gray, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
            results.append(up)
        else:
            up = gray

        denoised = cv2.fastNlMeansDenoising(up, h=15)
        thresh = cv2.adaptiveThreshold(denoised, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
                                       cv2.THRESH_BINARY, 35, 11)
        results.append(thresh)

        try:
            edges = cv2.Canny(denoised, 50, 150)
            coords = np.column_stack(np.where(edges > 0))
            if len(coords) > 100:
                angle = cv2.minAreaRect(coords)[-1]
                if angle < -45:
                    angle = -(90 + angle)
                else:
                    angle = -angle
                if 0.5 < abs(angle) < 15:
                    (hh, ww) = denoised.shape[:2]
                    M = cv2.getRotationMatrix2D((ww // 2, hh // 2), angle, 1.0)
                    rotated = cv2.warpAffine(denoised, M, (ww, hh), flags=cv2.INTER_CUBIC,
                                             borderMode=cv2.BORDER_REPLICATE)
                    results.append(rotated)
        except Exception:
            pass

        clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
        enhanced = clahe.apply(up)
        results.append(enhanced)
        return results
    except Exception:
        return []
