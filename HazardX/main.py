import io
import os
import uuid
import secrets
import hashlib
import logging
import re
from typing import Optional, List
from datetime import datetime, timedelta
from dotenv import load_dotenv

load_dotenv(override=True)
logger = logging.getLogger("hazardx.api")

EMAIL_REGEX = re.compile(r"^[\w\.\+\-]+@[a-zA-Z0-9\-]+(\.[a-zA-Z0-9\-]+)+$")

from fastapi import FastAPI, File, UploadFile, Form, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from PIL import Image
from ultralytics import YOLO
import cv2
import numpy as np

from database import (
    SessionLocal, 
    Hazard, 
    HazardObservation,
    User, 
    Submission, 
    PasswordReset, 
    EmailVerificationToken, 
    LoginAttempt
)
from duplicate_detection import (
    calculate_haversine_meters,
    extract_pothole_crop,
    normalize_image_for_comparison,
    compute_dhash,
    dhash_similarity,
    compute_color_histogram,
    histogram_similarity,
    compute_orb_descriptors,
    orb_similarity,
    compare_pothole_visuals,
    evaluate_duplicate_outcome,
    search_duplicate_candidates,
    DUPLICATE_RADIUS_METERS,
    LIKELY_SIMILARITY_THRESHOLD,
    POSSIBLE_SIMILARITY_THRESHOLD,
    CROPS_DIR
)
from auth import (
    hash_password,
    verify_password,
    needs_rehash,
    validate_password_strength,
    create_access_token,
    get_current_user_optional,
    get_current_user_required,
    get_current_verified_user,
    compute_user_statistics
)
from email_service import (
    send_password_reset_otp,
    send_password_changed_confirmation,
    send_account_verification_email,
    send_welcome_verified_email,
    is_email_configured,
    get_email_from,
    EmailServiceNotConfiguredError,
    EmailDeliveryError
)

app = FastAPI(title="HazardX AI Road Intelligence API", version="1.0.8")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Load YOLO model and configure upload storage
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
UPLOAD_DIR = os.path.join(BASE_DIR, "uploaded_images")
os.makedirs(UPLOAD_DIR, exist_ok=True)
app.mount("/uploaded_images", StaticFiles(directory=UPLOAD_DIR), name="uploaded_images")

MODEL_PATH = os.path.join(BASE_DIR, "runs", "detect", "train-4", "weights", "best.pt")
if not os.path.exists(MODEL_PATH):
    MODEL_PATH = os.path.join(BASE_DIR, "runs", "detect", "train-3", "weights", "best.pt")
if not os.path.exists(MODEL_PATH):
    MODEL_PATH = os.path.join(BASE_DIR, "yolov8s.pt")
if not os.path.exists(MODEL_PATH):
    MODEL_PATH = os.path.join(BASE_DIR, "yolov8n.pt")
if not os.path.exists(MODEL_PATH):
    MODEL_PATH = "yolov8n.pt"

model = None

def get_yolo_model():
    global model
    if model is None:
        try:
            model = YOLO(MODEL_PATH)
            logger.info(f"Loaded YOLO weights from: {MODEL_PATH}")
            print(f"Loaded YOLO weights from: {MODEL_PATH}")
        except Exception as e:
            logger.error(f"Could not initialize YOLO model: {e}")
            print(f"Warning: Could not initialize YOLO model directly: {e}")
            model = None
    return model

# Initial load attempt
get_yolo_model()

CONFIDENCE_THRESHOLD = 0.50
HIGH_DENSITY_THRESHOLD = 3

# ----------------- Pydantic Request Models -----------------
class RegisterRequest(BaseModel):
    email: str
    password: str
    display_name: str

class LoginRequest(BaseModel):
    email: str
    password: str

class UpdateProfileRequest(BaseModel):
    display_name: Optional[str] = None
    bio: Optional[str] = None

class StatusUpdateRequest(BaseModel):
    status: str
    severity: Optional[str] = None

class ForgotPasswordRequest(BaseModel):
    email: str

class VerifyOtpRequest(BaseModel):
    email: str
    otp: str

class ResetPasswordRequest(BaseModel):
    email: str
    reset_token: str
    new_password: str

class VerifyEmailRequest(BaseModel):
    token: str

class ResendVerificationRequest(BaseModel):
    email: Optional[str] = None

class LinkObservationRequest(BaseModel):
    hazard_id: int
    submission_id: Optional[int] = None
    latitude: float
    longitude: float
    confidence: float
    severity: Optional[str] = "MODERATE"
    image_path: Optional[str] = None
    crop_path: Optional[str] = None
    match_type: Optional[str] = "confirmed_duplicate" # confirmed_duplicate, auto_duplicate, manual_link
    similarity_score: Optional[float] = None
    distance_meters: Optional[float] = None
    notes: Optional[str] = None

class CreateCanonicalHazardRequest(BaseModel):
    submission_id: Optional[int] = None
    hazard_type: str = "pothole"
    confidence: float
    latitude: float
    longitude: float
    severity: Optional[str] = "MODERATE"
    road_name: Optional[str] = None
    image_path: Optional[str] = None
    crop_path: Optional[str] = None
    perceptual_hash: Optional[str] = None

def serialize_user(user: User, db=None) -> dict:
    stats = compute_user_statistics(db, user.id) if db else None
    return {
        "id": user.id,
        "email": user.email,
        "display_name": user.display_name,
        "bio": user.bio,
        "role": user.role,
        "is_verified": bool(user.email_verified_at),
        "email_verified_at": user.email_verified_at.isoformat() if user.email_verified_at else None,
        "created_at": user.created_at.isoformat() if user.created_at else None,
        "last_login_at": user.last_login_at.isoformat() if user.last_login_at else None,
        "stats": stats
    }

# ----------------- Health / Root -----------------
@app.get("/")
def read_root():
    return {
        "message": "HazardX AI Road Hazard Intelligence API is running",
        "version": "1.0.8",
        "model_loaded": model is not None
    }

