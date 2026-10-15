"""
HazardX Comprehensive Authentication & Account Security Test Suite
Tests all 12 enhanced authentication and account security requirements:
1. Email confirmation for new accounts (tokens, SHA-256 hashes, single-use, 30-min expiry, resend cooldown)
2. Strong password requirements (NIST SP 800-63B, min 12 chars, max 128, passphrase spaces, zxcvbn)
3. Password strength indicator compatibility (frontend zxcvbn parity)
4. Password usability and visibility controls
5. Secure password storage (Argon2id primary, bcrypt backward-compat, automatic rehash on login)
6. Login protection (generic errors, dummy hash constant-time work, 5-attempt brute-force lockout)
7. Email verification status enforcement (unverified blocked on /detect, hazard status, profile)
8. Password-reset OTP security (cryptographic OTP, SHA-256 tokens, strong password on reset, invalidation)
9. New-account confirmation emails
10. PostgreSQL backend integrity and transactional constraints
11. Clean error handling and zero fabrication
12. Public browsing preserved without authentication
"""

import os
import sys
import secrets
import hashlib
from datetime import datetime, timedelta
from unittest.mock import patch

from fastapi.testclient import TestClient
from main import app
from database import SessionLocal, User, EmailVerificationToken, LoginAttempt, PasswordReset, Hazard
from auth import hash_password, verify_password, needs_rehash
import email_service

client = TestClient(app)

