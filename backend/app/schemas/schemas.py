from datetime import datetime, date
from typing import Optional, List, Literal, Any
from pydantic import BaseModel, EmailStr, Field


class UserCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=100)
    avatar_url: Optional[str] = None


class PasswordResetRequest(BaseModel):
    email: EmailStr


class PasswordResetConfirm(BaseModel):
    token: str
    new_password: str = Field(min_length=6, max_length=128)


class UserOut(BaseModel):
    id: int
    name: str
    email: EmailStr
    avatar_color: str
    avatar_url: str = ""
    created_at: datetime
    model_config = {"from_attributes": True}


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class GroupCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    description: str = ""
    currency: str = Field(default="INR", min_length=3, max_length=3)


class GroupUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=120)
    description: Optional[str] = None
    currency: Optional[str] = Field(default=None, min_length=3, max_length=3)
    is_archived: Optional[bool] = None


class MemberAdd(BaseModel):
    email: EmailStr
    role: Literal["admin", "member"] = "member"


class JoinGroup(BaseModel):
    invite_code: str


class MemberOut(BaseModel):
    id: int
    user_id: int
    name: str
    email: str
    role: str
    avatar_color: str
    model_config = {"from_attributes": True}


class GroupOut(BaseModel):
    id: int
    name: str
    description: str
    currency: str
    created_by: int
    invite_code: str
    is_archived: bool
    created_at: datetime
    members: List[MemberOut] = []
    my_balance: float = 0.0
    model_config = {"from_attributes": True}


class SplitInput(BaseModel):
    user_id: int
    # For equal this is ignored. For unequal = exact amount. For percent = percent. For shares = share count.
    value: Optional[float] = None


class ExpenseItemInput(BaseModel):
    name: str
    amount: float = Field(gt=0)


class ExpenseItemOut(BaseModel):
    id: int
    name: str
    amount: float
    model_config = {"from_attributes": True}


class ExpenseCreate(BaseModel):
    group_id: Optional[int] = None  # also accepted in body for POST /expenses
    description: str = Field(min_length=1, max_length=255)
    category: str = "general"
    amount_total: float = Field(gt=0)
    currency: Optional[str] = None
    expense_date: date = Field(default_factory=date.today)
    payer_id: int
    split_type: Literal["equal", "unequal", "percent", "shares"] = "equal"
    splits: List[SplitInput]
    notes: str = ""
    receipt_id: Optional[int] = None
    items: List[ExpenseItemInput] = []


class ExpenseUpdate(BaseModel):
    description: Optional[str] = None
    category: Optional[str] = None
    amount_total: Optional[float] = Field(default=None, gt=0)
    expense_date: Optional[date] = None
    payer_id: Optional[int] = None
    split_type: Optional[Literal["equal", "unequal", "percent", "shares"]] = None
    splits: Optional[List[SplitInput]] = None
    notes: Optional[str] = None
    version: Optional[int] = None  # optimistic concurrency
    items: Optional[List[ExpenseItemInput]] = None


class SplitOut(BaseModel):
    user_id: int
    name: str
    amount_owed: float
    share_value: Optional[float] = None
    model_config = {"from_attributes": True}


class ExpenseOut(BaseModel):
    id: int
    group_id: int
    payer_id: int
    payer_name: str
    description: str
    category: str
    amount_total: float
    currency: str
    expense_date: date
    split_type: str
    notes: str
    receipt_id: Optional[int]
    created_by: int
    updated_by: Optional[int] = None
    version: int
    is_deleted: bool = False
    created_at: datetime
    updated_at: datetime
    splits: List[SplitOut] = []
    items: List[ExpenseItemOut] = []
    model_config = {"from_attributes": True}


class SettlementCreate(BaseModel):
    group_id: Optional[int] = None
    from_user_id: Optional[int] = None  # payer_id alias
    payer_id: Optional[int] = None
    to_user_id: Optional[int] = None    # receiver_id alias
    receiver_id: Optional[int] = None
    amount: float = Field(gt=0)
    settled_at: date = Field(default_factory=date.today)
    note: str = ""
    status: str = "confirmed"


class SettlementOut(BaseModel):
    id: int
    group_id: int
    from_user_id: int
    from_user_name: str
    to_user_id: int
    to_user_name: str
    amount: float
    currency: str
    status: str
    settled_at: date
    note: str
    created_at: datetime
    model_config = {"from_attributes": True}


class BalanceEntry(BaseModel):
    user_id: int
    name: str
    avatar_color: str
    net: float  # positive = should receive, negative = owes


class SuggestedTransfer(BaseModel):
    from_user_id: int
    from_user_name: str
    to_user_id: int
    to_user_name: str
    amount: float


class BalancesOut(BaseModel):
    group_id: int
    currency: str
    balances: List[BalanceEntry]
    suggested_transfers: List[SuggestedTransfer]


class ReceiptItemExtracted(BaseModel):
    name: str
    price: float


class ReceiptExtracted(BaseModel):
    merchant: Optional[str] = None
    date: Optional[date] = None
    currency: Optional[str] = None
    subtotal: Optional[float] = None
    tax: Optional[float] = None
    discount: Optional[float] = None
    total: Optional[float] = None
    items: List[ReceiptItemExtracted] = []
    category: Optional[str] = None
    confidence: float = 0.0
    requires_review: bool = True
    raw_text_preview: str = ""
    warnings: List[str] = []


class ReceiptOut(BaseModel):
    id: int
    group_id: int
    original_filename: str
    extraction_status: str
    extracted: Optional[ReceiptExtracted] = None
    signed_url: Optional[str] = None
    duplicate_warning: Optional[str] = None
    created_at: datetime
    model_config = {"from_attributes": True}


class NotificationOut(BaseModel):
    id: int
    group_id: Optional[int]
    type: str
    message: str
    is_read: bool
    created_at: datetime
    model_config = {"from_attributes": True}


class ReportSummary(BaseModel):
    group_id: int
    currency: str
    total_spent: float
    expense_count: int
    by_category: List[dict]
    by_member: List[dict]
    by_month: List[dict]


class ActivityOut(BaseModel):
    id: int
    group_id: int
    user_id: int
    user_name: str = ""
    action: str
    entity_id: Optional[int] = None
    details: str = ""
    timestamp: datetime
    model_config = {"from_attributes": True}