# ----------------- Authentication Endpoints -----------------
@app.post("/auth/register")
def register_user(req: RegisterRequest):
    email = req.email.strip().lower()
    if not email or not EMAIL_REGEX.match(email):
        raise HTTPException(status_code=400, detail="Invalid email address.")

    # Enforce strong password requirements (min 12 chars, max 128 chars, zxcvbn strength)
    validate_password_strength(req.password, user_inputs=[email, req.display_name])

    if not req.display_name.strip():
        raise HTTPException(status_code=400, detail="Display name is required.")

    db = SessionLocal()
    try:
        existing = db.query(User).filter(User.email == email).first()
        if existing:
            raise HTTPException(status_code=400, detail="An account with this email already exists.")

        user = User(
            email=email,
            display_name=req.display_name.strip(),
            hashed_password=hash_password(req.password),
            role="contributor",
            email_verified_at=None,
            created_at=datetime.utcnow()
        )
        db.add(user)
        db.commit()
        db.refresh(user)

        # Generate single-use email verification token (30 min expiry)
        raw_token = secrets.token_urlsafe(32)
        token_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
        expires_at = datetime.utcnow() + timedelta(minutes=30)

        verification_record = EmailVerificationToken(
            user_id=user.id,
            token_hash=token_hash,
            expires_at=expires_at,
            is_used=False
        )
        db.add(verification_record)
        db.commit()

        # Send verification email via Resend
        email_sent = False
        try:
            if is_email_configured():
                send_account_verification_email(
                    to_email=user.email,
                    token=raw_token,
                    display_name=user.display_name
                )
                email_sent = True
        except Exception as e:
            logger.warning(f"Verification email delivery error for {user.email}: {e}")

        token = create_access_token(user.id, user.email)

        return {
            "token": token,
            "access_token": token,
            "token_type": "bearer",
            "email_sent": email_sent,
            "message": "Account created. A verification link has been sent to your email." if email_sent else "Account created. Please verify your email before uploading survey telemetry.",
            "user": serialize_user(user, db)
        }
    finally:
        db.close()

@app.post("/auth/verify-email")
def verify_email(req: VerifyEmailRequest):
    """
    Verify contributor email address with single-use verification token.
    Enforces time limit (30 mins), single-use token consumption, and database updates.
    """
    token_str = req.token.strip()
    if not token_str:
        raise HTTPException(status_code=400, detail="Verification token is required.")

    token_hash = hashlib.sha256(token_str.encode("utf-8")).hexdigest()

    db = SessionLocal()
    try:
        record = (
            db.query(EmailVerificationToken)
            .filter(
                EmailVerificationToken.token_hash == token_hash,
                EmailVerificationToken.is_used == False
            )
            .first()
        )

        if not record:
            raise HTTPException(status_code=400, detail="Invalid or already-used verification link.")

        if datetime.utcnow() > record.expires_at:
            record.is_used = True
            db.commit()
            raise HTTPException(status_code=400, detail="Verification link has expired. Please request a new link.")

        # Single-use token consumption
        record.is_used = True

        user = db.query(User).filter(User.id == record.user_id).first()
        if not user:
            raise HTTPException(status_code=404, detail="User account not found.")

        user.email_verified_at = datetime.utcnow()

        # Invalidate any remaining verification tokens for this user
        db.query(EmailVerificationToken).filter(
            EmailVerificationToken.user_id == user.id
        ).update({"is_used": True})
        db.commit()
        db.refresh(user)

        # Dispatch welcome confirmation email
        try:
            send_welcome_verified_email(to_email=user.email, display_name=user.display_name)
        except Exception as e:
            logger.warning(f"Welcome email dispatch failed: {e}")

        return {
            "message": "Email verified successfully! Full contributor privileges are now active.",
            "is_verified": True,
            "email_verified_at": user.email_verified_at.isoformat(),
            "user": serialize_user(user, db)
        }
    finally:
        db.close()

@app.get("/auth/verify-email")
def verify_email_get(token: str):
    """Browser direct link handler for email verification."""
    return verify_email(VerifyEmailRequest(token=token))

@app.post("/auth/resend-verification")
def resend_verification_email(
    req: ResendVerificationRequest = None,
    current_user: Optional[User] = Depends(get_current_user_optional)
):
    """
    Resend verification email with 60-second rate limiting cooldown.
    Prevents duplicate accounts and guards against account enumeration.
    """
    target_email = None
    if current_user:
        target_email = current_user.email
    elif req and req.email:
        target_email = req.email.strip().lower()

    if not target_email or not EMAIL_REGEX.match(target_email):
        raise HTTPException(status_code=400, detail="A valid email address is required.")

    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == target_email).first()

        # Account enumeration defense
        if not user:
            return {
                "message": "If that account exists and is unverified, a verification link has been sent."
            }

        if user.email_verified_at:
            return {
                "message": "This account is already verified. You may sign in and contribute directly.",
                "is_verified": True
            }

        # Rate limit: 60-second cooldown
        recent_token = (
            db.query(EmailVerificationToken)
            .filter(
                EmailVerificationToken.user_id == user.id,
                EmailVerificationToken.created_at > datetime.utcnow() - timedelta(seconds=60)
            )
            .order_by(EmailVerificationToken.created_at.desc())
            .first()
        )
        if recent_token:
            remaining = 60 - int((datetime.utcnow() - recent_token.created_at).total_seconds())
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"A verification link was recently dispatched. Please wait {max(1, remaining)} seconds before requesting another."
            )

        # Invalidate previous unused tokens for this user
        db.query(EmailVerificationToken).filter(
            EmailVerificationToken.user_id == user.id,
            EmailVerificationToken.is_used == False
        ).update({"is_used": True})

        # Generate new verification token (30-min expiry)
        raw_token = secrets.token_urlsafe(32)
        token_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
        expires_at = datetime.utcnow() + timedelta(minutes=30)

        new_rec = EmailVerificationToken(
            user_id=user.id,
            token_hash=token_hash,
            expires_at=expires_at,
            is_used=False
        )
        db.add(new_rec)
        db.commit()

        if not is_email_configured():
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Email delivery service is not configured on this server."
            )

        send_account_verification_email(
            to_email=user.email,
            token=raw_token,
            display_name=user.display_name
        )

        return {
            "message": "A new verification link has been sent to your email address."
        }
    finally:
        db.close()

