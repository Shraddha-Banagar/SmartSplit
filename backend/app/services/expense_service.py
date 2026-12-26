from decimal import Decimal, ROUND_DOWN
from typing import List
from fastapi import HTTPException


def to_minor(amount: float) -> int:
    # amount in major units (e.g. rupees/dollars) -> minor units (paise/cents)
    return int(Decimal(str(amount)).quantize(Decimal("0.01")) * 100)


def from_minor(minor: int) -> float:
    return round(minor / 100.0, 2)


def compute_splits(split_type: str, total: float, splits: List[dict]) -> List[dict]:
    """
    Deterministic split computation using integer minor units (paise/cents).
    Returns list of {user_id, amount_owed_minor, share_value}.
    Remainder is distributed deterministically so sums always equal total exactly.
    """
    if not splits:
        raise HTTPException(status_code=400, detail="At least one participant is required")
    user_ids = [s["user_id"] for s in splits]
    if len(user_ids) != len(set(user_ids)):
        raise HTTPException(status_code=400, detail="Duplicate users in splits")

    total_minor = to_minor(total)
    if total_minor <= 0:
        raise HTTPException(status_code=400, detail="Amount must be positive")

    n = len(splits)
    amounts: List[int] = []

    if split_type == "equal":
        base = total_minor // n
        rem = total_minor - base * n
        amounts = [base + (1 if i < rem else 0) for i in range(n)]
        values = [None] * n

    elif split_type == "unequal":
        values_in = []
        for s in splits:
            if s.get("value") is None:
                raise HTTPException(status_code=400, detail="Each split needs a value for unequal split")
            values_in.append(to_minor(s["value"]))
        if any(v < 0 for v in values_in):
            raise HTTPException(status_code=400, detail="Split amounts cannot be negative")
        if sum(values_in) != total_minor:
            raise HTTPException(status_code=400, detail=f"Split amounts must sum to {from_minor(total_minor):.2f}")
        amounts = values_in
        values = [from_minor(v) for v in values_in]

    elif split_type == "percent":
        values_in = []
        for s in splits:
            if s.get("value") is None:
                raise HTTPException(status_code=400, detail="Each split needs a percent value")
            values_in.append(Decimal(str(s["value"])))
        if any(v < 0 for v in values_in):
            raise HTTPException(status_code=400, detail="Percentages cannot be negative")
        if abs(float(sum(values_in)) - 100.0) > 0.01:
            raise HTTPException(status_code=400, detail="Percentages must sum to 100")
        # compute in minor units with deterministic remainder by largest fractional part
        raw = [(Decimal(total_minor) * v / Decimal("100")) for v in values_in]
        amounts = [int(v.to_integral_value(rounding=ROUND_DOWN)) for v in raw]
        rem = total_minor - sum(amounts)
        fracs = sorted(range(n), key=lambda i: (raw[i] - amounts[i], -i), reverse=True)
        for k in range(rem):
            amounts[fracs[k % n]] += 1
        values = [float(v) for v in values_in]

    elif split_type == "shares":
        values_in = []
        for s in splits:
            if s.get("value") is None:
                raise HTTPException(status_code=400, detail="Each split needs a share value")
            values_in.append(Decimal(str(s["value"])))
        if any(v <= 0 for v in values_in):
            raise HTTPException(status_code=400, detail="Shares must be positive")
        total_shares = sum(values_in)
        raw = [(Decimal(total_minor) * v / total_shares) for v in values_in]
        amounts = [int(v.to_integral_value(rounding=ROUND_DOWN)) for v in raw]
        rem = total_minor - sum(amounts)
        fracs = sorted(range(n), key=lambda i: (raw[i] - amounts[i], -i), reverse=True)
        for k in range(rem):
            amounts[fracs[k % n]] += 1
        values = [float(v) for v in values_in]
    else:
        raise HTTPException(status_code=400, detail="Invalid split type")

    if sum(amounts) != total_minor:
        amounts[-1] += total_minor - sum(amounts)

    return [
        {"user_id": splits[i]["user_id"], "amount_owed_minor": amounts[i], "share_value": values[i]}
        for i in range(n)
    ]
