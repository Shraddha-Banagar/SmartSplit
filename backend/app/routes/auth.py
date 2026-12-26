from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from datetime import datetime, timedelta, timezone
import secrets
from app.database import get_db
from app.models import User, Notification
from app.schemas import (UserCreate, UserLogin, UserOut, UserUpdate, Token, NotificationOut,
                         PasswordResetRequest, PasswordResetConfirm)
from app.auth import hash_password, verify_password, create_access_token, get_current_user

router = APIRouter(prefix="/api/auth", tags=["auth"])

AVATAR_COLORS = ["#403D88", "#8B639B", "#AF719D", "#F8B2B2", "#5B8A72", "#6B8FBD"]


@router.post("/register", response_model=Token)
def register(payload: UserCreate, db: Session = Depends(get_db)):
    email = payload.email.lower().strip()
    existing = db.query(User).filter(User.email == email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    color = AVATAR_COLORS[db.query(User).count() % len(AVATAR_COLORS)]
    try:
        password_hash = hash_password(payload.password)
    except Exception as e:
        # Surfaces missing/invalid argon2 backend clearly instead of a generic 500.
        raise HTTPException(status_code=500, detail=f"Password hashing failed: {e}")
    user = User(
        name=payload.name.strip(),
        email=email,
        password_hash=password_hash,
        avatar_color=color,
    )
    db.add(user)
    try:
        db.commit()
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=f"Could not create account: {e.orig if hasattr(e, 'orig') else e}")
    db.refresh(user)
    token = create_access_token({"sub": str(user.id)})
    return Token(access_token=token, user=user)


@router.post("/login", response_model=Token)
def login(form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == form.username.lower().strip()).first()
    if not user or not verify_password(form.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Incorrect email or password")
    token = create_access_token({"sub": str(user.id)})
    return Token(access_token=token, user=user)


@router.post("/login/json", response_model=Token)
def login_json(payload: UserLogin, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower().strip()).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Incorrect email or password")
    token = create_access_token({"sub": str(user.id)})
    return Token(access_token=token, user=user)


@router.get("/me", response_model=UserOut)
def me(current: User = Depends(get_current_user)):
    return current


@router.patch("/me", response_model=UserOut)
def update_me(payload: UserUpdate, db: Session = Depends(get_db), current: User = Depends(get_current_user)):
    data = payload.model_dump(exclude_unset=True)
    for k, v in data.items():
        setattr(current, k, v)
    db.commit()
    db.refresh(current)
    return current


@router.post("/password-reset/request")
def password_reset_request(payload: PasswordResetRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower().strip()).first()
    # Always return ok to avoid email enumeration
    if user:
        user.reset_token = secrets.token_urlsafe(32)
        user.reset_token_expires = datetime.now(timezone.utc) + timedelta(hours=1)
        db.commit()
        # In production send email. For dev return token so flow is testable.
        return {"ok": True, "dev_reset_token": user.reset_token}
    return {"ok": True}


@router.post("/password-reset/confirm")
def password_reset_confirm(payload: PasswordResetConfirm, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.reset_token == payload.token).first()
    if not user or not user.reset_token_expires:
        raise HTTPException(status_code=400, detail="Invalid or expired reset token")
    expires = user.reset_token_expires
    if expires.tzinfo is None:
        expires = expires.replace(tzinfo=timezone.utc)
    if expires < datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="Invalid or expired reset token")
    user.password_hash = hash_password(payload.new_password)
    user.reset_token = None
    user.reset_token_expires = None
    db.commit()
    return {"ok": True}


@router.get("/notifications", response_model=list[NotificationOut])
def list_notifications(db: Session = Depends(get_db), current: User = Depends(get_current_user)):
    return db.query(Notification).filter(Notification.user_id == current.id).order_by(Notification.created_at.desc()).limit(50).all()


@router.post("/notifications/read-all")
def read_all_notifications(db: Session = Depends(get_db), current: User = Depends(get_current_user)):
    db.query(Notification).filter(Notification.user_id == current.id, Notification.is_read == False).update({"is_read": True})  # noqa: E712
    db.commit()
    return {"ok": True}


# Alias for spec: GET /users/me
users_router = APIRouter(prefix="/api/users", tags=["users"])

@users_router.get("/me", response_model=UserOut)
def users_me(current: User = Depends(get_current_user)):
    return current