@app.post("/auth/login")
def login_user(req: LoginRequest):
    """
    Login endpoint with:
    - 5-minute lockout rate limiting (max 5 failed attempts)
    - Generic failure messages (no account enumeration)
    - Constant-time work for timing side-channel mitigation
    - Argon2id / bcrypt verification with transparent Argon2id rehashing
    """
    email = req.email.strip().lower()
    if not email:
        raise HTTPException(status_code=400, detail="Email and password are required.")

    db = SessionLocal()
    try:
        # Rate limit check: max 5 failed attempts in past 5 minutes
        recent_fails = (
            db.query(LoginAttempt)
            .filter(
                LoginAttempt.email == email,
                LoginAttempt.is_successful == False,
                LoginAttempt.attempted_at > datetime.utcnow() - timedelta(minutes=5)
            )
            .order_by(LoginAttempt.attempted_at.desc())
            .all()
        )
        if len(recent_fails) >= 5:
            oldest = recent_fails[-1]
            lock_remaining = 300 - int((datetime.utcnow() - oldest.attempted_at).total_seconds())
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"Too many failed login attempts. Please wait {max(1, lock_remaining)} seconds before trying again."
            )

        user = db.query(User).filter(User.email == email).first()

        # Account enumeration defense: dummy work if user does not exist
        if not user:
            db.add(LoginAttempt(email=email, is_successful=False, attempted_at=datetime.utcnow()))
            db.commit()
            _ = hash_password("dummy_timing_side_channel_mitigation_pass")
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password credentials."
            )

        # Verify password (Argon2id or legacy bcrypt)
        if not verify_password(req.password, user.hashed_password):
            db.add(LoginAttempt(email=email, is_successful=False, attempted_at=datetime.utcnow()))
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password credentials."
            )

        # Login successful! Clean failed attempts
        db.query(LoginAttempt).filter(LoginAttempt.email == email).delete()

        # Update last login timestamp
        user.last_login_at = datetime.utcnow()

        # Transparently upgrade legacy bcrypt hash to Argon2id
        if needs_rehash(user.hashed_password):
            user.hashed_password = hash_password(req.password)

        db.commit()
        db.refresh(user)

        token = create_access_token(user.id, user.email)

        return {
            "token": token,
            "access_token": token,
            "token_type": "bearer",
            "user": serialize_user(user, db)
        }
    finally:
        db.close()

@app.post("/auth/logout")
def logout_user():
    """Client logout confirmation endpoint."""
    return {"message": "Logged out successfully."}

@app.get("/auth/me")
def get_current_user_profile(current_user: User = Depends(get_current_user_required)):
    db = SessionLocal()
    try:
        return serialize_user(current_user, db)
    finally:
        db.close()

@app.put("/auth/me")
def update_current_user_profile(
    req: UpdateProfileRequest,
    current_user: User = Depends(get_current_verified_user)
):
    db = SessionLocal()
    try:
        user = db.query(User).filter(User.id == current_user.id).first()
        if not user:
            raise HTTPException(status_code=404, detail="User not found")

        if req.display_name is not None and req.display_name.strip():
            user.display_name = req.display_name.strip()
        if req.bio is not None:
            user.bio = req.bio.strip()

        db.commit()
        db.refresh(user)

        return serialize_user(user, db)
    finally:
        db.close()

# ----------------- Password Reset & OTP Endpoints -----------------
@app.get("/auth/email-service-status")
def get_email_service_status():
    """Check whether Resend email delivery is configured on the backend."""
    configured = is_email_configured()
    return {
        "configured": configured,
        "provider": "Resend",
        "sender": get_email_from() if configured else None
    }

@app.post("/auth/password-reset/request")
@app.post("/auth/forgot-password")
def request_password_reset(req: ForgotPasswordRequest):
    """
    Request a password reset OTP code.
    - Validates email format.
    - Checks whether email service is configured (returns 503 if not).
    - Checks resend throttle (60s minimum interval, returns 429).
    - If user exists: generates 6-digit cryptographic OTP, hashes with bcrypt,
      stores in PostgreSQL, and sends via Resend.
    - If user does not exist: performs simulated work to prevent timing side-channels.
    - Returns generic, indistinguishable response for registered and unregistered emails.
    """
    email = req.email.strip().lower()
    if not email or not EMAIL_REGEX.match(email):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please provide a valid email address."
        )

    # If email service is not configured, inform client clearly
    if not is_email_configured():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Email delivery service is not configured on this server. Please configure RESEND_API_KEY in the backend environment."
        )

    db = SessionLocal()
    try:
        # Check resend throttling: 60 seconds minimum cooldown per email
        recent_request = (
            db.query(PasswordReset)
            .filter(PasswordReset.email == email)
            .filter(PasswordReset.created_at > datetime.utcnow() - timedelta(seconds=60))
            .first()
        )
        if recent_request:
            remaining_seconds = 60 - int((datetime.utcnow() - recent_request.created_at).total_seconds())
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"A verification code was recently sent. Please wait {max(1, remaining_seconds)} seconds before requesting a new code."
            )

        user = db.query(User).filter(User.email == email).first()

        if user:
            # Generate cryptographically secure 6-digit random code
            otp_code = f"{secrets.randbelow(1000000):06d}"
            otp_hash = hash_password(otp_code)

            # Invalidate any previously active unused reset codes for this email
            db.query(PasswordReset).filter(
                PasswordReset.email == email,
                PasswordReset.is_used == False
            ).update({"is_used": True})

            # Create new reset entry (10 min expiry, 5 max attempts)
            expires_at = datetime.utcnow() + timedelta(minutes=10)
            reset_record = PasswordReset(
                user_id=user.id,
                email=email,
                otp_hash=otp_hash,
                attempts=0,
                max_attempts=5,
                is_verified=False,
                is_used=False,
                expires_at=expires_at,
                created_at=datetime.utcnow()
            )
            db.add(reset_record)
            db.commit()

            # Deliver email via Resend
            try:
                send_password_reset_otp(
                    to_email=email,
                    otp_code=otp_code,
                    display_name=user.display_name
                )
            except EmailServiceNotConfiguredError as e:
                db.delete(reset_record)
                db.commit()
                raise HTTPException(
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                    detail=str(e)
                )
            except EmailDeliveryError as e:
                db.delete(reset_record)
                db.commit()
                raise HTTPException(
                    status_code=status.HTTP_502_BAD_GATEWAY,
                    detail=f"Email delivery failed: {str(e)}"
                )
        else:
            # User does not exist: simulate bcrypt hash work to prevent timing enumeration
            _ = hash_password("000000")

        return {
            "message": "If that email address is in our system, a verification code has been sent.",
            "email": email,
            "expires_in_seconds": 600,
            "resend_cooldown_seconds": 60
        }
    finally:
        db.close()

