from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload
import secrets
from app.database import get_db
from app.models import Group, GroupMember, User, Notification, ActivityLog
from app.schemas import GroupCreate, GroupUpdate, GroupOut, MemberAdd, MemberOut, JoinGroup
from app.auth import get_current_user
from app.services.balance_service import compute_balances

router = APIRouter(prefix="/api/groups", tags=["groups"])


def _get_group_or_404(db: Session, group_id: int) -> Group:
    group = db.query(Group).options(joinedload(Group.members).joinedload(GroupMember.user)).filter(Group.id == group_id).first()
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")
    return group


def _require_membership(db: Session, group_id: int, user_id: int) -> Group:
    group = _get_group_or_404(db, group_id)
    if not any(m.user_id == user_id for m in group.members):
        raise HTTPException(status_code=403, detail="Not a member of this group")
    return group


def _require_admin(group: Group, user_id: int):
    member = next((m for m in group.members if m.user_id == user_id), None)
    if not member or member.role not in ("admin", "owner"):
        raise HTTPException(status_code=403, detail="Admin permission required")


def _group_to_out(db: Session, group: Group, current_user_id: int) -> dict:
    members = []
    for m in group.members:
        u = m.user
        role = "admin" if m.role == "owner" else m.role
        members.append(MemberOut(id=m.id, user_id=u.id, name=u.name, email=u.email, role=role, avatar_color=u.avatar_color))
    balances = compute_balances(db, group.id)
    my = next((b["net"] for b in balances if b["user_id"] == current_user_id), 0.0)
    return {
        "id": group.id, "name": group.name, "description": group.description,
        "currency": group.currency, "created_by": group.created_by, "invite_code": group.invite_code,
        "is_archived": group.is_archived, "created_at": group.created_at, "members": members, "my_balance": my,
    }


@router.get("", response_model=list[GroupOut])
def list_groups(db: Session = Depends(get_db), current: User = Depends(get_current_user)):
    groups = (
        db.query(Group)
        .join(GroupMember, GroupMember.group_id == Group.id)
        .filter(GroupMember.user_id == current.id)
        .options(joinedload(Group.members).joinedload(GroupMember.user))
        .order_by(Group.created_at.desc())
        .all()
    )
    return [_group_to_out(db, g, current.id) for g in groups]


@router.post("", response_model=GroupOut)
def create_group(payload: GroupCreate, db: Session = Depends(get_db), current: User = Depends(get_current_user)):
    invite = secrets.token_urlsafe(6)[:10].upper()
    group = Group(name=payload.name.strip(), description=payload.description.strip(),
                  currency=payload.currency.upper(), created_by=current.id, invite_code=invite)
    db.add(group)
    db.flush()
    db.add(GroupMember(group_id=group.id, user_id=current.id, role="admin"))
    db.add(ActivityLog(group_id=group.id, user_id=current.id, action="group_created", entity_id=group.id, details=f"Created group '{group.name}'"))
    db.commit()
    db.refresh(group)
    group = _get_group_or_404(db, group.id)
    return _group_to_out(db, group, current.id)


@router.get("/{group_id}", response_model=GroupOut)
def get_group(group_id: int, db: Session = Depends(get_db), current: User = Depends(get_current_user)):
    group = _require_membership(db, group_id, current.id)
    return _group_to_out(db, group, current.id)


@router.patch("/{group_id}", response_model=GroupOut)
def update_group(group_id: int, payload: GroupUpdate, db: Session = Depends(get_db), current: User = Depends(get_current_user)):
    group = _require_membership(db, group_id, current.id)
    _require_admin(group, current.id)
    data = payload.model_dump(exclude_unset=True)
    if "currency" in data and data["currency"]:
        data["currency"] = data["currency"].upper()
    for k, v in data.items():
        setattr(group, k, v)
    db.add(ActivityLog(group_id=group.id, user_id=current.id, action="group_updated", entity_id=group.id, details="Group settings updated"))
    db.commit()
    group = _get_group_or_404(db, group_id)
    return _group_to_out(db, group, current.id)


