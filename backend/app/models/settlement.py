from datetime import datetime, date
from sqlalchemy import String, DateTime, ForeignKey, func, Integer, Date
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base


class Settlement(Base):
    __tablename__ = "settlements"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    group_id: Mapped[int] = mapped_column(ForeignKey("groups.id", ondelete="CASCADE"), index=True)
    from_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))  # payer
    to_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))    # receiver
    amount_minor: Mapped[int] = mapped_column(Integer)
    currency: Mapped[str] = mapped_column(String(3), default="INR")
    status: Mapped[str] = mapped_column(String(20), default="confirmed")  # pending|confirmed
    settled_at: Mapped[date] = mapped_column(Date, default=date.today)
    note: Mapped[str] = mapped_column(String(255), default="")
    created_by: Mapped[int] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    group = relationship("Group", back_populates="settlements")
    from_user = relationship("User", foreign_keys=[from_user_id])
    to_user = relationship("User", foreign_keys=[to_user_id])
    creator = relationship("User", foreign_keys=[created_by])