@app.post("/auth/password-reset/verify")
@app.post("/auth/verify-otp")
def verify_password_reset_otp(req: VerifyOtpRequest):
    """
    Verify the 6-digit OTP code.
    - Validates presence and attempts.
    - If valid, issues a single-use cryptographically random reset token
      stored in PostgreSQL as SHA-256 hash with 15-minute validity.
    """
    email = req.email.strip().lower()
    otp = req.otp.strip()

    if not email or not otp:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email and verification code are required."
        )

    db = SessionLocal()
    try:
        # Find latest active unverified request for this email
        record = (
            db.query(PasswordReset)
            .filter(
                PasswordReset.email == email,
                PasswordReset.is_used == False,
                PasswordReset.is_verified == False
            )
            .order_by(PasswordReset.created_at.desc())
            .first()
        )

        if not record:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="No active verification code found. Please request a new code."
            )

        # Check expiration
        if datetime.utcnow() > record.expires_at:
            record.is_used = True
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Verification code has expired. Please request a new code."
            )

        # Check maximum attempts limit
        if record.attempts >= record.max_attempts:
            record.is_used = True
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Maximum verification attempts exceeded. Please request a new code."
            )

        # Verify OTP code
        if not verify_password(otp, record.otp_hash):
            record.attempts += 1
            if record.attempts >= record.max_attempts:
                record.is_used = True
            db.commit()
            remaining = max(0, record.max_attempts - record.attempts)
            if remaining == 0:
                detail = "Incorrect verification code. Maximum attempts exceeded. Please request a new code."
            else:
                detail = f"Incorrect verification code. {remaining} attempt{'s' if remaining != 1 else ''} remaining."
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=detail)

        # OTP is verified! Issue short-lived, single-use reset authorization token
        reset_token = secrets.token_urlsafe(32)
        token_hash = hashlib.sha256(reset_token.encode("utf-8")).hexdigest()

        record.is_verified = True
        record.reset_token_hash = token_hash
        record.reset_token_expires_at = datetime.utcnow() + timedelta(minutes=15)
        db.commit()

        return {
            "message": "Verification code verified successfully.",
            "email": email,
            "reset_token": reset_token
        }
    finally:
        db.close()

@app.post("/auth/password-reset/reset")
@app.post("/auth/reset-password")
def reset_password(req: ResetPasswordRequest):
    """
    Set a new password using verified reset token.
    - Enforces backend-validated reset token (SHA-256 match, verified flag, expiry).
    - Enforces minimum 6-character password requirement.
    - Hashes password using bcrypt.
    - Invalidates all reset sessions for this user.
    - Sends security confirmation email.
    """
    email = req.email.strip().lower()
    reset_token = req.reset_token.strip()
    new_password = req.new_password

    if not email or not reset_token or not new_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email, reset token, and new password are required."
        )

    # Enforce NIST SP 800-63B strong password policy & zxcvbn evaluation
    validate_password_strength(new_password, user_inputs=[email])

    token_hash = hashlib.sha256(reset_token.encode("utf-8")).hexdigest()

    db = SessionLocal()
    try:
        # Find matching verified, unused reset record
        record = (
            db.query(PasswordReset)
            .filter(
                PasswordReset.email == email,
                PasswordReset.reset_token_hash == token_hash,
                PasswordReset.is_verified == True,
                PasswordReset.is_used == False
            )
            .order_by(PasswordReset.created_at.desc())
            .first()
        )

        if not record:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid or expired reset session. Please request a new verification code."
            )

        # Check reset token expiry
        if record.reset_token_expires_at and datetime.utcnow() > record.reset_token_expires_at:
            record.is_used = True
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Reset session has expired. Please request a new verification code."
            )

        user = db.query(User).filter(User.id == record.user_id).first()
        if not user:
            raise HTTPException(status_code=404, detail="User account not found.")

        # Hash new password with bcrypt
        user.hashed_password = hash_password(new_password)

        # Mark all reset sessions for this user as used
        record.is_used = True
        db.query(PasswordReset).filter(
            PasswordReset.user_id == user.id
        ).update({"is_used": True})
        db.commit()

        # Send confirmation email
        try:
            send_password_changed_confirmation(to_email=user.email, display_name=user.display_name)
        except Exception as e:
            logger.warning(f"Could not send password change confirmation email: {e}")

        return {
            "message": "Your password has been successfully reset. You may now sign in with your new password."
        }
    finally:
        db.close()


# ----------------- Contributor Endpoints -----------------
@app.get("/users/me/contributions")
def get_my_contributions(current_user: User = Depends(get_current_user_required)):
    db = SessionLocal()
    try:
        hazards = db.query(Hazard).filter(Hazard.user_id == current_user.id).order_by(Hazard.reported_at.desc()).all()
        submissions = db.query(Submission).filter(Submission.user_id == current_user.id).order_by(Submission.created_at.desc()).all()
        stats = compute_user_statistics(db, current_user.id)

        def _serialize_hazard(h):
            norm_p = h.image_path.replace("\\", "/") if h.image_path else None
            return {
                "id": h.id,
                "hazard_type": h.hazard_type,
                "confidence": h.confidence,
                "latitude": h.latitude,
                "longitude": h.longitude,
                "severity": h.severity or "MODERATE",
                "status": h.status or "detected",
                "road_name": h.road_name,
                "image_path": norm_p,
                "image_url": f"http://127.0.0.1:8000/{norm_p}" if norm_p else None,
                "reported_at": h.reported_at.isoformat() if h.reported_at else None
            }

        def _serialize_submission(s):
            norm_p = s.image_path.replace("\\", "/") if s.image_path else None
            return {
                "id": s.id,
                "image_path": norm_p,
                "image_url": f"http://127.0.0.1:8000/{norm_p}" if norm_p else None,
                "latitude": s.latitude,
                "longitude": s.longitude,
                "hazard_count": s.hazard_count,
                "is_valid_detection": s.is_valid_detection,
                "created_at": s.created_at.isoformat() if s.created_at else None
            }

        return {
            "stats": stats,
            "hazards": [_serialize_hazard(h) for h in hazards],
            "submissions": [_serialize_submission(s) for s in submissions]
        }
    finally:
        db.close()