@router.delete("/{group_id}")
def delete_group(group_id: int, db: Session = Depends(get_db), current: User = Depends(get_current_user)):
    group = _require_membership(db, group_id, current.id)
    _require_admin(group, current.id)
    db.delete(group)
    db.commit()
    return {"ok": True}


@router.post("/join", response_model=GroupOut)
def join_group(payload: JoinGroup, db: Session = Depends(get_db), current: User = Depends(get_current_user)):
    group = db.query(Group).options(joinedload(Group.members).joinedload(GroupMember.user)).filter(Group.invite_code == payload.invite_code.strip().upper()).first()
    if not group:
        raise HTTPException(status_code=404, detail="Invalid invite code")
    if any(m.user_id == current.id for m in group.members):
        return _group_to_out(db, group, current.id)
    db.add(GroupMember(group_id=group.id, user_id=current.id, role="member"))
    db.add(ActivityLog(group_id=group.id, user_id=current.id, action="member_joined", entity_id=current.id, details=f"{current.name} joined via invite code"))
    # notify admins
    for m in group.members:
        if m.role in ("admin", "owner"):
            db.add(Notification(user_id=m.user_id, group_id=group.id, type="member_added", message=f"{current.name} joined '{group.name}'"))
    db.commit()
    group = _get_group_or_404(db, group.id)
    return _group_to_out(db, group, current.id)


@router.post("/{group_id}/members", response_model=GroupOut)
def add_member(group_id: int, payload: MemberAdd, db: Session = Depends(get_db), current: User = Depends(get_current_user)):
    group = _require_membership(db, group_id, current.id)
    _require_admin(group, current.id)
    user = db.query(User).filter(User.email == payload.email.lower().strip()).first()
    if not user:
        raise HTTPException(status_code=404, detail="No user found with that email. They must register first.")
    if any(m.user_id == user.id for m in group.members):
        raise HTTPException(status_code=400, detail="User is already a member")
    db.add(GroupMember(group_id=group.id, user_id=user.id, role=payload.role))
    db.add(Notification(user_id=user.id, group_id=group.id, type="member_added",
                        message=f"{current.name} added you to '{group.name}'"))
    db.add(ActivityLog(group_id=group.id, user_id=current.id, action="member_added", entity_id=user.id, details=f"Added {user.name}"))
    db.commit()
    group = _get_group_or_404(db, group_id)
    return _group_to_out(db, group, current.id)


@router.delete("/{group_id}/members/{user_id}")
def remove_member(group_id: int, user_id: int, db: Session = Depends(get_db), current: User = Depends(get_current_user)):
    group = _require_membership(db, group_id, current.id)
    _require_admin(group, current.id)
    if user_id == current.id:
        raise HTTPException(status_code=400, detail="Admin cannot remove themselves")
    member = next((m for m in group.members if m.user_id == user_id), None)
    if not member:
        raise HTTPException(status_code=404, detail="Member not found")
    # preserve history/balances: we allow removal but do not delete past expenses/splits
    db.delete(member)
    db.add(ActivityLog(group_id=group.id, user_id=current.id, action="member_removed", entity_id=user_id, details="Member removed (history preserved)"))
    db.commit()
    return {"ok": True}


@router.get("/{group_id}/activity")
def group_activity(group_id: int, db: Session = Depends(get_db), current: User = Depends(get_current_user)):
    _require_membership(db, group_id, current.id)
    rows = db.query(ActivityLog).filter(ActivityLog.group_id == group_id).order_by(ActivityLog.timestamp.desc()).limit(100).all()
    out = []
    for r in rows:
        u = db.get(User, r.user_id)
        out.append({"id": r.id, "group_id": r.group_id, "user_id": r.user_id, "user_name": u.name if u else "Unknown",
                    "action": r.action, "entity_id": r.entity_id, "details": r.details, "timestamp": r.timestamp})
    return out
