from datetime import datetime, date
from sqlalchemy import String, DateTime, ForeignKey, func, Integer, Date, Text, Boolean
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base


class Expense(Base):
    __tablename__ = "expenses"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    group_id: Mapped[int] = mapped_column(ForeignKey("groups.id", ondelete="CASCADE"), index=True)
    payer_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    description: Mapped[str] = mapped_column(String(255))  # title
    category: Mapped[str] = mapped_column(String(50), default="general")
    # Money stored as integer minor units (paise/cents) for deterministic math
    amount_total_minor: Mapped[int] = mapped_column(Integer)
    currency: Mapped[str] = mapped_column(String(3), default="INR")
    expense_date: Mapped[date] = mapped_column(Date, default=date.today)
    split_type: Mapped[str] = mapped_column(String(20), default="equal")  # equal|unequal|percent|shares
    notes: Mapped[str] = mapped_column(Text, default="")
    receipt_id: Mapped[int | None] = mapped_column(ForeignKey("receipts.id"), nullable=True)
    created_by: Mapped[int] = mapped_column(ForeignKey("users.id"))
    updated_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    version: Mapped[int] = mapped_column(Integer, default=1)
    is_deleted: Mapped[bool] = mapped_column(Boolean, default=False, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    group = relationship("Group", back_populates="expenses")
    payer = relationship("User", foreign_keys=[payer_id])
    creator = relationship("User", foreign_keys=[created_by])
    updater = relationship("User", foreign_keys=[updated_by])
    splits = relationship("ExpenseSplit", back_populates="expense", cascade="all, delete-orphan")
    items = relationship("ExpenseItem", back_populates="expense", cascade="all, delete-orphan")
    # Canonical link uses expenses.receipt_id (the field written by the API).
    receipt = relationship("Receipt", back_populates="expense", foreign_keys=[receipt_id], uselist=False)


class ExpenseSplit(Base):
    __tablename__ = "expense_splits"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    expense_id: Mapped[int] = mapped_column(ForeignKey("expenses.id", ondelete="CASCADE"), index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    # amount_owed_minor is deterministic share in minor units
    amount_owed_minor: Mapped[int] = mapped_column(Integer)
    share_value: Mapped[float | None] = mapped_column(nullable=True)  # raw input (%, shares, exact) for audit

    expense = relationship("Expense", back_populates="splits")
    user = relationship("User")


class ExpenseItem(Base):
    __tablename__ = "expense_items"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    expense_id: Mapped[int] = mapped_column(ForeignKey("expenses.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(255))
    amount_minor: Mapped[int] = mapped_column(Integer)

    expense = relationship("Expense", back_populates="items")