@app.get("/contributors")
def get_contributors_leaderboard():
    """Return public list of active contributors with real calculated statistics."""
    db = SessionLocal()
    try:
        users = db.query(User).all()
        leaderboard = []

        for u in users:
            stats = compute_user_statistics(db, u.id)
            leaderboard.append({
                "id": u.id,
                "display_name": u.display_name,
                "bio": u.bio,
                "role": u.role,
                "created_at": u.created_at.isoformat() if u.created_at else None,
                "stats": stats
            })

        # Sort by contribution_score descending
        leaderboard.sort(key=lambda x: x["stats"]["contribution_score"], reverse=True)
        return leaderboard
    finally:
        db.close()

# ----------------- Detection Inference -----------------
@app.post("/detect")
async def detect_hazards(
    file: UploadFile = File(...),
    latitude: float = Form(...),
    longitude: float = Form(...),
    road_name: Optional[str] = Form(None),
    force_new: Optional[bool] = Form(False),
    auto_link: Optional[bool] = Form(False),
    current_user: Optional[User] = Depends(get_current_user_optional)
):
    # Enforce unverified user restriction: unverified accounts are blocked from uploading survey telemetry
    if current_user and not current_user.email_verified_at:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account email verification is required before uploading roadway survey telemetry. Please verify your email via the confirmation link sent to your inbox."
        )

    # Enforce 15MB upper limit on survey imagery
    MAX_IMAGE_SIZE = 15 * 1024 * 1024
    image_bytes = await file.read()
    if not image_bytes or len(image_bytes) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded image file is empty. Please select or capture a valid road inspection image."
        )
    if len(image_bytes) > MAX_IMAGE_SIZE:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Image file exceeds maximum allowable size (15MB). Received {round(len(image_bytes)/(1024*1024), 2)}MB."
        )

    # Server-side validation of image content & format via PIL (not relying on browser MIME header)
    try:
        image = Image.open(io.BytesIO(image_bytes))
        if image.format not in ["JPEG", "JPG", "PNG", "WEBP", "MPO"]:
            raise ValueError(f"Unsupported image format '{image.format}'. Only JPEG, PNG, and WEBP formats are accepted.")
        image = image.convert("RGB")
    except Exception as img_err:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid image format: {str(img_err)}. Please upload a valid JPEG, PNG, or WEBP photo."
        )

    # Prevent path traversal and collisions: generate cryptographically random collision-resistant UUID filename
    unique_id = uuid.uuid4().hex
    filename = f"{unique_id}.jpg"
    filepath_disk = os.path.join(UPLOAD_DIR, filename)

    # Persist original uncompressed image to disk
    with open(filepath_disk, "wb") as f:
        f.write(image_bytes)

    # Standardized relative web path (always forward slashes)
    stored_relative_path = f"uploaded_images/{filename}"
    public_image_url = f"http://127.0.0.1:8000/{stored_relative_path}"

    img_w, img_h = image.size
    detections = []
    active_model = get_yolo_model()
    model_available = active_model is not None

    # Run inference only if actual detection model is loaded
    if active_model:
        results = active_model(image)
        for box in results[0].boxes:
            confidence = float(box.conf[0])
            if confidence < CONFIDENCE_THRESHOLD:
                continue

            hazard_type = active_model.names[int(box.cls[0])]
            coords = box.xyxy[0].tolist()
            x1, y1, x2, y2 = [float(c) for c in coords]
            detections.append({
                "class": hazard_type,
                "confidence": round(confidence, 4),
                "bbox": [round(x1, 1), round(y1, 1), round(x2, 1), round(y2, 1)],
                "normalized_bbox": [
                    round(x1 / img_w, 4),
                    round(y1 / img_h, 4),
                    round(x2 / img_w, 4),
                    round(y2 / img_h, 4)
                ] if img_w > 0 and img_h > 0 else None,
                "severity": "CRITICAL" if confidence >= 0.82 else ("HIGH" if confidence >= 0.70 else "MODERATE")
            })

    db = SessionLocal()
    try:
        user_id = current_user.id if current_user else None

        # Record submission event
        submission = Submission(
            user_id=user_id,
            image_path=stored_relative_path,
            latitude=latitude,
            longitude=longitude,
            hazard_count=len(detections),
            is_valid_detection=len(detections) > 0,
            created_at=datetime.utcnow()
        )
        db.add(submission)
        db.commit()
        db.refresh(submission)

        if not model_available:
            user_stats = compute_user_statistics(db, user_id) if user_id else None
            return {
                "message": "Detection service unavailable. The image was uploaded successfully, but no active pothole detection model is currently connected to the application.",
                "hazard_count": 0,
                "detections": [],
                "model_available": False,
                "image_width": img_w,
                "image_height": img_h,
                "image_path": stored_relative_path,
                "image_url": public_image_url,
                "submission_id": submission.id,
                "user_id": user_id,
                "user_stats": user_stats,
                "created_hazard_ids": [],
                "duplicate_check": {
                    "outcome": "new_pothole",
                    "top_candidate": None,
                    "candidates": [],
                    "search_radius_meters": DUPLICATE_RADIUS_METERS
                }
            }

        # Convert image to OpenCV BGR numpy array for computer vision processing & cropping
        img_np = np.array(image)
        img_bgr = cv2.cvtColor(img_np, cv2.COLOR_RGB2BGR)

        crop_rel_path = None
        crop_url = None
        dhash_str = None
        duplicate_search = {
            "outcome": "new_pothole",
            "top_candidate": None,
            "candidates": [],
            "search_radius_meters": DUPLICATE_RADIUS_METERS
        }

        # If defects detected, extract pothole crop and perform duplicate candidate search
        if len(detections) > 0:
            best_det = max(detections, key=lambda d: d["confidence"])
            crop_bgr = extract_pothole_crop(img_bgr, bbox=best_det["bbox"])
            crop_filename = f"{unique_id}_crop.jpg"
            crop_disk_path = os.path.join(CROPS_DIR, crop_filename)
            cv2.imwrite(crop_disk_path, crop_bgr)
            crop_rel_path = f"uploaded_images/crops/{crop_filename}"
            crop_url = f"http://127.0.0.1:8000/{crop_rel_path}"

            # Compute normalized perceptual hash (dHash)
            norm_crop = normalize_image_for_comparison(crop_bgr)
            dhash_str = compute_dhash(norm_crop)

            # Spatial & visual candidate search against existing canonical hazards
            duplicate_search = search_duplicate_candidates(
                db=db,
                latitude=latitude,
                longitude=longitude,
                query_crop_bgr=crop_bgr,
                query_hash=dhash_str,
                search_radius_meters=DUPLICATE_RADIUS_METERS
            )

        outcome = duplicate_search.get("outcome", "new_pothole")
        top_cand = duplicate_search.get("top_candidate")
        created_hazard_ids = []
        is_auto_linked = False

        # Case A: Auto-link likely duplicate if requested and top candidate found
        if auto_link and outcome == "likely_duplicate" and top_cand:
            top_id = top_cand["id"]
            can_hazard = db.query(Hazard).filter(Hazard.id == top_id).with_for_update().first()
            if can_hazard:
                can_hazard.observation_count = (can_hazard.observation_count or 1) + 1
                can_hazard.last_reported_at = datetime.utcnow()
                if detections[0]["severity"] in ["CRITICAL", "HIGH"] and can_hazard.severity != "CRITICAL":
                    can_hazard.severity = detections[0]["severity"]

                obs = HazardObservation(
                    hazard_id=can_hazard.id,
                    submission_id=submission.id,
                    user_id=user_id,
                    image_path=stored_relative_path,
                    crop_path=crop_rel_path,
                    latitude=latitude,
                    longitude=longitude,
                    confidence=detections[0]["confidence"],
                    severity=detections[0]["severity"],
                    match_type="auto_duplicate",
                    similarity_score=top_cand["visual_similarity"],
                    distance_meters=top_cand["distance_meters"],
                    notes="Automatically linked likely duplicate based on high visual and geographic correlation.",
                    created_at=datetime.utcnow()
                )
                db.add(obs)
                db.commit()
                created_hazard_ids = [can_hazard.id]
                is_auto_linked = True

        # Case B: If potential duplicate detected and force_new is False:
        # Do not immediately create separate canonical hazards. Present to user for review and choice.
        elif outcome in ("likely_duplicate", "possible_duplicate") and not force_new and len(detections) > 0:
            # Leave canonical creation pending confirmation; return duplicate_check for review panel
            created_hazard_ids = []

        # Case C: New pothole or user explicitly forced new creation:
        elif len(detections) > 0:
            for idx, det in enumerate(detections):
                conf = det["confidence"]
                sev = det["severity"]

                new_hazard = Hazard(
                    hazard_type=det["class"],
                    confidence=conf,
                    latitude=latitude,
                    longitude=longitude,
                    image_path=stored_relative_path,
                    crop_path=crop_rel_path if idx == 0 else None,
                    perceptual_hash=dhash_str if idx == 0 else None,
                    observation_count=1,
                    canonical_hazard_id=None,
                    user_id=user_id,
                    submission_id=submission.id,
                    severity=sev,
                    status="detected",
                    road_name=road_name.strip() if road_name and road_name.strip() else "Unassigned Survey Corridor",
                    reported_at=datetime.utcnow(),
                    last_reported_at=datetime.utcnow()
                )
                db.add(new_hazard)
                db.flush()
                created_hazard_ids.append(new_hazard.id)

                # Persist original observation record
                obs = HazardObservation(
                    hazard_id=new_hazard.id,
                    submission_id=submission.id,
                    user_id=user_id,
                    image_path=stored_relative_path,
                    crop_path=crop_rel_path if idx == 0 else None,
                    latitude=latitude,
                    longitude=longitude,
                    confidence=conf,
                    severity=sev,
                    match_type="original",
                    similarity_score=1.0,
                    distance_meters=0.0,
                    created_at=datetime.utcnow()
                )
                db.add(obs)

            db.commit()

        count = len(detections)
        if count == 0:
            message = "No road hazards detected. Road surface clear."
        elif is_auto_linked:
            message = f"Defect identified and linked to existing report #{top_cand['id']} ({round(top_cand['distance_meters'], 1)}m away)."
        elif outcome in ("likely_duplicate", "possible_duplicate") and not force_new:
            message = f"{count} defect(s) detected. A potential matching report was found {round(top_cand['distance_meters'], 1)}m away."
        elif count > HIGH_DENSITY_THRESHOLD:
            message = f"Severe road surface defect detected — {count} pothole anomalies identified."
        else:
            message = f"{count} road surface defect(s) detected."

        user_stats = compute_user_statistics(db, user_id) if user_id else None

        return {
            "message": message,
            "hazard_count": count,
            "detections": detections,
            "model_available": True,
            "image_width": img_w,
            "image_height": img_h,
            "image_path": stored_relative_path,
            "image_url": public_image_url,
            "crop_path": crop_rel_path,
            "crop_url": crop_url,
            "submission_id": submission.id,
            "user_id": user_id,
            "user_stats": user_stats,
            "created_hazard_ids": created_hazard_ids,
            "is_auto_linked": is_auto_linked,
            "duplicate_check": {
                "outcome": outcome,
                "top_candidate": top_cand,
                "candidates": duplicate_search.get("candidates", []),
                "search_radius_meters": DUPLICATE_RADIUS_METERS,
                "crop_path": crop_rel_path,
                "crop_url": crop_url
            }
        }
    finally:
        db.close()


