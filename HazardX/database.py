from sqlalchemy import create_engine, Column, Integer, String, Float, DateTime, ForeignKey, Text, Boolean, text
from sqlalchemy.orm import declarative_base, sessionmaker, relationship
from datetime import datetime
import os
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://postgres:8008@localhost:5432/hazardx")
if DATABASE_URL and DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql://", 1)

engine = create_engine(DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    display_name = Column(String(100), nullable=False)
    hashed_password = Column(String(255), nullable=False)
    bio = Column(Text, nullable=True)
    role = Column(String(50), default="contributor")
    created_at = Column(DateTime, default=datetime.utcnow)
    email_verified_at = Column(DateTime, nullable=True)
    last_login_at = Column(DateTime, nullable=True)

    submissions = relationship("Submission", back_populates="user", cascade="all, delete-orphan")
    hazards = relationship("Hazard", back_populates="user")
    verification_tokens = relationship("EmailVerificationToken", back_populates="user", cascade="all, delete-orphan")

class Submission(Base):
    __tablename__ = "submissions"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True, index=True)
    image_path = Column(String(500), nullable=True)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    hazard_count = Column(Integer, default=0)
    is_valid_detection = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="submissions")
    hazards = relationship("Hazard", back_populates="submission")

class Hazard(Base):
    __tablename__ = "hazards"

    id = Column(Integer, primary_key=True, index=True)
    hazard_type = Column(String, nullable=False)      # e.g. "pothole"
    confidence = Column(Float, nullable=False)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    reported_at = Column(DateTime, default=datetime.utcnow)
    image_path = Column(String, nullable=True)

    # Contributor & status extensions
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True, index=True)
    submission_id = Column(Integer, ForeignKey("submissions.id"), nullable=True)
    severity = Column(String(50), default="MODERATE") # LOW, MODERATE, HIGH, CRITICAL
    status = Column(String(50), default="detected")   # detected, verified, resolved
    road_name = Column(String(255), nullable=True)

    # Duplicate detection & canonical grouping
    canonical_hazard_id = Column(Integer, ForeignKey("hazards.id", ondelete="SET NULL"), nullable=True, index=True)
    observation_count = Column(Integer, default=1, nullable=False)
    crop_path = Column(String(500), nullable=True)
    perceptual_hash = Column(String(64), nullable=True, index=True)
    feature_vector = Column(Text, nullable=True)
    last_reported_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="hazards")
    submission = relationship("Submission", back_populates="hazards")
    observations = relationship("HazardObservation", back_populates="hazard", cascade="all, delete-orphan", foreign_keys="HazardObservation.hazard_id")

class HazardObservation(Base):
    __tablename__ = "hazard_observations"

    id = Column(Integer, primary_key=True, index=True)
    hazard_id = Column(Integer, ForeignKey("hazards.id", ondelete="CASCADE"), nullable=False, index=True)
    submission_id = Column(Integer, ForeignKey("submissions.id", ondelete="SET NULL"), nullable=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    image_path = Column(String(500), nullable=True)
    crop_path = Column(String(500), nullable=True)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    confidence = Column(Float, nullable=False)
    severity = Column(String(50), default="MODERATE")
    match_type = Column(String(50), default="original") # "original", "auto_duplicate", "confirmed_duplicate", "manual_link"
    similarity_score = Column(Float, nullable=True)
    distance_meters = Column(Float, nullable=True)
    review_status = Column(String(50), default="approved") # "approved", "pending_review", "rejected"
    reviewed_by_user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    reviewed_at = Column(DateTime, nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    hazard = relationship("Hazard", back_populates="observations", foreign_keys=[hazard_id])
    user = relationship("User", foreign_keys=[user_id])
    reviewer = relationship("User", foreign_keys=[reviewed_by_user_id])
    submission = relationship("Submission", foreign_keys=[submission_id])

class PasswordReset(Base):
    __tablename__ = "password_resets"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    email = Column(String(255), index=True, nullable=False)
    otp_hash = Column(String(255), nullable=False)
    reset_token_hash = Column(String(255), nullable=True, index=True)
    attempts = Column(Integer, default=0, nullable=False)
    max_attempts = Column(Integer, default=5, nullable=False)
    is_verified = Column(Boolean, default=False, nullable=False)
    is_used = Column(Boolean, default=False, nullable=False)
    expires_at = Column(DateTime, nullable=False)
    reset_token_expires_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    user = relationship("User", backref="password_resets")

class EmailVerificationToken(Base):
    __tablename__ = "email_verification_tokens"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    token_hash = Column(String(255), nullable=False, index=True)
    is_used = Column(Boolean, default=False, nullable=False)
    expires_at = Column(DateTime, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    user = relationship("User", back_populates="verification_tokens")

class LoginAttempt(Base):
    __tablename__ = "login_attempts"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), nullable=False, index=True)
    ip_address = Column(String(100), nullable=True)
    attempted_at = Column(DateTime, default=datetime.utcnow, nullable=False, index=True)
    is_successful = Column(Boolean, default=False, nullable=False)

# Ensure tables and columns exist
try:
    Base.metadata.create_all(bind=engine)
    with engine.connect() as conn:
        conn.execute(text("ALTER TABLE hazards ADD COLUMN IF NOT EXISTS user_id INTEGER;"))
        conn.execute(text("ALTER TABLE hazards ADD COLUMN IF NOT EXISTS submission_id INTEGER;"))
        conn.execute(text("ALTER TABLE hazards ADD COLUMN IF NOT EXISTS severity VARCHAR(50) DEFAULT 'MODERATE';"))
        conn.execute(text("ALTER TABLE hazards ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'detected';"))
        conn.execute(text("ALTER TABLE hazards ADD COLUMN IF NOT EXISTS road_name VARCHAR(255);"))
        conn.execute(text("ALTER TABLE hazards ADD COLUMN IF NOT EXISTS canonical_hazard_id INTEGER;"))
        conn.execute(text("ALTER TABLE hazards ADD COLUMN IF NOT EXISTS observation_count INTEGER DEFAULT 1;"))
        conn.execute(text("ALTER TABLE hazards ADD COLUMN IF NOT EXISTS crop_path VARCHAR(500);"))
        conn.execute(text("ALTER TABLE hazards ADD COLUMN IF NOT EXISTS perceptual_hash VARCHAR(64);"))
        conn.execute(text("ALTER TABLE hazards ADD COLUMN IF NOT EXISTS feature_vector TEXT;"))
        conn.execute(text("ALTER TABLE hazards ADD COLUMN IF NOT EXISTS last_reported_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;"))
        conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMP;"))
        conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMP;"))
        conn.execute(text("UPDATE users SET email_verified_at = created_at WHERE email_verified_at IS NULL AND email IN ('surveyor@hazardx.org', 'contributor1@hazardx.org');"))
        conn.execute(text("UPDATE hazards SET image_path = REPLACE(image_path, '\\\\', '/') WHERE image_path LIKE '%\\\\%';"))
        conn.execute(text("UPDATE submissions SET image_path = REPLACE(image_path, '\\\\', '/') WHERE image_path LIKE '%\\\\%';"))
        conn.commit()
except Exception as e:
    import logging
    logging.getLogger(__name__).warning(f"Database table verification deferred: {e}")