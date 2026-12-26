from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import Group, GroupMember, User, Settlement, Notification, ActivityLog
from app.schemas import SettlementCreate, SettlementOut, BalancesOut
from app.auth import get_current_user
from app.services.balance_service import compute_balances, simplify_debts
from app.services.settlement_service import validate_settlement_parties
from app.services.expense_service import to_minor, from_minor

router = APIRouter(prefix="/api", tags=["settlements"])


def _require_membership(db: Session, group_id: int, user_id: int) -> Group:
    group = db.query(Group).filter(Group.id == group_id).first()
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")
    is_member = db.query(GroupMember).filter(GroupMember.group_id == group_id, GroupMember.user_id == user_id).first()
    if not is_member:
        raise HTTPException(status_code=403, detail="Not a member of this group")
    return group


def _settlement_out(db: Session, s: Settlement) -> dict:
    fu = db.get(User, s.from_user_id)
    tu = db.get(User, s.to_user_id)
    return {
        "id": s.id, "group_id": s.group_id,
        "from_user_id": s.from_user_id, "from_user_name": fu.name if fu else "Unknown",
        "to_user_id": s.to_user_id, "to_user_name": tu.name if tu else "Unknown",
        "amount": from_minor(int(s.amount_minor)), "currency": s.currency,
        "status": s.status, "settled_at": s.settled_at, "note": s.note or "", "created_at": s.created_at,
    }


@router.get("/groups/{group_id}/balances", response_model=BalancesOut)
def get_balances(group_id: int, db: Session = Depends(get_db), current: User = Depends(get_current_user)):
    group = _require_membership(db, group_id, current.id)
    balances = compute_balances(db, group_id)
    suggested = simplify_debts(balances)
    # strip internal net_minor
    balances_out = [{k: v for k, v in b.items() if k != "net_minor"} for b in balances]
    suggested_out = [{k: v for k, v in t.items() if k != "amount_minor"} for t in suggested]
    return {"group_id": group_id, "currency": group.currency, "balances": balances_out, "suggested_transfers": suggested_out}


@router.get("/groups/{group_id}/settlements", response_model=list[SettlementOut])
def list_settlements(group_id: int, db: Session = Depends(get_db), current: User = Depends(get_current_user)):
    _require_membership(db, group_id, current.id)
    rows = db.query(Settlement).filter(Settlement.group_id == group_id).order_by(Settlement.settled_at.desc(), Settlement.created_at.desc()).all()
    return [_settlement_out(db, s) for s in rows]


def _create_settlement_impl(group_id: int, payload: SettlementCreate, db: Session, current: User) -> dict:
    group = _require_membership(db, group_id, current.id)
    from_user_id = payload.from_user_id or payload.payer_id
    to_user_id = payload.to_user_id or payload.receiver_id
    if not from_user_id or not to_user_id:
        raise HTTPException(status_code=400, detail="payer_id/from_user_id and receiver_id/to_user_id are required")
    validate_settlement_parties(db, group_id, from_user_id, to_user_id)
    s = Settlement(
        group_id=group_id,
        from_user_id=from_user_id,
        to_user_id=to_user_id,
        amount_minor=to_minor(payload.amount),
        currency=group.currency,
        status=payload.status or "confirmed",
        settled_at=payload.settled_at,
        note=payload.note or "",
        created_by=current.id,
    )
    db.add(s)
    payer = db.get(User, from_user_id)
    if to_user_id != current.id:
        db.add(Notification(user_id=to_user_id, group_id=group_id, type="settlement",
                            message=f"{payer.name if payer else 'Someone'} recorded a payment of {group.currency} {payload.amount:.2f} to you in {group.name}"))
    db.add(ActivityLog(group_id=group_id, user_id=current.id, action="settlement_recorded", entity_id=None,
                       details=f"Settlement {group.currency} {payload.amount:.2f} recorded"))
    db.commit()
    db.refresh(s)
    return _settlement_out(db, s)


@router.post("/groups/{group_id}/settlements", response_model=SettlementOut)
def create_settlement(group_id: int, payload: SettlementCreate, db: Session = Depends(get_db), current: User = Depends(get_current_user)):
    return _create_settlement_impl(group_id, payload, db, current)


@router.post("/settlements", response_model=SettlementOut)
def create_settlement_root(payload: SettlementCreate, db: Session = Depends(get_db), current: User = Depends(get_current_user)):
    if not payload.group_id:
        raise HTTPException(status_code=400, detail="group_id is required")
    return _create_settlement_impl(payload.group_id, payload, db, current)


@router.delete("/settlements/{settlement_id}")
def delete_settlement(settlement_id: int, db: Session = Depends(get_db), current: User = Depends(get_current_user)):
    s = db.get(Settlement, settlement_id)
    if not s:
        raise HTTPException(status_code=404, detail="Settlement not found")
    _require_membership(db, s.group_id, current.id)
    db.delete(s)
    db.commit()
    return {"ok": True}