# ----------------- Duplicate Linking & Canonical Creation -----------------
@app.post("/hazards/link-observation")
def link_hazard_observation(
    req: LinkObservationRequest,
    current_user: Optional[User] = Depends(get_current_user_optional)
):
    """
    Links a newly observed pothole photo to an existing physical canonical hazard.
    Preserves contributor attribution and submission record without creating a duplicate hazard pin.
    """
    if current_user and not current_user.email_verified_at:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account email verification is required before submitting telemetry."
        )

    db = SessionLocal()
    try:
        canonical = db.query(Hazard).filter(Hazard.id == req.hazard_id).with_for_update().first()
        if not canonical:
            raise HTTPException(status_code=404, detail=f"Canonical hazard #{req.hazard_id} not found.")

        # Concurrency-safe observation count & timestamp update
        canonical.observation_count = (canonical.observation_count or 1) + 1
        canonical.last_reported_at = datetime.utcnow()
        if req.severity in ["CRITICAL", "HIGH"] and canonical.severity != "CRITICAL":
            canonical.severity = req.severity

        user_id = current_user.id if current_user else None

        obs = HazardObservation(
            hazard_id=canonical.id,
            submission_id=req.submission_id,
            user_id=user_id,
            image_path=req.image_path.replace("\\", "/") if req.image_path else None,
            crop_path=req.crop_path.replace("\\", "/") if req.crop_path else None,
            latitude=req.latitude,
            longitude=req.longitude,
            confidence=req.confidence,
            severity=req.severity or "MODERATE",
            match_type=req.match_type or "confirmed_duplicate",
            similarity_score=req.similarity_score,
            distance_meters=req.distance_meters,
            notes=req.notes,
            created_at=datetime.utcnow()
        )
        db.add(obs)
        db.commit()
        db.refresh(obs)
        db.refresh(canonical)

        norm_p = canonical.image_path.replace("\\", "/") if canonical.image_path else None
        return {
            "message": f"Observation linked to existing physical hazard #PTH-{canonical.id:04d}",
            "canonical_hazard_id": canonical.id,
            "observation_id": obs.id,
            "observation_count": canonical.observation_count,
            "hazard": {
                "id": canonical.id,
                "hazard_type": canonical.hazard_type,
                "confidence": canonical.confidence,
                "latitude": canonical.latitude,
                "longitude": canonical.longitude,
                "image_path": norm_p,
                "image_url": f"http://127.0.0.1:8000/{norm_p}" if norm_p else None,
                "severity": canonical.severity,
                "status": canonical.status,
                "road_name": canonical.road_name,
                "observation_count": canonical.observation_count,
                "last_reported_at": canonical.last_reported_at.isoformat() if canonical.last_reported_at else None
            }
        }
    finally:
        db.close()


