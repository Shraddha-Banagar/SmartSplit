from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import User, Group, GroupMember, Receipt
from app.schemas import ReceiptOut, ReceiptExtracted
from app.auth import get_current_user
from app.services.storage_service import storage_service
from app.ai.scan import scan_receipt
import os
import hashlib

router = APIRouter(prefix="/api/receipts", tags=["receipts"])


def _require_membership(db: Session, group_id: int, user_id: int):
    is_member = db.query(GroupMember).filter(GroupMember.group_id == group_id, GroupMember.user_id == user_id).first()
    if not is_member:
        raise HTTPException(status_code=403, detail="Not a member of this group")
    group = db.get(Group, group_id)
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")
    return group


@router.post("/scan", response_model=ReceiptOut)
async def scan_receipt_endpoint(
    group_id: int = Form(...),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current: User = Depends(get_current_user),
):
    """
    Scans a receipt and returns extracted fields for REVIEW ONLY.
    This endpoint NEVER creates an expense. The client must confirm and POST /api/expenses.
    """
    _require_membership(db, group_id, current.id)

    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Empty file")
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File too large (max 10MB)")

    allowed = {"image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "application/pdf", "application/octet-stream"}
    ctype = (file.content_type or "image/jpeg").lower()
    if ctype not in allowed and not ctype.startswith("image/"):
        raise HTTPException(status_code=400, detail="Unsupported file type. Upload an image or PDF.")

    # duplicate detection by content hash (warn only)
    image_hash = hashlib.sha256(content).hexdigest()
    dup = db.query(Receipt).filter(Receipt.group_id == group_id, Receipt.image_hash == image_hash).order_by(Receipt.created_at.desc()).first()
    duplicate_warning = None
    if dup:
        duplicate_warning = "A similar receipt was already uploaded to this group. Please confirm this is not a duplicate."

    try:
        key = storage_service.upload(content, file.filename or "receipt.jpg", ctype)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Storage upload failed: {str(e)[:200]}")

    try:
        extracted = await scan_receipt(content)
        status = "extracted" if (extracted.total is not None or extracted.merchant) else "failed"
    except Exception:
        from app.ai.extraction_service import ReceiptExtract
        extracted = ReceiptExtract(confidence=0.0, raw_text_preview="", requires_review=True)
        status = "failed"

    if duplicate_warning:
        extracted.warnings = list(dict.fromkeys((extracted.warnings or []) + [duplicate_warning]))

    receipt = Receipt(
        group_id=group_id,
        uploaded_by=current.id,
        storage_key=key,
        original_filename=file.filename or "receipt.jpg",
        mime_type=ctype,
        image_hash=image_hash,
        ocr_text=extracted.raw_text_preview or "",
        extracted_json=extracted.model_dump(mode="json"),
        extraction_status=status,
    )
    db.add(receipt)
    db.commit()
    db.refresh(receipt)

    signed_url = None
    try:
        signed_url = storage_service.get_signed_url(key)
    except Exception:
        signed_url = None

    return ReceiptOut(
        id=receipt.id,
        group_id=receipt.group_id,
        original_filename=receipt.original_filename,
        extraction_status=receipt.extraction_status,
        extracted=ReceiptExtracted(**extracted.model_dump(mode="json")),
        signed_url=signed_url,
        duplicate_warning=duplicate_warning,
        created_at=receipt.created_at,
    )


@router.get("/{receipt_id}", response_model=ReceiptOut)
def get_receipt(receipt_id: int, db: Session = Depends(get_db), current: User = Depends(get_current_user)):
    receipt = db.get(Receipt, receipt_id)
    if not receipt:
        raise HTTPException(status_code=404, detail="Receipt not found")
    _require_membership(db, receipt.group_id, current.id)
    signed_url = None
    try:
        signed_url = storage_service.get_signed_url(receipt.storage_key)
    except Exception:
        pass
    extracted = None
    if receipt.extracted_json:
        extracted = ReceiptExtracted(**receipt.extracted_json)
    return ReceiptOut(
        id=receipt.id, group_id=receipt.group_id, original_filename=receipt.original_filename,
        extraction_status=receipt.extraction_status, extracted=extracted,
        signed_url=signed_url, duplicate_warning=None, created_at=receipt.created_at,
    )


@router.get("/file/{filename}")
def serve_local_receipt(filename: str, db: Session = Depends(get_db), current: User = Depends(get_current_user)):
    key = f"receipts/{filename}"
    receipt = db.query(Receipt).filter(Receipt.storage_key == key).first()
    if not receipt:
        raise HTTPException(status_code=404, detail="Not found")
    _require_membership(db, receipt.group_id, current.id)
    path = storage_service.get_local_path(key)
    if not os.path.exists(path):
        raise HTTPException(status_code=404, detail="File missing")
    return FileResponse(path)
