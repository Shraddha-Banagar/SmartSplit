from typing import List, Dict
from sqlalchemy.orm import Session
from app.models import Expense, ExpenseSplit, Settlement, GroupMember, User


def _minor(v) -> int:
    return int(round(float(v)))


def compute_balances(db: Session, group_id: int) -> List[dict]:
    """
    Deterministic net balance per member using integer minor units.
    net > 0 => member should receive money.
    net < 0 => member owes money.
    Includes current members AND any users present in historical expenses/settlements
    so removing a member preserves history/balances.
    """
    members = db.query(GroupMember).filter(GroupMember.group_id == group_id).all()
    member_ids = [m.user_id for m in members]

    expenses = db.query(Expense).filter(Expense.group_id == group_id, Expense.is_deleted == False).all()  # noqa: E712
    exp_ids = [e.id for e in expenses]
    splits_by_exp: Dict[int, List[ExpenseSplit]] = {}
    if exp_ids:
        for s in db.query(ExpenseSplit).filter(ExpenseSplit.expense_id.in_(exp_ids)).all():
            splits_by_exp.setdefault(s.expense_id, []).append(s)
    settlements = db.query(Settlement).filter(Settlement.group_id == group_id, Settlement.status == "confirmed").all()

    # include historical participants
    all_ids = set(member_ids)
    for e in expenses:
        all_ids.add(e.payer_id)
        for s in splits_by_exp.get(e.id, []):
            all_ids.add(s.user_id)
    for st in settlements:
        all_ids.add(st.from_user_id)
        all_ids.add(st.to_user_id)

    if not all_ids:
        return []

    users = {u.id: u for u in db.query(User).filter(User.id.in_(list(all_ids))).all()}
    nets: Dict[int, int] = {uid: 0 for uid in all_ids}

    for e in expenses:
        payer = e.payer_id
        if payer in nets:
            nets[payer] += _minor(e.amount_total_minor)
        for s in splits_by_exp.get(e.id, []):
            if s.user_id in nets:
                nets[s.user_id] -= _minor(s.amount_owed_minor)

    for st in settlements:
        amt = _minor(st.amount_minor)
        if st.from_user_id in nets:
            nets[st.from_user_id] += amt
        if st.to_user_id in nets:
            nets[st.to_user_id] -= amt

    result = []
    for uid in all_ids:
        u = users.get(uid)
        result.append({
            "user_id": uid,
            "name": u.name if u else "Unknown",
            "avatar_color": u.avatar_color if u else "#403D88",
            "net": round(nets[uid] / 100.0, 2),
            "net_minor": nets[uid],
            "is_member": uid in set(member_ids),
        })
    # members first then former, then name
    result.sort(key=lambda x: (0 if x["is_member"] else 1, x["name"].lower()))
    return result


def simplify_debts(balances: List[dict]) -> List[dict]:
    """
    Deterministic greedy debt simplification (min-cash-flow heuristic).
    Matches largest debtor with largest creditor. Uses integer minor units.
    """
    creditors = []
    debtors = []
    for b in balances:
        amt = int(b.get("net_minor", round(float(b["net"]) * 100)))
        if amt > 0:
            creditors.append([b["user_id"], b["name"], amt])
        elif amt < 0:
            debtors.append([b["user_id"], b["name"], -amt])

    creditors.sort(key=lambda x: (-x[2], x[1].lower(), x[0]))
    debtors.sort(key=lambda x: (-x[2], x[1].lower(), x[0]))

    transfers = []
    i = j = 0
    while i < len(debtors) and j < len(creditors):
        d = debtors[i]
        c = creditors[j]
        pay = min(d[2], c[2])
        if pay > 0:
            transfers.append({
                "from_user_id": d[0],
                "from_user_name": d[1],
                "to_user_id": c[0],
                "to_user_name": c[1],
                "amount": round(pay / 100.0, 2),
                "amount_minor": pay,
            })
        d[2] -= pay
        c[2] -= pay
        if d[2] == 0:
            i += 1
        if c[2] == 0:
            j += 1
    return transfers