@app.post("/hazards/create-canonical")
def create_canonical_hazard(
    req: CreateCanonicalHazardRequest,
    current_user: Optional[User] = Depends(get_current_user_optional)
):
    """
    Creates a new distinct physical hazard record when a user reviews a suggested match
    and confirms that it is a separate pothole.
    """
    if current_user and not current_user.email_verified_at:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account email verification is required before submitting telemetry."
        )

    db = SessionLocal()
    try:
        user_id = current_user.id if current_user else None
        norm_img = req.image_path.replace("\\", "/") if req.image_path else None
        norm_crop = req.crop_path.replace("\\", "/") if req.crop_path else None

        new_hazard = Hazard(
            hazard_type=req.hazard_type,
            confidence=req.confidence,
            latitude=req.latitude,
            longitude=req.longitude,
            image_path=norm_img,
            crop_path=norm_crop,
            perceptual_hash=req.perceptual_hash,
            observation_count=1,
            canonical_hazard_id=None,
            user_id=user_id,
            submission_id=req.submission_id,
            severity=req.severity or "MODERATE",
            status="detected",
            road_name=req.road_name.strip() if req.road_name and req.road_name.strip() else "Unassigned Survey Corridor",
            reported_at=datetime.utcnow(),
            last_reported_at=datetime.utcnow()
        )
        db.add(new_hazard)
        db.flush()

        obs = HazardObservation(
            hazard_id=new_hazard.id,
            submission_id=req.submission_id,
            user_id=user_id,
            image_path=norm_img,
            crop_path=norm_crop,
            latitude=req.latitude,
            longitude=req.longitude,
            confidence=req.confidence,
            severity=req.severity or "MODERATE",
            match_type="original",
            similarity_score=1.0,
            distance_meters=0.0,
            created_at=datetime.utcnow()
        )
        db.add(obs)
        db.commit()
        db.refresh(new_hazard)

        return {
            "message": f"Recorded new distinct physical hazard #PTH-{new_hazard.id:04d}",
            "id": new_hazard.id,
            "created_hazard_ids": [new_hazard.id],
            "observation_count": 1
        }
    finally:
        db.close()


@app.get("/hazards/{hazard_id}/observations")
def get_hazard_observations(hazard_id: int):
    """
    Returns full observation history and evidence photos for a canonical pothole.
    """
    db = SessionLocal()
    try:
        canonical = db.query(Hazard).filter(Hazard.id == hazard_id).first()
        if not canonical:
            raise HTTPException(status_code=404, detail="Hazard record not found")

        observations = (
            db.query(HazardObservation)
            .filter(HazardObservation.hazard_id == hazard_id)
            .order_by(HazardObservation.created_at.desc())
            .all()
        )
        result = []
        for o in observations:
            norm_p = o.image_path.replace("\\", "/") if o.image_path else None
            norm_c = o.crop_path.replace("\\", "/") if o.crop_path else None
            user_name = o.user.display_name if o.user else "Anonymous Surveyor"
            result.append({
                "id": o.id,
                "hazard_id": o.hazard_id,
                "submission_id": o.submission_id,
                "user_id": o.user_id,
                "contributor_name": user_name,
                "image_path": norm_p,
                "image_url": f"http://127.0.0.1:8000/{norm_p}" if norm_p else None,
                "crop_path": norm_c,
                "crop_url": f"http://127.0.0.1:8000/{norm_c}" if norm_c else None,
                "latitude": o.latitude,
                "longitude": o.longitude,
                "confidence": o.confidence,
                "severity": o.severity,
                "match_type": o.match_type,
                "similarity_score": o.similarity_score,
                "distance_meters": o.distance_meters,
                "review_status": o.review_status,
                "created_at": o.created_at.isoformat() if o.created_at else None,
                "notes": o.notes
            })
        return {
            "hazard_id": hazard_id,
            "total_observations": len(result),
            "observations": result
        }
    finally:
        db.close()


