from datetime import datetime
from sqlalchemy import String, DateTime, ForeignKey, func, Text, JSON
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base


class Receipt(Base):
    __tablename__ = "receipts"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    group_id: Mapped[int] = mapped_column(ForeignKey("groups.id", ondelete="CASCADE"), index=True)
    expense_id: Mapped[int | None] = mapped_column(ForeignKey("expenses.id"), nullable=True, index=True)
    uploaded_by: Mapped[int] = mapped_column(ForeignKey("users.id"))
    storage_key: Mapped[str] = mapped_column(String(500))
    original_filename: Mapped[str] = mapped_column(String(255))
    mime_type: Mapped[str] = mapped_column(String(100), default="image/jpeg")
    image_hash: Mapped[str] = mapped_column(String(64), default="", index=True)
    ocr_text: Mapped[str] = mapped_column(Text, default="")
    extracted_json: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    extraction_status: Mapped[str] = mapped_column(String(30), default="pending")  # pending|extracted|failed|manual
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    # Paired with Expense.receipt via the canonical Expense.receipt_id FK (API uses this link).
    expense = relationship("Expense", back_populates="receipt", foreign_keys="Expense.receipt_id", uselist=False)
    uploader = relationship("User", foreign_keys=[uploaded_by])
