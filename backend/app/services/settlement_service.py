# settlement_service.py - settlements are simple records; balance impact is computed in balance_service.
# This module holds helpers for validation/creation convenience.

from fastapi import HTTPException
from sqlalchemy.orm import Session
from app.models import GroupMember


def validate_settlement_parties(db: Session, group_id: int, from_user_id: int, to_user_id: int):
    if from_user_id == to_user_id:
        raise HTTPException(status_code=400, detail="Payer and receiver must be different")
    member_ids = {m.user_id for m in db.query(GroupMember).filter(GroupMember.group_id == group_id).all()}
    if from_user_id not in member_ids or to_user_id not in member_ids:
        raise HTTPException(status_code=400, detail="Both users must be group members")
