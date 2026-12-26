from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload
from typing import Optional
from datetime import date
from app.database import get_db
from app.models import Group, GroupMember, User, Expense, ExpenseSplit, ExpenseItem, Notification, ActivityLog
from app.schemas import ExpenseCreate, ExpenseUpdate, ExpenseOut, SplitOut, ExpenseItemOut
from app.auth import get_current_user
from app.services.expense_service import compute_splits, to_minor, from_minor

router = APIRouter(prefix="/api", tags=["expenses"])


def _require_membership(db: Session, group_id: int, user_id: int) -> Group:
    group = db.query(Group).filter(Group.id == group_id).first()
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")
    is_member = db.query(GroupMember).filter(GroupMember.group_id == group_id, GroupMember.user_id == user_id).first()
    if not is_member:
        raise HTTPException(status_code=403, detail="Not a member of this group")
    return group


def _expense_to_out(db: Session, expense: Expense) -> dict:
    payer = db.get(User, expense.payer_id)
    splits_out = []
    for s in expense.splits:
        u = db.get(User, s.user_id)
        splits_out.append(SplitOut(
            user_id=s.user_id, name=u.name if u else "Unknown",
            amount_owed=from_minor(int(s.amount_owed_minor)),
            share_value=float(s.share_value) if s.share_value is not None else None
        ))
    items_out = [ExpenseItemOut(id=i.id, name=i.name, amount=from_minor(int(i.amount_minor))) for i in expense.items]
    return {
        "id": expense.id, "group_id": expense.group_id, "payer_id": expense.payer_id,
        "payer_name": payer.name if payer else "Unknown",
        "description": expense.description, "category": expense.category,
        "amount_total": from_minor(int(expense.amount_total_minor)), "currency": expense.currency,
        "expense_date": expense.expense_date, "split_type": expense.split_type,
        "notes": expense.notes or "", "receipt_id": expense.receipt_id,
        "created_by": expense.created_by, "updated_by": expense.updated_by,
        "version": expense.version, "is_deleted": expense.is_deleted,
        "created_at": expense.created_at, "updated_at": expense.updated_at,
        "splits": splits_out, "items": items_out,
    }


@router.get("/groups/{group_id}/expenses", response_model=list[ExpenseOut])
def list_expenses(
    group_id: int,
    date_from: Optional[date] = Query(None),
    date_to: Optional[date] = Query(None),
    category: Optional[str] = Query(None),
    member: Optional[int] = Query(None),
    db: Session = Depends(get_db),
    current: User = Depends(get_current_user),
):
    _require_membership(db, group_id, current.id)
    q = (
        db.query(Expense)
        .options(joinedload(Expense.splits), joinedload(Expense.items))
        .filter(Expense.group_id == group_id, Expense.is_deleted == False)  # noqa: E712
    )
    if date_from:
        q = q.filter(Expense.expense_date >= date_from)
    if date_to:
        q = q.filter(Expense.expense_date <= date_to)
    if category:
        q = q.filter(Expense.category == category)
    if member:
        q = q.filter((Expense.payer_id == member) | (Expense.splits.any(ExpenseSplit.user_id == member)))
    expenses = q.order_by(Expense.expense_date.desc(), Expense.created_at.desc()).all()
    return [_expense_to_out(db, e) for e in expenses]


def _create_expense_impl(group_id: int, payload: ExpenseCreate, db: Session, current: User) -> dict:
    group = _require_membership(db, group_id, current.id)
    if group.is_archived:
        raise HTTPException(status_code=400, detail="Group is archived")
    member_ids = {m.user_id for m in db.query(GroupMember).filter(GroupMember.group_id == group_id).all()}
    if payload.payer_id not in member_ids:
        raise HTTPException(status_code=400, detail="Payer must be a group member")
    for s in payload.splits:
        if s.user_id not in member_ids:
            raise HTTPException(status_code=400, detail=f"Split user {s.user_id} is not a group member")

    computed = compute_splits(payload.split_type, payload.amount_total, [s.model_dump() for s in payload.splits])
    total_minor = to_minor(payload.amount_total)

    expense = Expense(
        group_id=group_id,
        payer_id=payload.payer_id,
        description=payload.description.strip(),
        category=(payload.category or "general").strip() or "general",
        amount_total_minor=total_minor,
        currency=(payload.currency or group.currency).upper(),
        expense_date=payload.expense_date,
        split_type=payload.split_type,
        notes=payload.notes or "",
        receipt_id=payload.receipt_id,
        created_by=current.id,
        updated_by=current.id,
        version=1,
    )
    db.add(expense)
    db.flush()
    for row in computed:
        db.add(ExpenseSplit(expense_id=expense.id, user_id=row["user_id"],
                            amount_owed_minor=row["amount_owed_minor"], share_value=row["share_value"]))
    for item in (payload.items or []):
        db.add(ExpenseItem(expense_id=expense.id, name=item.name.strip(), amount_minor=to_minor(item.amount)))

    db.add(ActivityLog(group_id=group_id, user_id=current.id, action="expense_added", entity_id=expense.id,
                       details=f"Added '{expense.description}' ({expense.currency} {from_minor(total_minor):.2f})"))
    for uid in member_ids:
        if uid != current.id:
            db.add(Notification(user_id=uid, group_id=group_id, type="expense_added",
                                message=f"{current.name} added '{expense.description}' ({expense.currency} {from_minor(total_minor):.2f}) in {group.name}"))
    db.commit()
    db.refresh(expense)
    expense = db.query(Expense).options(joinedload(Expense.splits), joinedload(Expense.items)).filter(Expense.id == expense.id).first()
    return _expense_to_out(db, expense)


