import os, sys
import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app.services.expense_service import compute_splits


def test_equal_split_rounding():
    # 10.00 split 3 ways => 3.34, 3.33, 3.33 (deterministic, sums to 10.00)
    res = compute_splits("equal", 10.00, [{"user_id": 1}, {"user_id": 2}, {"user_id": 3}])
    amounts = [r["amount_owed_minor"] for r in res]
    assert sum(amounts) == 1000
    assert amounts == [334, 333, 333]


def test_equal_split_spec_example():
    # 4 members share 4000 equally => 1000 each
    res = compute_splits("equal", 4000.00, [{"user_id": i} for i in [1, 2, 3, 4]])
    assert [r["amount_owed_minor"] for r in res] == [100000, 100000, 100000, 100000]
    assert sum(r["amount_owed_minor"] for r in res) == 400000


def test_unequal_split_exact():
    res = compute_splits("unequal", 50.0, [
        {"user_id": 1, "value": 20.0},
        {"user_id": 2, "value": 30.0},
    ])
    assert [r["amount_owed_minor"] for r in res] == [2000, 3000]


def test_unequal_split_mismatch_raises():
    from fastapi import HTTPException
    with pytest.raises(HTTPException):
        compute_splits("unequal", 50.0, [{"user_id": 1, "value": 20.0}, {"user_id": 2, "value": 20.0}])


def test_percent_split_rounding():
    res = compute_splits("percent", 99.99, [
        {"user_id": 1, "value": 33.33},
        {"user_id": 2, "value": 33.33},
        {"user_id": 3, "value": 33.34},
    ])
    amounts = [r["amount_owed_minor"] for r in res]
    assert sum(amounts) == 9999


def test_percent_must_sum_100():
    from fastapi import HTTPException
    with pytest.raises(HTTPException):
        compute_splits("percent", 100.0, [{"user_id": 1, "value": 50.0}, {"user_id": 2, "value": 40.0}])


def test_shares_split():
    res = compute_splits("shares", 100.0, [
        {"user_id": 1, "value": 2},
        {"user_id": 2, "value": 1},
        {"user_id": 3, "value": 1},
    ])
    amounts = [r["amount_owed_minor"] for r in res]
    assert amounts[0] == 5000
    assert sum(amounts) == 10000


def test_single_participant():
    res = compute_splits("equal", 42.50, [{"user_id": 7}])
    assert res[0]["amount_owed_minor"] == 4250


def test_paise_rounding_deterministic():
    # 1.00 split 3 ways in paise: 34,33,33
    res = compute_splits("equal", 1.00, [{"user_id": 1}, {"user_id": 2}, {"user_id": 3}])
    assert [r["amount_owed_minor"] for r in res] == [34, 33, 33]
    assert sum(r["amount_owed_minor"] for r in res) == 100