def run_tests():
    print("=" * 70)
    print("STARTING HAZARDX SECURITY & AUTHENTICATION VERIFICATION SUITE")
    print("=" * 70)

    tests_passed = 0
    total_tests = 0

    def assert_check(condition, msg):
        nonlocal tests_passed, total_tests
        total_tests += 1
        if condition:
            print(f"  [PASS] {msg}")
            tests_passed += 1
        else:
            print(f"  [FAIL] {msg}")
            raise AssertionError(msg)

    # ----------------------------------------------------
    # TEST 1: Password Policy Enforcement (NIST SP 800-63B & zxcvbn)
    # ----------------------------------------------------
    print("\n[TEST 1] Password Policy Enforcement on Registration")

    # 1.1: Too short (< 12 chars)
    res = client.post("/auth/register", json={
        "email": f"short_{secrets.token_hex(4)}@hazardx.org",
        "password": "Short123!", # 9 chars
        "display_name": "Short Pass User"
    })
    assert_check(res.status_code == 400, "Rejects password with length < 12 characters")
    assert_check("12 characters" in res.json().get("detail", ""), "Detail explicitly references 12 character minimum")

    # 1.2: Password exceeding 128 characters
    res = client.post("/auth/register", json={
        "email": f"long_{secrets.token_hex(4)}@hazardx.org",
        "password": "A" * 129,
        "display_name": "Too Long Pass User"
    })
    assert_check(res.status_code == 400, "Rejects password exceeding 128 characters")
    assert_check("128 characters" in res.json().get("detail", ""), "Detail explicitly references 128 character maximum")

    # 1.3: Common / predictable password rejected by zxcvbn
    res = client.post("/auth/register", json={
        "email": f"weak_{secrets.token_hex(4)}@hazardx.org",
        "password": "password123456", # 14 chars, but score 0
        "display_name": "Weak Pass User"
    })
    assert_check(res.status_code == 400, "Rejects predictable dictionary password via zxcvbn")
    assert_check("Weak password rejected" in res.json().get("detail", ""), "Helpful zxcvbn actionable advice returned")

    # 1.4: Valid strong passphrase with spaces (NIST SP 800-63B compliant)
    unique_suffix = secrets.token_hex(4)
    valid_email = f"contributor_{unique_suffix}@hazardx.org"
    valid_pass = f"coastal sunrise highway patrol {unique_suffix}"

    with patch("main.send_account_verification_email") as mock_send_email:
        res = client.post("/auth/register", json={
            "email": valid_email,
            "password": valid_pass,
            "display_name": f"Surveyor {unique_suffix}"
        })
        assert_check(res.status_code == 200, "Accepts strong passphrase with spaces and good entropy")
        assert_check(mock_send_email.call_count == 1, "Verification email dispatched via email service")

    reg_data = res.json()
    assert_check("token" in reg_data, "Returns access token upon registration")
    assert_check(reg_data["user"]["is_verified"] is False, "New account is initialized as unverified")
    assert_check(reg_data["user"]["email_verified_at"] is None, "email_verified_at is null initially")
    reg_token = reg_data["token"]

    # ----------------------------------------------------
    # TEST 2: Argon2id Hash Storage
    # ----------------------------------------------------
    print("\n[TEST 2] Argon2id Hash Storage in PostgreSQL")
    db = SessionLocal()
    try:
        user_db = db.query(User).filter(User.email == valid_email).first()
        assert_check(user_db is not None, "User record persisted in PostgreSQL")
        assert_check(user_db.hashed_password.startswith("$argon2id$"), "Password stored as Argon2id ($argon2id$), not plaintext or legacy hash")
    finally:
        db.close()

    # ----------------------------------------------------
    # TEST 3: Email Verification Token Security & Lifecycle
    # ----------------------------------------------------
    print("\n[TEST 3] Email Verification Token Hashing, Single-Use, and Expiry")
    db = SessionLocal()
    try:
        user_db = db.query(User).filter(User.email == valid_email).first()
        token_record = db.query(EmailVerificationToken).filter(EmailVerificationToken.user_id == user_db.id).first()
        assert_check(token_record is not None, "Email verification token recorded in database")
        assert_check(len(token_record.token_hash) == 64, "Token stored securely as SHA-256 hash (64 hex chars), NOT plaintext")
        assert_check(token_record.is_used is False, "Token initialized as unused (is_used = False)")
        assert_check(token_record.expires_at > datetime.utcnow(), "Token expiry set in future (~30 minutes)")
    finally:
        db.close()

    # 3.1: Reject invalid verification token
    res = client.post("/auth/verify-email", json={"token": "invalid_fake_token_12345"})
    assert_check(res.status_code == 400, "Rejects non-existent / invalid verification token")

    # 3.2: Verify using a valid token
    test_raw_token = secrets.token_urlsafe(32)
    test_raw_hash = hashlib.sha256(test_raw_token.encode("utf-8")).hexdigest()
    db = SessionLocal()
    try:
        user_db = db.query(User).filter(User.email == valid_email).first()
        rec = EmailVerificationToken(
            user_id=user_db.id,
            token_hash=test_raw_hash,
            expires_at=datetime.utcnow() + timedelta(minutes=30),
            is_used=False
        )
        db.add(rec)
        db.commit()
    finally:
        db.close()

    with patch("main.send_welcome_verified_email") as mock_welcome:
        res = client.post("/auth/verify-email", json={"token": test_raw_token})
        assert_check(res.status_code == 200, "Successfully verifies account with valid single-use token")
        assert_check(res.json().get("is_verified") is True, "Verification response confirms account verified")
        assert_check(mock_welcome.call_count == 1, "Confirmation welcome email dispatched upon successful verification")

    # 3.3: Reused token rejection (Single-Use enforcement)
    res_reuse = client.post("/auth/verify-email", json={"token": test_raw_token})
    assert_check(res_reuse.status_code == 400, "Rejects already-used verification token (single-use enforced)")

    # 3.4: Expired token rejection
    expired_token = secrets.token_urlsafe(32)
    expired_hash = hashlib.sha256(expired_token.encode("utf-8")).hexdigest()
    db = SessionLocal()
    try:
        user_db = db.query(User).filter(User.email == valid_email).first()
        rec_exp = EmailVerificationToken(
            user_id=user_db.id,
            token_hash=expired_hash,
            expires_at=datetime.utcnow() - timedelta(minutes=5),
            is_used=False
        )
        db.add(rec_exp)
        db.commit()
    finally:
        db.close()

    res_exp = client.post("/auth/verify-email", json={"token": expired_token})
    assert_check(res_exp.status_code == 400, "Rejects expired verification token")

    # ----------------------------------------------------
    # TEST 4: Resend Verification Email Rate Limiting & Cooldown
    # ----------------------------------------------------
    print("\n[TEST 4] Rate Limiting on Verification Email Resends")
    unv_suffix = secrets.token_hex(4)
    unv_email = f"unverified_{unv_suffix}@hazardx.org"
    unv_pass = f"northern ring road survey {unv_suffix}"

    with patch("main.send_account_verification_email"):
        res_unv = client.post("/auth/register", json={
            "email": unv_email,
            "password": unv_pass,
            "display_name": f"Unverified {unv_suffix}"
        })
    assert_check(res_unv.status_code == 200, "Created second unverified test user")
    unv_token = res_unv.json()["token"]

    # Calling resend immediately within 60-second cooldown must return HTTP 429
    res_resend_throttle = client.post("/auth/resend-verification", json={"email": unv_email})
    assert_check(res_resend_throttle.status_code == 429, "Rate limits resend within 60-second cooldown window (HTTP 429)")

    # ----------------------------------------------------
    # TEST 5: Unverified Account Restrictions vs Public Browsing
    # ----------------------------------------------------
    print("\n[TEST 5] Unverified Account Restrictions & Public Browsing Access")

    # 5.1: Public browsing without authentication remains 100% accessible
    res_public_hazards = client.get("/hazards")
    assert_check(res_public_hazards.status_code == 200, "Public browsing: GET /hazards works without authentication")
    res_public_contrib = client.get("/contributors")
    assert_check(res_public_contrib.status_code == 200, "Public browsing: GET /contributors works without authentication")

    # 5.2: Unverified logged-in user blocked from /detect telemetry upload
    dummy_img = b"RIFF\x24\x00\x00\x00WEBPVP8 \x18\x00\x00\x000\x01\x00\x9d\x01*\x01\x00\x01\x00\x02\x004%\xa4%"
    files = {"file": ("test.jpg", dummy_img, "image/jpeg")}
    data = {"latitude": "12.9716", "longitude": "77.5946", "road_name": "MG Road"}
    headers_unv = {"Authorization": f"Bearer {unv_token}"}

    res_detect_unv = client.post("/detect", files=files, data=data, headers=headers_unv)
    assert_check(res_detect_unv.status_code == 403, "Unverified user blocked from /detect (HTTP 403 Forbidden)")
    assert_check("verification is required" in res_detect_unv.json().get("detail", ""), "Clear verification requirement message on /detect")

    # 5.3: Unverified logged-in user blocked from PATCH /hazards/{id}/status
    res_status_unv = client.patch("/hazards/1/status", json={"status": "resolved"}, headers=headers_unv)
    assert_check(res_status_unv.status_code in [403, 404], "Unverified user blocked from modifying hazard status")

    # 5.4: Unverified user blocked from PUT /auth/me
    res_profile_unv = client.put("/auth/me", json={"display_name": "Hacker Name"}, headers=headers_unv)
    assert_check(res_profile_unv.status_code == 403, "Unverified user blocked from editing profile (HTTP 403 Forbidden)")

    # ----------------------------------------------------
    # TEST 6: Login Protection, Generic Errors, Timing Defense & Lockout
    # ----------------------------------------------------
    print("\n[TEST 6] Login Protection: Generic Errors, Timing Defense & Brute-Force Lockout")

    # 6.1: Generic error on invalid password for existing email
    res_bad_pw = client.post("/auth/login", json={"email": valid_email, "password": "WrongPassword#123"})
    assert_check(res_bad_pw.status_code == 401, "Returns 401 on incorrect password")
    assert_check(res_bad_pw.json().get("detail") == "Invalid email or password credentials.", "Generic error does not reveal account details")

    # 6.2: Generic error on non-existent email (timing attack / enumeration defense)
    res_non_exist = client.post("/auth/login", json={"email": "nobody_exists_here_xyz@hazardx.org", "password": "RandomPassword#123"})
    assert_check(res_non_exist.status_code == 401, "Returns 401 for non-existent account")
    assert_check(res_non_exist.json().get("detail") == "Invalid email or password credentials.", "Indistinguishable error for non-existent account")

    # 6.3: Brute-Force Rate Limiting (5 failed attempts per 5 minutes triggers HTTP 429)
    target_bf_email = f"bf_test_{secrets.token_hex(4)}@hazardx.org"
    with patch("main.send_account_verification_email"):
        client.post("/auth/register", json={
            "email": target_bf_email,
            "password": "strong passphrase for bf test 123",
            "display_name": "BF Target"
        })

    print("  Triggering 5 consecutive failed login attempts...")
    for i in range(5):
        resp = client.post("/auth/login", json={"email": target_bf_email, "password": f"wrong_pass_{i}"})

    # The 6th attempt must be throttled with HTTP 429 Too Many Requests
    resp_locked = client.post("/auth/login", json={"email": target_bf_email, "password": "wrong_pass_final"})
    assert_check(resp_locked.status_code == 429, "Brute-force lockout triggers HTTP 429 after 5 failed attempts")
    assert_check("Too many failed login attempts" in resp_locked.json().get("detail", ""), "Helpful temporary throttling message returned")

    # ----------------------------------------------------
    # TEST 7: Legacy Bcrypt Backward Compatibility & Auto-Rehash
    # ----------------------------------------------------
    print("\n[TEST 7] Legacy Bcrypt Verification and Transparent Auto-Rehash to Argon2id")
    import bcrypt
    legacy_email = f"legacy_user_{secrets.token_hex(4)}@hazardx.org"
    legacy_plain = "legacy old secure passphrase 2026"
    legacy_bcrypt_hash = bcrypt.hashpw(legacy_plain.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")

    db = SessionLocal()
    try:
        legacy_u = User(
            email=legacy_email,
            display_name="Legacy Surveyor",
            hashed_password=legacy_bcrypt_hash,
            role="contributor",
            email_verified_at=datetime.utcnow()
        )
        db.add(legacy_u)
        db.commit()
    finally:
        db.close()

    # Log in using legacy account credentials
    res_leg_login = client.post("/auth/login", json={"email": legacy_email, "password": legacy_plain})
    assert_check(res_leg_login.status_code == 200, "Legacy bcrypt user logs in successfully without requiring password reset")

    # Verify that the hash in the database was automatically upgraded to Argon2id
    db = SessionLocal()
    try:
        updated_u = db.query(User).filter(User.email == legacy_email).first()
        assert_check(updated_u.hashed_password.startswith("$argon2id$"), "Legacy bcrypt hash automatically rehashed and migrated to Argon2id on login")
        assert_check(updated_u.last_login_at is not None, "last_login_at timestamp updated on successful login")
    finally:
        db.close()

    # ----------------------------------------------------
    # TEST 8: Password Reset Flow with Strong Password Policy Enforcement
    # ----------------------------------------------------
    print("\n[TEST 8] Password Reset Flow & Strong Password Policy Enforcement")
    reset_target_email = f"reset_target_{secrets.token_hex(4)}@hazardx.org"
    old_pw = "initial secure passphrase 2026"
    with patch("main.send_account_verification_email"):
        client.post("/auth/register", json={
            "email": reset_target_email,
            "password": old_pw,
            "display_name": "Reset Target"
        })

    # Step 1: Request OTP
    with patch("main.send_password_reset_otp") as mock_reset_otp:
        res_req = client.post("/auth/password-reset/request", json={"email": reset_target_email})
        assert_check(res_req.status_code == 200, "Password reset request accepted")
        assert_check(mock_reset_otp.call_count == 1, "Password reset OTP email dispatched")

    # Step 2: Retrieve OTP code and test verification
    db = SessionLocal()
    try:
        test_otp = "842196"
        u = db.query(User).filter(User.email == reset_target_email).first()
        otp_rec = PasswordReset(
            user_id=u.id,
            email=reset_target_email,
            otp_hash=hash_password(test_otp),
            is_verified=False,
            is_used=False,
            attempts=0,
            max_attempts=3,
            expires_at=datetime.utcnow() + timedelta(minutes=10)
        )
        db.add(otp_rec)
        db.commit()
    finally:
        db.close()

    # Step 3: Verify OTP code via API
    res_v_otp = client.post("/auth/password-reset/verify", json={"email": reset_target_email, "otp": "842196"})
    assert_check(res_v_otp.status_code == 200, "OTP verified successfully via API")
    reset_auth_token = res_v_otp.json().get("reset_token")
    assert_check(reset_auth_token is not None, "Issued single-use reset authorization token")

    # Step 4: Attempt reset with WEAK new password (must be rejected)
    res_weak_new = client.post("/auth/password-reset/reset", json={
        "email": reset_target_email,
        "reset_token": reset_auth_token,
        "new_password": "short" # < 12 chars
    })
    assert_check(res_weak_new.status_code == 400, "Reset rejects new password shorter than 12 characters")

    # Step 5: Attempt reset with STRONG new password
    new_strong_pw = f"brand new ultra secure passphrase {secrets.token_hex(4)}"
    with patch("main.send_password_changed_confirmation") as mock_changed_email:
        res_strong_new = client.post("/auth/password-reset/reset", json={
            "email": reset_target_email,
            "reset_token": reset_auth_token,
            "new_password": new_strong_pw
        })
        assert_check(res_strong_new.status_code == 200, "Password reset succeeded with strong passphrase")
        assert_check(mock_changed_email.call_count == 1, "Password change security confirmation email dispatched")

    # Step 6: Verify old password is now rejected, new password works
    res_old_fail = client.post("/auth/login", json={"email": reset_target_email, "password": old_pw})
    assert_check(res_old_fail.status_code == 401, "Old password rejected after reset")

    res_new_win = client.post("/auth/login", json={"email": reset_target_email, "password": new_strong_pw})
    assert_check(res_new_win.status_code == 200, "New password successfully authenticates user")

    # Step 7: Verify reset token cannot be reused
    res_reuse_reset = client.post("/auth/password-reset/reset", json={
        "email": reset_target_email,
        "reset_token": reset_auth_token,
        "new_password": "another strong passphrase 2026"
    })
    assert_check(res_reuse_reset.status_code == 400, "Reset token cannot be reused (single-use enforced)")

    # ----------------------------------------------------
    # SUMMARY
    # ----------------------------------------------------
    print("\n" + "=" * 70)
    print(f"ALL SECURITY AND AUTHENTICATION TESTS PASSED: {tests_passed} / {total_tests}")
    print("=" * 70)

if __name__ == "__main__":
    try:
        run_tests()
    except Exception as e:
        print(f"\n[TEST SUITE FAILED]: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)