@router.post("/groups/{group_id}/expenses", response_model=ExpenseOut)
def create_expense_in_group(group_id: int, payload: ExpenseCreate, db: Session = Depends(get_db), current: User = Depends(get_current_user)):
    return _create_expense_impl(group_id, payload, db, current)


@router.post("/expenses", response_model=ExpenseOut)
def create_expense(payload: ExpenseCreate, db: Session = Depends(get_db), current: User = Depends(get_current_user)):
    if not payload.group_id:
        raise HTTPException(status_code=400, detail="group_id is required")
    return _create_expense_impl(payload.group_id, payload, db, current)


def _update_expense_impl(expense: Expense, payload: ExpenseUpdate, db: Session, current: User) -> dict:
    _require_membership(db, expense.group_id, current.id)
    if expense.is_deleted:
        raise HTTPException(status_code=400, detail="Expense is deleted")
    data = payload.model_dump(exclude_unset=True)
    expected_version = data.pop("version", None)
    if expected_version is not None and expected_version != expense.version:
        raise HTTPException(status_code=409, detail="Expense was modified by someone else. Please refresh and try again.")

    splits_in = data.pop("splits", None)
    items_in = data.pop("items", None)
    split_type = data.get("split_type", expense.split_type)
    amount_total = data.get("amount_total", from_minor(int(expense.amount_total_minor)))

    if splits_in is not None:
        member_ids = {m.user_id for m in db.query(GroupMember).filter(GroupMember.group_id == expense.group_id).all()}
        for s in splits_in:
            if s["user_id"] not in member_ids:
                raise HTTPException(status_code=400, detail="Split user not in group")
        computed = compute_splits(split_type, amount_total, splits_in)
        db.query(ExpenseSplit).filter(ExpenseSplit.expense_id == expense.id).delete()
        for row in computed:
            db.add(ExpenseSplit(expense_id=expense.id, user_id=row["user_id"],
                                amount_owed_minor=row["amount_owed_minor"], share_value=row["share_value"]))
    elif "amount_total" in data or "split_type" in data:
        existing = [{"user_id": s.user_id, "value": float(s.share_value) if s.share_value is not None else None}
                    for s in expense.splits]
        computed = compute_splits(split_type, amount_total, existing)
        db.query(ExpenseSplit).filter(ExpenseSplit.expense_id == expense.id).delete()
        for row in computed:
            db.add(ExpenseSplit(expense_id=expense.id, user_id=row["user_id"],
                                amount_owed_minor=row["amount_owed_minor"], share_value=row["share_value"]))

    if items_in is not None:
        db.query(ExpenseItem).filter(ExpenseItem.expense_id == expense.id).delete()
        for item in items_in:
            db.add(ExpenseItem(expense_id=expense.id, name=item["name"].strip(), amount_minor=to_minor(item["amount"])))

    for k, v in data.items():
        if k == "amount_total":
            setattr(expense, "amount_total_minor", to_minor(v))
        else:
            setattr(expense, k, v)
    expense.version = (expense.version or 1) + 1
    expense.updated_by = current.id

    db.add(ActivityLog(group_id=expense.group_id, user_id=current.id, action="expense_edited", entity_id=expense.id,
                       details=f"Edited '{expense.description}'"))
    member_ids = {m.user_id for m in db.query(GroupMember).filter(GroupMember.group_id == expense.group_id).all()}
    for uid in member_ids:
        if uid != current.id:
            db.add(Notification(user_id=uid, group_id=expense.group_id, type="expense_edited",
                                message=f"{current.name} updated '{expense.description}'"))
    db.commit()
    expense = db.query(Expense).options(joinedload(Expense.splits), joinedload(Expense.items)).filter(Expense.id == expense.id).first()
    return _expense_to_out(db, expense)


@router.patch("/expenses/{expense_id}", response_model=ExpenseOut)
def update_expense(expense_id: int, payload: ExpenseUpdate, db: Session = Depends(get_db), current: User = Depends(get_current_user)):
    expense = db.query(Expense).options(joinedload(Expense.splits), joinedload(Expense.items)).filter(Expense.id == expense_id).first()
    if not expense:
        raise HTTPException(status_code=404, detail="Expense not found")
    return _update_expense_impl(expense, payload, db, current)


@router.put("/expenses/{expense_id}", response_model=ExpenseOut)
def put_expense(expense_id: int, payload: ExpenseUpdate, db: Session = Depends(get_db), current: User = Depends(get_current_user)):
    expense = db.query(Expense).options(joinedload(Expense.splits), joinedload(Expense.items)).filter(Expense.id == expense_id).first()
    if not expense:
        raise HTTPException(status_code=404, detail="Expense not found")
    return _update_expense_impl(expense, payload, db, current)


@router.delete("/expenses/{expense_id}")
def delete_expense(expense_id: int, db: Session = Depends(get_db), current: User = Depends(get_current_user)):
    expense = db.query(Expense).filter(Expense.id == expense_id).first()
    if not expense:
        raise HTTPException(status_code=404, detail="Expense not found")
    _require_membership(db, expense.group_id, current.id)
    expense.is_deleted = True
    expense.updated_by = current.id
    expense.version = (expense.version or 1) + 1
    db.add(ActivityLog(group_id=expense.group_id, user_id=current.id, action="expense_deleted", entity_id=expense.id,
                       details=f"Deleted '{expense.description}'"))
    db.commit()
    return {"ok": True}
