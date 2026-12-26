import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app.services.balance_service import simplify_debts


def test_simplify_debts_basic():
    balances = [
        {"user_id": 1, "name": "A", "net": -30.0, "net_minor": -3000},
        {"user_id": 2, "name": "B", "net": 20.0, "net_minor": 2000},
        {"user_id": 3, "name": "C", "net": 10.0, "net_minor": 1000},
    ]
    transfers = simplify_debts(balances)
    total = sum(t["amount"] for t in transfers)
    assert abs(total - 30.0) < 0.01
    from_a = [t for t in transfers if t["from_user_id"] == 1]
    assert abs(sum(t["amount"] for t in from_a) - 30.0) < 0.01


def test_simplify_debts_settled():
    balances = [
        {"user_id": 1, "name": "A", "net": 0.0, "net_minor": 0},
        {"user_id": 2, "name": "B", "net": 0.0, "net_minor": 0},
    ]
    assert simplify_debts(balances) == []


def test_simplify_debts_chain():
    balances = [
        {"user_id": 1, "name": "A", "net": -10.0, "net_minor": -1000},
        {"user_id": 2, "name": "B", "net": -10.0, "net_minor": -1000},
        {"user_id": 3, "name": "C", "net": 20.0, "net_minor": 2000},
    ]
    transfers = simplify_debts(balances)
    assert len(transfers) == 2
    assert sum(t["amount"] for t in transfers) == 20.0
    assert all(t["to_user_id"] == 3 for t in transfers)


def test_spec_example_4_members():
    # 4 members share 4000 equally; A pays 2000, B pays 1000, C pays 0, D pays 1000
    # net = paid - share: A=2000-1000=+1000, B=1000-1000=0, C=0-1000=-1000, D=1000-1000=0
    balances = [
        {"user_id": 1, "name": "A", "net": 1000.0, "net_minor": 100000},
        {"user_id": 2, "name": "B", "net": 0.0, "net_minor": 0},
        {"user_id": 3, "name": "C", "net": -1000.0, "net_minor": -100000},
        {"user_id": 4, "name": "D", "net": 0.0, "net_minor": 0},
    ]
    transfers = simplify_debts(balances)
    assert len(transfers) == 1
    assert transfers[0]["from_user_id"] == 3
    assert transfers[0]["to_user_id"] == 1
    assert transfers[0]["amount"] == 1000.0