@app.get("/analytics/duplicate-stats")
def get_duplicate_analytics_stats():
    """
    Returns genuine deduplication metrics comparing distinct physical potholes vs. observation telemetry.
    """
    db = SessionLocal()
    try:
        unique_potholes = db.query(Hazard).filter(Hazard.canonical_hazard_id == None).count()
        total_observations = db.query(HazardObservation).count()
        total_submissions = db.query(Submission).count()
        duplicates_linked = db.query(HazardObservation).filter(HazardObservation.match_type != "original").count()
        
        dedup_rate = round((duplicates_linked / total_observations * 100), 1) if total_observations > 0 else 0.0

        return {
            "unique_potholes_count": unique_potholes,
            "total_observations_count": total_observations,
            "total_submissions_count": total_submissions,
            "duplicates_linked_count": duplicates_linked,
            "deduplication_rate_percent": dedup_rate,
            "duplicate_radius_meters": DUPLICATE_RADIUS_METERS,
            "likely_similarity_threshold": LIKELY_SIMILARITY_THRESHOLD,
            "possible_similarity_threshold": POSSIBLE_SIMILARITY_THRESHOLD
        }
    finally:
        db.close()


@app.post("/hazards/check-duplicate")
async def check_duplicate_standalone(
    file: UploadFile = File(...),
    latitude: float = Form(...),
    longitude: float = Form(...)
):
    """
    Diagnostic & testing endpoint: evaluates duplicate candidates for an image and GPS coordinate
    without committing to the database.
    """
    image_bytes = await file.read()
    if not image_bytes:
        raise HTTPException(status_code=400, detail="Empty image file.")

    try:
        image = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        img_np = np.array(image)
        img_bgr = cv2.cvtColor(img_np, cv2.COLOR_RGB2BGR)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Invalid image format: {e}")

    crop_bgr = extract_pothole_crop(img_bgr)
    norm_crop = normalize_image_for_comparison(crop_bgr)
    dhash_str = compute_dhash(norm_crop)

    db = SessionLocal()
    try:
        search_res = search_duplicate_candidates(
            db=db,
            latitude=latitude,
            longitude=longitude,
            query_crop_bgr=crop_bgr,
            query_hash=dhash_str,
            search_radius_meters=DUPLICATE_RADIUS_METERS
        )
        return search_res
    finally:
        db.close()


# ----------------- Hazards Listing & Status Management -----------------
@app.get("/hazards")
def get_hazards(include_all: bool = False):
    """
    Returns roadway hazards from database.
    By default returns only canonical hazards so that duplicate observations represent
    single physical defects with an observation_count on the map.
    """
    db = SessionLocal()
    try:
        query = db.query(Hazard)
        if not include_all:
            query = query.filter(Hazard.canonical_hazard_id == None)
        hazards = query.order_by(Hazard.id.desc()).all()
        result = []
        for h in hazards:
            norm_path = h.image_path.replace("\\", "/") if h.image_path else None
            img_url = f"http://127.0.0.1:8000/{norm_path}" if norm_path else None
            norm_crop = h.crop_path.replace("\\", "/") if h.crop_path else None
            crop_url = f"http://127.0.0.1:8000/{norm_crop}" if norm_crop else None

            # Get linked observations summary
            obs_list = []
            if h.observations:
                for o in h.observations:
                    o_img = o.image_path.replace("\\", "/") if o.image_path else None
                    obs_list.append({
                        "id": o.id,
                        "image_path": o_img,
                        "image_url": f"http://127.0.0.1:8000/{o_img}" if o_img else None,
                        "confidence": o.confidence,
                        "severity": o.severity,
                        "match_type": o.match_type,
                        "distance_meters": o.distance_meters,
                        "similarity_score": o.similarity_score,
                        "created_at": o.created_at.isoformat() if o.created_at else None,
                        "contributor_name": o.user.display_name if o.user else "Anonymous Surveyor"
                    })

            result.append({
                "id": h.id,
                "hazard_type": h.hazard_type,
                "confidence": h.confidence,
                "latitude": h.latitude,
                "longitude": h.longitude,
                "image_path": norm_path,
                "image_url": img_url,
                "crop_path": norm_crop,
                "crop_url": crop_url,
                "reported_at": h.reported_at.isoformat() if h.reported_at else None,
                "last_reported_at": h.last_reported_at.isoformat() if h.last_reported_at else (h.reported_at.isoformat() if h.reported_at else None),
                "severity": h.severity or "MODERATE",
                "status": h.status or "detected",
                "road_name": h.road_name,
                "user_id": h.user_id,
                "submission_id": h.submission_id,
                "observation_count": h.observation_count or max(1, len(obs_list)),
                "canonical_hazard_id": h.canonical_hazard_id,
                "is_canonical": h.canonical_hazard_id is None,
                "observations": obs_list
            })
        return result
    finally:
        db.close()

@app.patch("/hazards/{hazard_id}/status")
def update_hazard_status(
    hazard_id: int,
    req: StatusUpdateRequest,
    current_user: Optional[User] = Depends(get_current_user_optional)
):
    """Update verification or resolution status of a hazard."""
    if current_user and not current_user.email_verified_at:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account email verification is required before modifying roadway hazard status."
        )

    db = SessionLocal()
    try:
        hazard = db.query(Hazard).filter(Hazard.id == hazard_id).first()
        if not hazard:
            raise HTTPException(status_code=404, detail="Hazard record not found")

        hazard.status = req.status
        if req.severity:
            hazard.severity = req.severity

        db.commit()
        db.refresh(hazard)

        return {
            "id": hazard.id,
            "status": hazard.status,
            "severity": hazard.severity,
            "message": f"Hazard #{hazard.id} status updated to {hazard.status}"
        }
    finally:
        db.close()