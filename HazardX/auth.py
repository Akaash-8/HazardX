import os
import bcrypt
import argon2
import zxcvbn
import jwt
from datetime import datetime, timedelta
from typing import Optional, List
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from database import SessionLocal, User, Submission, Hazard, HazardObservation

SECRET_KEY = os.getenv("JWT_SECRET", "hazardx-secure-auth-token-key-2026-production")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_DAYS = 30

security = HTTPBearer(auto_error=False)

# Argon2id Hasher configured per OWASP recommendations
argon2_hasher = argon2.PasswordHasher(
    time_cost=3,
    memory_cost=65536,
    parallelism=4,
    hash_len=32,
    salt_len=16
)

def hash_password(password: str) -> str:
    """
    Hash a plaintext password using Argon2id.
    """
    return argon2_hasher.hash(password)

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """
    Verify password against Argon2id hash or legacy bcrypt hash.
    Transparently supports existing bcrypt-hashed accounts.
    """
    if not hashed_password or not plain_password:
        return False

    # Check Argon2id hash
    if hashed_password.startswith("$argon2"):
        try:
            return argon2_hasher.verify(hashed_password, plain_password)
        except Exception:
            return False

    # Check legacy bcrypt hash ($2b$, $2a$, $2y$)
    if hashed_password.startswith(("$2a$", "$2b$", "$2y$")):
        try:
            return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))
        except Exception:
            return False

    return False

def needs_rehash(hashed_password: str) -> bool:
    """Determine if a hash should be rehashed to current Argon2id parameters."""
    if not hashed_password or not hashed_password.startswith("$argon2"):
        return True
    try:
        return argon2_hasher.check_needs_rehash(hashed_password)
    except Exception:
        return True

def validate_password_strength(password: str, user_inputs: Optional[List[str]] = None) -> dict:
    """
    Enforce strong password requirements:
    - Minimum 12 characters, maximum 128 characters
    - Allow spaces and password-manager passphrases
    - Reject commonly used, compromised, or low-entropy passwords using zxcvbn
    """
    if not password or len(password) < 12:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password must be at least 12 characters long."
        )

    if len(password) > 128:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password must not exceed 128 characters."
        )

    # Clean user inputs for context (names, email strings)
    clean_inputs = [inp.strip() for inp in (user_inputs or []) if inp and len(inp.strip()) >= 3]

    result = zxcvbn.zxcvbn(password, user_inputs=clean_inputs)
    score = result.get("score", 0)
    feedback = result.get("feedback", {})
    warning = feedback.get("warning")
    suggestions = feedback.get("suggestions", [])

    # Score < 2 is considered weak/too predictable
    if score < 2:
        reason = warning or "Password is too weak or commonly used."
        suggestion_text = " ".join(suggestions) if suggestions else "Please choose a longer, more unique passphrase."
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Weak password rejected: {reason} {suggestion_text}".strip()
        )

    return {
        "score": score,
        "feedback": feedback
    }

def create_access_token(user_id: int, email: str) -> str:
    """Generate a signed JWT token."""
    payload = {
        "sub": str(user_id),
        "email": email,
        "iat": datetime.utcnow(),
        "exp": datetime.utcnow() + timedelta(days=ACCESS_TOKEN_EXPIRE_DAYS)
    }
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)

def decode_access_token(token: str) -> Optional[dict]:
    """Decode and validate a JWT token."""
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        return payload
    except Exception:
        return None

def get_current_user_optional(credentials: Optional[HTTPAuthorizationCredentials] = Depends(security)) -> Optional[User]:
    """Extract authenticated user if bearer token is present, else None."""
    if not credentials or not credentials.credentials:
        return None
    token = credentials.credentials
    payload = decode_access_token(token)
    if not payload or "sub" not in payload:
        return None
    try:
        user_id = int(payload["sub"])
    except (ValueError, TypeError):
        return None

    db = SessionLocal()
    try:
        user = db.query(User).filter(User.id == user_id).first()
        return user
    finally:
        db.close()

def get_current_user_required(credentials: Optional[HTTPAuthorizationCredentials] = Depends(security)) -> User:
    """Require valid authenticated user."""
    user = get_current_user_optional(credentials)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please log in.",
            headers={"WWW-Authenticate": "Bearer"}
        )
    return user

def get_current_verified_user(current_user: User = Depends(get_current_user_required)) -> User:
    """Require authenticated user with a verified email address."""
    if not current_user.email_verified_at:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Email verification required. Please verify your email before submitting detections or updating records."
        )
    return current_user

def compute_user_statistics(db, user_id: int) -> dict:
    """
    Compute real contributor reliability and contribution score from database records.
    Formula:
      valid detections / total evaluated submissions
      weighted with verified confirmations and model inference confidence.
    """
    submissions = db.query(Submission).filter(Submission.user_id == user_id).all()
    hazards = db.query(Hazard).filter(Hazard.user_id == user_id).all()
    observations = db.query(HazardObservation).filter(HazardObservation.user_id == user_id).all()

    total_uploads = len(submissions)
    total_observations = len(observations)
    valid_submissions = sum(1 for s in submissions if s.is_valid_detection and s.hazard_count > 0)
    invalid_submissions = sum(1 for s in submissions if not s.is_valid_detection or s.hazard_count == 0)

    total_hazards = len(hazards)
    verified_hazards = sum(1 for h in hazards if h.status in ["verified", "resolved"])
    resolved_hazards = sum(1 for h in hazards if h.status == "resolved")

    # Combine confidences across hazards and observations
    all_confidences = [h.confidence for h in hazards] + [o.confidence for o in observations]
    avg_confidence = (sum(all_confidences) / len(all_confidences)) if all_confidences else 0.0

    if total_uploads == 0 and total_observations == 0:
        reliability_score = 0.0
        contribution_score = 0
        tier = "New Contributor"
    else:
        # Base ratio: valid submissions out of total
        base_ratio = (valid_submissions / total_uploads) if total_uploads > 0 else 1.0
        
        # Verification ratio: confirmed defects
        verification_ratio = (verified_hazards / total_hazards) if total_hazards > 0 else 0.0
        
        # Weighted reliability score (0 - 100%)
        raw_reliability = (base_ratio * 45.0) + (verification_ratio * 30.0) + (avg_confidence * 25.0)
        
        # Slight volume stabilization factor
        volume_factor = min(1.0, 0.4 + (max(total_uploads, total_observations) * 0.2))
        reliability_score = round(min(100.0, raw_reliability * volume_factor), 1)

        # Contribution score: credits uploads (15), hazards (25), observations (20), verified (50), resolved (75)
        contribution_score = (total_uploads * 15) + (total_hazards * 25) + (total_observations * 20) + (verified_hazards * 50) + (resolved_hazards * 75)

        if contribution_score >= 1000:
            tier = "Master Road Scout"
        elif contribution_score >= 500:
            tier = "Senior Surveyor"
        elif contribution_score >= 200:
            tier = "Active Contributor"
        else:
            tier = "Field Scout"

    return {
        "user_id": user_id,
        "total_uploads": total_uploads,
        "total_hazards_detected": total_hazards,
        "total_observations": total_observations,
        "valid_submissions": valid_submissions,
        "invalid_submissions": invalid_submissions,
        "verified_hazards": verified_hazards,
        "resolved_hazards": resolved_hazards,
        "avg_confidence": round(avg_confidence * 100, 1),
        "reliability_score": reliability_score,
        "contribution_score": contribution_score,
        "tier": tier
    }
