"""
HazardX - Password Reset & Email OTP Verification Comprehensive Test Suite
Validates all security constraints, PostgreSQL persistence, rate limits, attempt limits,
token single-use validity, and email provider failure handling.
"""

import os
import sys
import secrets
import hashlib
from datetime import datetime, timedelta
from unittest.mock import patch

from fastapi.testclient import TestClient
from main import app
from database import SessionLocal, User, PasswordReset
from auth import hash_password, verify_password
import email_service

client = TestClient(app)

def run_tests():
    print("=" * 70)
    print("STARTING HAZARDX FORGOT PASSWORD & EMAIL OTP TEST SUITE")
    print("=" * 70)

    # Setup a dedicated test user in PostgreSQL
    db = SessionLocal()
    test_email = "otp_tester@hazardx.org"
    initial_password = "InitialPass#2026"
    new_password = "UpdatedSecurePassword#99"

    try:
        existing_user = db.query(User).filter(User.email == test_email).first()
        if existing_user:
            existing_user.hashed_password = hash_password(initial_password)
            db.commit()
            test_user = existing_user
        else:
            test_user = User(
                email=test_email,
                display_name="QA Automated Tester",
                hashed_password=hash_password(initial_password),
                role="contributor",
                created_at=datetime.utcnow()
            )
            db.add(test_user)
            db.commit()
            db.refresh(test_user)

        # Clear any prior reset tokens for test user
        db.query(PasswordReset).filter(PasswordReset.email == test_email).delete()
        db.commit()
    finally:
        db.close()

    # -------------------------------------------------------------
    # 1. Test Email Service Status Endpoint
    # -------------------------------------------------------------
    print("\n[TEST 1] Email Service Status Endpoint")
    res = client.get("/auth/email-service-status")
    assert res.status_code == 200, f"Expected 200, got {res.status_code}"
    data = res.json()
    assert "configured" in data
    assert data["provider"] == "Resend"
    print("  PASS: Email service status reported successfully:", data)

    # -------------------------------------------------------------
    # 2. Test Invalid Email Inputs
    # -------------------------------------------------------------
    print("\n[TEST 2] Invalid Email Input Handling")
    invalid_emails = ["", "   ", "not-an-email", "missingat.com", "spaces in@email.com"]
    for bad_email in invalid_emails:
        res = client.post("/auth/password-reset/request", json={"email": bad_email})
        assert res.status_code == 400, f"Expected 400 for '{bad_email}', got {res.status_code}"
    print(f"  PASS: All {len(invalid_emails)} malformed email patterns correctly rejected with HTTP 400.")

    # -------------------------------------------------------------
    # 3. Test Email Provider Unconfigured Failure
    # -------------------------------------------------------------
    print("\n[TEST 3] Email Provider Missing Configuration Handling")
    with patch.dict(os.environ, {"RESEND_API_KEY": ""}, clear=False):
        res = client.post("/auth/password-reset/request", json={"email": test_email})
        assert res.status_code == 503, f"Expected 503 when RESEND_API_KEY is unset, got {res.status_code}"
        assert "RESEND_API_KEY" in res.json().get("detail", "")
        print("  PASS: Unconfigured email provider correctly returns HTTP 503 with configuration advisory.")

    # -------------------------------------------------------------
    # 4. Test Email Provider Delivery Failure Handling
    # -------------------------------------------------------------
    print("\n[TEST 4] Email Provider Network / API Failure Handling")
    with patch("main.is_email_configured", return_value=True):
        with patch("main.send_password_reset_otp", side_effect=email_service.EmailDeliveryError("Simulated Resend API timeout")):
            res = client.post("/auth/password-reset/request", json={"email": test_email})
            assert res.status_code == 502, f"Expected 502 for provider delivery error, got {res.status_code}"
            assert "Email delivery failed" in res.json().get("detail", "")
            print("  PASS: Email provider delivery failure cleanly handled with HTTP 502 without crashing.")

    # -------------------------------------------------------------
    # 5. Test Generic Response for Unregistered Email
    # -------------------------------------------------------------
    print("\n[TEST 5] Generic Response for Unregistered Email (Account Enumeration Prevention)")
    with patch("main.is_email_configured", return_value=True):
        with patch("main.send_password_reset_otp") as mock_send:
            ghost_email = f"ghost_{secrets.token_hex(4)}@hazardx.org"
            res = client.post("/auth/password-reset/request", json={"email": ghost_email})
            assert res.status_code == 200, f"Expected 200, got {res.status_code}"
            body = res.json()
            assert "If that email address is in our system" in body["message"]
            assert mock_send.call_count == 0, "No email should be dispatched for unregistered account"
            
            # Verify no DB record was written for unregistered email
            db = SessionLocal()
            unreg_count = db.query(PasswordReset).filter(PasswordReset.email == ghost_email).count()
            db.close()
            assert unreg_count == 0, "No reset record should be stored for unregistered email"
            print("  PASS: Unregistered email returns generic response without sending email or leaking user existence.")

    # -------------------------------------------------------------
    # 6. Test OTP Generation, Hashing & Storage in PostgreSQL
    # -------------------------------------------------------------
    print("\n[TEST 6] Valid Reset Request & Secure DB Persistence")
    captured_otp = None
    def mock_delivery(to_email, otp_code, display_name=""):
        nonlocal captured_otp
        captured_otp = otp_code
        return {"id": "resend_msg_test_123"}

    # Clean prior records
    db = SessionLocal()
    db.query(PasswordReset).filter(PasswordReset.email == test_email).delete()
    db.commit()
    db.close()

    with patch("main.is_email_configured", return_value=True):
        with patch("main.send_password_reset_otp", side_effect=mock_delivery):
            res = client.post("/auth/password-reset/request", json={"email": test_email})
            assert res.status_code == 200
            assert captured_otp is not None
            assert len(captured_otp) == 6 and captured_otp.isdigit()
            
            # Verify in PostgreSQL
            db = SessionLocal()
            record = db.query(PasswordReset).filter(PasswordReset.email == test_email, PasswordReset.is_used == False).first()
            assert record is not None, "PasswordReset row must exist in PostgreSQL"
            # Verify OTP is hashed with bcrypt, NOT stored plaintext
            assert record.otp_hash != captured_otp, "OTP must not be plaintext in DB"
            assert verify_password(captured_otp, record.otp_hash) is True, "Bcrypt hash must verify against OTP"
            assert record.attempts == 0
            assert record.max_attempts == 5
            assert record.is_verified is False
            assert record.is_used is False
            assert record.expires_at > datetime.utcnow()
            db.close()
            print(f"  PASS: 6-digit cryptographic OTP generated, hashed via bcrypt, and persisted in PostgreSQL. (OTP: {captured_otp})")

    # -------------------------------------------------------------
    # 7. Test Rate Limiting / Resend Throttling (60s Cooldown)
    # -------------------------------------------------------------
    print("\n[TEST 7] Resend Throttling / Rate Limiting (60-second Cooldown)")
    with patch("main.is_email_configured", return_value=True):
        res = client.post("/auth/password-reset/request", json={"email": test_email})
        assert res.status_code == 429, f"Expected 429 Too Many Requests, got {res.status_code}"
        assert "recently sent" in res.json().get("detail", "")
        print("  PASS: Immediate second reset request throttled with HTTP 429.")

    # -------------------------------------------------------------
    # 8. Test Incorrect Verification Codes & Attempt Limits
    # -------------------------------------------------------------
    print("\n[TEST 8] Incorrect Verification Codes & Attempt Limit Invalidation")
    # Wrong code attempts 1 through 4
    for i in range(1, 5):
        res = client.post("/auth/password-reset/verify", json={"email": test_email, "otp": "000000"})
        assert res.status_code == 400
        expected_remaining = 5 - i
        assert f"{expected_remaining} attempt" in res.json().get("detail", "")
    
    # 5th wrong attempt should invalidate the code
    res = client.post("/auth/password-reset/verify", json={"email": test_email, "otp": "000000"})
    assert res.status_code == 400
    assert "Maximum attempts exceeded" in res.json().get("detail", "")

    # Verify record in DB is now marked is_used = True
    db = SessionLocal()
    record = db.query(PasswordReset).filter(PasswordReset.email == test_email).order_by(PasswordReset.created_at.desc()).first()
    assert record.is_used is True, "Record must be invalidated after 5 failed attempts"
    db.close()
    print("  PASS: Failed attempt counter tracked; after 5 failed attempts, OTP code is permanently invalidated.")

    # -------------------------------------------------------------
    # 9. Test Expired OTP Codes
    # -------------------------------------------------------------
    print("\n[TEST 9] Expired Code Rejection")
    db = SessionLocal()
    expired_code = "777888"
    user_id = db.query(User).filter(User.email == test_email).first().id
    expired_record = PasswordReset(
        user_id=user_id,
        email=test_email,
        otp_hash=hash_password(expired_code),
        attempts=0,
        max_attempts=5,
        is_verified=False,
        is_used=False,
        expires_at=datetime.utcnow() - timedelta(minutes=5),
        created_at=datetime.utcnow() - timedelta(minutes=15)
    )
    db.add(expired_record)
    db.commit()
    db.close()

    res = client.post("/auth/password-reset/verify", json={"email": test_email, "otp": expired_code})
    assert res.status_code == 400
    assert "expired" in res.json().get("detail", "").lower()
    print("  PASS: Expired verification code properly rejected with HTTP 400.")

    # -------------------------------------------------------------
    # 10. Test Successful OTP Verification & Single-Use Reset Token
    # -------------------------------------------------------------
    print("\n[TEST 10] Successful Verification & Reset Token Issuance")
    valid_code = "123456"
    db = SessionLocal()
    # Invalidate all prior records
    db.query(PasswordReset).filter(PasswordReset.email == test_email).update({"is_used": True})
    active_record = PasswordReset(
        user_id=user_id,
        email=test_email,
        otp_hash=hash_password(valid_code),
        attempts=0,
        max_attempts=5,
        is_verified=False,
        is_used=False,
        expires_at=datetime.utcnow() + timedelta(minutes=10),
        created_at=datetime.utcnow()
    )
    db.add(active_record)
    db.commit()
    db.refresh(active_record)
    active_record_id = active_record.id
    db.close()

    res = client.post("/auth/password-reset/verify", json={"email": test_email, "otp": valid_code})
    assert res.status_code == 200, f"Expected 200, got {res.status_code}: {res.text}"
    verify_data = res.json()
    assert "reset_token" in verify_data
    reset_token = verify_data["reset_token"]
    assert len(reset_token) >= 32

    # Verify in PostgreSQL that reset_token_hash is stored as SHA-256
    db = SessionLocal()
    updated_rec = db.query(PasswordReset).filter(PasswordReset.id == active_record_id).first()
    assert updated_rec.is_verified is True
    assert updated_rec.reset_token_hash == hashlib.sha256(reset_token.encode("utf-8")).hexdigest()
    assert updated_rec.reset_token_expires_at > datetime.utcnow()
    db.close()
    print("  PASS: Correct code verified. Reset authorization token issued and hashed in PostgreSQL.")

    # -------------------------------------------------------------
    # 11. Test Reused OTP Code
    # -------------------------------------------------------------
    print("\n[TEST 11] Reused OTP Code Rejection")
    res = client.post("/auth/password-reset/verify", json={"email": test_email, "otp": valid_code})
    assert res.status_code == 400
    print("  PASS: Re-submitting an already-verified OTP code is rejected.")

    # -------------------------------------------------------------
    # 12. Test Password Reset with Invalid / Forged Reset Token
    # -------------------------------------------------------------
    print("\n[TEST 12] Forged / Bogus Reset Token Rejection")
    bogus_token = "bogus_fake_unauthorized_token_xyz"
    res = client.post("/auth/password-reset/reset", json={
        "email": test_email,
        "reset_token": bogus_token,
        "new_password": new_password
    })
    assert res.status_code == 400
    assert "Invalid or expired reset session" in res.json().get("detail", "")
    print("  PASS: Forged or unverified reset tokens are strictly rejected.")

    # -------------------------------------------------------------
    # 13. Test Password Complexity Validation
    # -------------------------------------------------------------
    print("\n[TEST 13] Password Length Validation (< 12 chars)")
    res = client.post("/auth/password-reset/reset", json={
        "email": test_email,
        "reset_token": reset_token,
        "new_password": "123"
    })
    assert res.status_code == 400
    assert "at least 12 characters" in res.json().get("detail", "")
    print("  PASS: Weak/short passwords rejected.")

    # -------------------------------------------------------------
    # 14. Test Successful Password Reset & Persistence in PostgreSQL
    # -------------------------------------------------------------
    print("\n[TEST 14] Successful Password Reset Execution & Database Persistence")
    with patch("main.send_password_changed_confirmation") as mock_confirm:
        res = client.post("/auth/password-reset/reset", json={
            "email": test_email,
            "reset_token": reset_token,
            "new_password": new_password
        })
        assert res.status_code == 200, f"Expected 200, got {res.status_code}: {res.text}"
        assert "successfully reset" in res.json().get("message", "")
        assert mock_confirm.call_count == 1, "Confirmation email must be sent upon password reset"

        # Verify in PostgreSQL
        db = SessionLocal()
        user_check = db.query(User).filter(User.email == test_email).first()
        assert verify_password(new_password, user_check.hashed_password) is True, "User password hash in DB must match new password"
        assert verify_password(initial_password, user_check.hashed_password) is False, "Old password must NOT verify"
        
        # Verify reset record is marked used
        rec_check = db.query(PasswordReset).filter(PasswordReset.id == active_record_id).first()
        assert rec_check.is_used is True, "Reset record must be marked is_used = True"
        db.close()
        print("  PASS: Password successfully updated in PostgreSQL; confirmation email dispatched; reset session finalized.")

    # -------------------------------------------------------------
    # 15. Test Reused Reset Token
    # -------------------------------------------------------------
    print("\n[TEST 15] Reused Reset Token Rejection")
    res = client.post("/auth/password-reset/reset", json={
        "email": test_email,
        "reset_token": reset_token,
        "new_password": "AnotherPassword#2026"
    })
    assert res.status_code == 400
    assert "Invalid or expired reset session" in res.json().get("detail", "")
    print("  PASS: Reused reset authorization token rejected.")

    # -------------------------------------------------------------
    # 16. Test Login With New Password & Rejection of Old Password
    # -------------------------------------------------------------
    print("\n[TEST 16] Authentication Verification: Old Password Rejection & New Password Login")
    # Old password must fail
    res_old = client.post("/auth/login", json={
        "email": test_email,
        "password": initial_password
    })
    assert res_old.status_code == 401, f"Old password should fail with 401, got {res_old.status_code}"
    print("  PASS: Old password rejected with HTTP 401.")

    # New password must succeed
    res_new = client.post("/auth/login", json={
        "email": test_email,
        "password": new_password
    })
    assert res_new.status_code == 200, f"New password should login successfully, got {res_new.status_code}"
    new_auth_data = res_new.json()
    assert "token" in new_auth_data
    assert new_auth_data["user"]["email"] == test_email
    print("  PASS: Login with new password succeeded with valid JWT access token.")

    # -------------------------------------------------------------
    # Clean up QA test user
    # -------------------------------------------------------------
    db = SessionLocal()
    db.query(PasswordReset).filter(PasswordReset.email == test_email).delete()
    db.query(User).filter(User.email == test_email).delete()
    db.commit()
    db.close()

    print("\n" + "=" * 70)
    print("ALL 16 PASSWORD RESET & EMAIL OTP TESTS PASSED PERFECTLY!")
    print("=" * 70)

if __name__ == "__main__":
    run_tests()
