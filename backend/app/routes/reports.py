import csv
import io
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session, joinedload
from app.database import get_db
from app.models import Group, GroupMember, User, Expense, ExpenseSplit
from app.schemas import ReportSummary
from app.auth import get_current_user
from app.services.expense_service import from_minor

router = APIRouter(prefix="/api", tags=["reports"])


def _require_membership(db: Session, group_id: int, user_id: int) -> Group:
    group = db.query(Group).filter(Group.id == group_id).first()
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")
    is_member = db.query(GroupMember).filter(GroupMember.group_id == group_id, GroupMember.user_id == user_id).first()
    if not is_member:
        raise HTTPException(status_code=403, detail="Not a member of this group")
    return group


def _build_summary(db: Session, group: Group) -> dict:
    expenses = db.query(Expense).options(joinedload(Expense.splits)).filter(Expense.group_id == group.id, Expense.is_deleted == False).all()  # noqa: E712
    total = round(sum(from_minor(int(e.amount_total_minor)) for e in expenses), 2)
    by_category = {}
    by_member = {}
    by_month = {}
    for e in expenses:
        amt = from_minor(int(e.amount_total_minor))
        cat = e.category or "general"
        by_category[cat] = round(by_category.get(cat, 0) + amt, 2)
        payer = db.get(User, e.payer_id)
        pname = payer.name if payer else "Unknown"
        by_member[pname] = round(by_member.get(pname, 0) + amt, 2)
        month = e.expense_date.strftime("%Y-%m")
        by_month[month] = round(by_month.get(month, 0) + amt, 2)
    return {
        "group_id": group.id,
        "currency": group.currency,
        "total_spent": total,
        "expense_count": len(expenses),
        "by_category": [{"name": k, "amount": v} for k, v in sorted(by_category.items(), key=lambda x: -x[1])],
        "by_member": [{"name": k, "amount": v} for k, v in sorted(by_member.items(), key=lambda x: -x[1])],
        "by_month": [{"month": k, "amount": v} for k, v in sorted(by_month.items())],
    }


@router.get("/groups/{group_id}/reports/summary", response_model=ReportSummary)
def report_summary(group_id: int, db: Session = Depends(get_db), current: User = Depends(get_current_user)):
    group = _require_membership(db, group_id, current.id)
    return _build_summary(db, group)


# Spec alias: GET /reports/{group_id}
@router.get("/reports/{group_id}")
def report_alias(
    group_id: int,
    format: str = Query("json", pattern="^(json|csv|pdf)$"),
    db: Session = Depends(get_db),
    current: User = Depends(get_current_user),
):
    group = _require_membership(db, group_id, current.id)
    if format == "json":
        return _build_summary(db, group)
    return export_report(group_id, format=format, db=db, current=current)


@router.get("/groups/{group_id}/reports/export")
def export_report(
    group_id: int,
    format: str = Query("csv", pattern="^(csv|pdf)$"),
    db: Session = Depends(get_db),
    current: User = Depends(get_current_user),
):
    group = _require_membership(db, group_id, current.id)
    expenses = (
        db.query(Expense).options(joinedload(Expense.splits))
        .filter(Expense.group_id == group_id, Expense.is_deleted == False)  # noqa: E712
        .order_by(Expense.expense_date.desc())
        .all()
    )

    rows = []
    for e in expenses:
        payer = db.get(User, e.payer_id)
        split_parts = []
        for s in e.splits:
            u = db.get(User, s.user_id)
            split_parts.append(f"{u.name if u else s.user_id}: {from_minor(int(s.amount_owed_minor)):.2f}")
        rows.append({
            "Date": e.expense_date.isoformat(),
            "Description": e.description,
            "Category": e.category,
            "Payer": payer.name if payer else "",
            "Amount": f"{from_minor(int(e.amount_total_minor)):.2f}",
            "Currency": e.currency,
            "Split Type": e.split_type,
            "Splits": " | ".join(split_parts),
            "Notes": e.notes or "",
        })

    if format == "csv":
        buf = io.StringIO()
        fieldnames = ["Date", "Description", "Category", "Payer", "Amount", "Currency", "Split Type", "Splits", "Notes"]
        writer = csv.DictWriter(buf, fieldnames=fieldnames)
        writer.writeheader()
        for r in rows:
            writer.writerow(r)
        buf.seek(0)
        filename = f"smartsplit_{group.name.replace(' ', '_')}_expenses.csv"
        return StreamingResponse(iter([buf.getvalue()]), media_type="text/csv",
                                 headers={"Content-Disposition": f'attachment; filename="{filename}"'})

    from reportlab.lib.pagesizes import A4, landscape
    from reportlab.lib import colors
    from reportlab.lib.styles import getSampleStyleSheet
    from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer

    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=landscape(A4), margin=24)
    styles = getSampleStyleSheet()
    elements = []
    elements.append(Paragraph(f"SmartSplit - {group.name} Expense Report", styles["Title"]))
    elements.append(Paragraph(f"Currency: {group.currency} | Generated: {datetime.now().strftime('%Y-%m-%d %H:%M')}", styles["Normal"]))
    elements.append(Spacer(1, 12))
    data = [["Date", "Description", "Category", "Payer", "Amount", "Split"]]
    for r in rows:
        data.append([r["Date"], r["Description"][:28], r["Category"], r["Payer"][:18], f"{r['Currency']} {r['Amount']}", r["Split Type"]])
    if len(data) == 1:
        data.append(["-", "No expenses", "-", "-", "-", "-"])
    table = Table(data, repeatRows=1)
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#403D88")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 8),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F7F5FA")]),
        ("GRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#D8D5E2")),
        ("PADDING", (0, 0), (-1, -1), 4),
    ]))
    elements.append(table)
    total = sum(from_minor(int(e.amount_total_minor)) for e in expenses)
    elements.append(Spacer(1, 12))
    elements.append(Paragraph(f"<b>Total: {group.currency} {total:.2f}</b>", styles["Normal"]))
    doc.build(elements)
    buf.seek(0)
    filename = f"smartsplit_{group.name.replace(' ', '_')}_expenses.pdf"
    return StreamingResponse(buf, media_type="application/pdf",
                             headers={"Content-Disposition": f'attachment; filename="{filename}"'})
