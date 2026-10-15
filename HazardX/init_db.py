from sqlalchemy import create_engine, Column, Integer, String, Float, DateTime, ForeignKey, Text, Boolean, text
from sqlalchemy.orm import declarative_base, sessionmaker, relationship
from datetime import datetime
import os

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://postgres:8008@localhost:5432/hazardx")
engine = create_engine(DATABASE_URL)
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

    submissions = relationship("Submission", back_populates="user", cascade="all, delete-orphan")
    hazards = relationship("Hazard", back_populates="user")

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
    hazard_type = Column(String, nullable=False)
    confidence = Column(Float, nullable=False)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    reported_at = Column(DateTime, default=datetime.utcnow)
    image_path = Column(String, nullable=True)

    user_id = Column(Integer, ForeignKey("users.id"), nullable=True, index=True)
    submission_id = Column(Integer, ForeignKey("submissions.id"), nullable=True)
    severity = Column(String(50), default="MODERATE")
    status = Column(String(50), default="detected")
    road_name = Column(String(255), nullable=True)

    user = relationship("User", back_populates="hazards")
    submission = relationship("Submission", back_populates="hazards")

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

def migrate():
    print("Creating new tables (users, submissions, password_resets, email_verification_tokens, login_attempts) if not present...")
    Base.metadata.create_all(bind=engine)
    print("Ensuring columns exist on hazards and users table...")
    with engine.connect() as conn:
        conn.execute(text("ALTER TABLE hazards ADD COLUMN IF NOT EXISTS user_id INTEGER;"))
        conn.execute(text("ALTER TABLE hazards ADD COLUMN IF NOT EXISTS submission_id INTEGER;"))
        conn.execute(text("ALTER TABLE hazards ADD COLUMN IF NOT EXISTS severity VARCHAR(50) DEFAULT 'MODERATE';"))
        conn.execute(text("ALTER TABLE hazards ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'detected';"))
        conn.execute(text("ALTER TABLE hazards ADD COLUMN IF NOT EXISTS road_name VARCHAR(255);"))
        conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMP;"))
        conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMP;"))
        conn.execute(text("UPDATE users SET email_verified_at = created_at WHERE email_verified_at IS NULL AND email IN ('surveyor@hazardx.org', 'contributor1@hazardx.org');"))
        conn.commit()
    print("Migration completed successfully!")

if __name__ == "__main__":
    migrate()
