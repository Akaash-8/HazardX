import os
import logging
import requests
from datetime import datetime
from dotenv import load_dotenv

load_dotenv(override=True)

logger = logging.getLogger("hazardx.email")

class EmailServiceError(Exception):
    """Base exception for email service failures."""
    pass

class EmailServiceNotConfiguredError(EmailServiceError):
    """Raised when email service credentials (RESEND_API_KEY) are missing."""
    pass

class EmailDeliveryError(EmailServiceError):
    """Raised when the email provider fails to send the email."""
    pass

def get_resend_api_key() -> str:
    return os.getenv("RESEND_API_KEY", "").strip()

def get_email_from() -> str:
    return os.getenv("EMAIL_FROM", "HazardX Security <onboarding@resend.dev>").strip()

def is_email_configured() -> bool:
    """Check if Resend API key is present in environment."""
    key = get_resend_api_key()
    return bool(key)

def _send_via_resend(payload: dict) -> dict:
    """
    Send an email payload to Resend.
    Attempts using the official resend package first, falling back to direct REST API.
    """
    api_key = get_resend_api_key()
    if not api_key:
        raise EmailServiceNotConfiguredError(
            "Resend API key is not configured. Please set RESEND_API_KEY in backend environment."
        )

    # 1. Try official resend SDK
    try:
        import resend
        resend.api_key = api_key
        response = resend.Emails.send(payload)
        logger.info(f"Email successfully sent via Resend SDK to {payload.get('to')}: {response}")
        return response
    except ImportError:
        logger.debug("resend SDK not available, falling back to Resend REST API")
    except Exception as e:
        error_msg = str(e)
        logger.warning(f"Resend SDK invocation failed ({error_msg}), trying direct REST fallback...")

    # 2. Direct HTTP REST fallback to Resend API
    try:
        url = "https://api.resend.com/emails"
        headers = {
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json"
        }
        res = requests.post(url, headers=headers, json=payload, timeout=10)
        if res.status_code not in (200, 201):
            err_data = res.json() if res.headers.get("content-type", "").startswith("application/json") else {}
            err_detail = err_data.get("message") or res.text or f"HTTP {res.status_code}"
            logger.error(f"Resend REST API returned error {res.status_code}: {err_detail}")
            raise EmailDeliveryError(f"Resend API delivery failed: {err_detail}")
        data = res.json()
        logger.info(f"Email successfully sent via Resend REST API to {payload.get('to')}: {data}")
        return data
    except requests.RequestException as e:
        logger.error(f"Network error connecting to Resend API: {e}")
        raise EmailDeliveryError(f"Connection to email service failed: {str(e)}")

def send_password_reset_otp(to_email: str, otp_code: str, display_name: str = "") -> dict:
    """
    Send a 6-digit password reset OTP email using Resend.
    Raises EmailServiceNotConfiguredError if RESEND_API_KEY is not set.
    Raises EmailDeliveryError if sending fails.
    """
    greeting_name = display_name.strip() if display_name else "Road Surveyor / Contributor"
    subject = "HazardX - Password Reset Verification Code"
    from_address = get_email_from()

    html_content = f"""
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>HazardX Verification Code</title>
      <style>
        body {{
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
          background-color: #f1f5f9;
          margin: 0;
          padding: 32px 16px;
          color: #1e293b;
        }}
        .email-container {{
          max-width: 520px;
          margin: 0 auto;
          background-color: #ffffff;
          border-radius: 8px;
          border: 1px solid #e2e8f0;
          box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
          overflow: hidden;
        }}
        .header {{
          background-color: #0f172a;
          padding: 24px;
          text-align: left;
          border-bottom: 3px solid #b45309;
        }}
        .header h1 {{
          margin: 0;
          font-size: 18px;
          color: #f8fafc;
          letter-spacing: -0.02em;
          font-weight: 700;
        }}
        .header p {{
          margin: 4px 0 0 0;
          font-size: 11px;
          color: #94a3b8;
          text-transform: uppercase;
          letter-spacing: 0.08em;
          font-weight: 600;
        }}
        .content {{
          padding: 28px 24px;
        }}
        .greeting {{
          font-size: 15px;
          font-weight: 600;
          color: #0f172a;
          margin-bottom: 12px;
        }}
        .instruction {{
          font-size: 13.5px;
          line-height: 1.6;
          color: #475569;
          margin-bottom: 24px;
        }}
        .otp-card {{
          background-color: #f8fafc;
          border: 2px dashed #cbd5e1;
          border-radius: 8px;
          padding: 20px;
          text-align: center;
          margin: 20px 0;
        }}
        .otp-label {{
          font-size: 11px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.08em;
          color: #64748b;
          margin-bottom: 6px;
        }}
        .otp-code {{
          font-family: 'Courier New', Courier, monospace;
          font-size: 34px;
          font-weight: 700;
          letter-spacing: 10px;
          color: #0f172a;
          padding-left: 10px;
        }}
        .security-note {{
          background-color: #fffbeb;
          border-left: 4px solid #b45309;
          padding: 12px 14px;
          border-radius: 4px;
          margin: 20px 0;
          font-size: 12px;
          line-height: 1.5;
          color: #92400e;
        }}
        .footer {{
          padding: 18px 24px;
          background-color: #f8fafc;
          border-top: 1px solid #e2e8f0;
          font-size: 11px;
          color: #94a3b8;
          line-height: 1.5;
        }}
      </style>
    </head>
    <body>
      <div class="email-container">
        <div class="header">
          <h1>HAZARDX ROAD INTELLIGENCE</h1>
          <p>Security & Contributor Access</p>
        </div>
        <div class="content">
          <div class="greeting">Hello {greeting_name},</div>
          <div class="instruction">
            We received a request to reset the password for your HazardX account (<strong>{to_email}</strong>).
            Enter the one-time verification code below to authorize this password reset:
          </div>

          <div class="otp-card">
            <div class="otp-label">One-Time Verification Code</div>
            <div class="otp-code">{otp_code}</div>
          </div>

          <div class="security-note">
            <strong>Security Notice:</strong> This code is valid for <strong>10 minutes</strong> and can only be used once.
            If you did not initiate this request, your account remains secure and you can safely ignore this email.
          </div>
        </div>
        <div class="footer">
          This is an automated operational notification from HazardX Spatial Telemetry Core.<br>
          @hazardx.org #{otp_code}
        </div>
      </div>
    </body>
    </html>
    """

    plain_text = (
        f"HazardX Road Intelligence - Password Reset Code\n\n"
        f"Hello {greeting_name},\n\n"
        f"Your one-time verification code for {to_email} is: {otp_code}\n\n"
        f"This code will expire in 10 minutes and can only be used once.\n"
        f"If you did not request this, please ignore this email.\n\n"
        f"@hazardx.org #{otp_code}\n"
    )

    payload = {
        "from": from_address,
        "to": [to_email],
        "subject": subject,
        "html": html_content,
        "text": plain_text
    }

    return _send_via_resend(payload)

def send_password_changed_confirmation(to_email: str, display_name: str = "") -> dict:
    """
    Send a security notification that the user's password has been successfully changed.
    """
    if not is_email_configured():
        logger.warning("Email service unconfigured; skipping password change confirmation email.")
        return {}

    greeting_name = display_name.strip() if display_name else "Road Surveyor / Contributor"
    subject = "HazardX - Security Alert: Password Updated"
    from_address = get_email_from()
    change_time = datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S UTC")

    html_content = f"""
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <title>HazardX Password Updated</title>
      <style>
        body {{
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
          background-color: #f1f5f9;
          padding: 32px 16px;
          color: #1e293b;
        }}
        .container {{
          max-width: 520px;
          margin: 0 auto;
          background: #ffffff;
          border-radius: 8px;
          border: 1px solid #e2e8f0;
          overflow: hidden;
        }}
        .header {{
          background: #0f172a;
          padding: 24px;
          border-bottom: 3px solid #16a34a;
        }}
        .header h1 {{
          margin: 0;
          font-size: 18px;
          color: #f8fafc;
        }}
        .content {{
          padding: 24px;
          font-size: 13.5px;
          line-height: 1.6;
          color: #475569;
        }}
        .alert {{
          background-color: #f0fdf4;
          border-left: 4px solid #16a34a;
          padding: 12px;
          color: #166534;
          font-size: 12.5px;
          margin: 16px 0;
          border-radius: 4px;
        }}
        .footer {{
          padding: 16px 24px;
          background: #f8fafc;
          border-top: 1px solid #e2e8f0;
          font-size: 11px;
          color: #94a3b8;
        }}
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>HAZARDX ROAD INTELLIGENCE</h1>
        </div>
        <div class="content">
          <p>Hello <strong>{greeting_name}</strong>,</p>
          <div class="alert">
            The password for your HazardX contributor account (<strong>{to_email}</strong>) was successfully updated on <strong>{change_time}</strong>.
          </div>
          <p>If you made this change, you may continue using HazardX with your new password.</p>
          <p style="color: #dc2626; font-size: 12px;">
            <strong>Important:</strong> If you did NOT perform this change, please contact your systems administrator or support immediately to secure your account.
          </p>
        </div>
        <div class="footer">
          HazardX Security & Operations Platform
        </div>
      </div>
    </body>
    </html>
    """

    plain_text = (
        f"HazardX - Password Changed\n\n"
        f"Hello {greeting_name},\n\n"
        f"The password for your HazardX contributor account ({to_email}) was successfully changed on {change_time}.\n\n"
        f"If you did not perform this action, please contact support immediately.\n"
    )

    payload = {
        "from": from_address,
        "to": [to_email],
        "subject": subject,
        "html": html_content,
        "text": plain_text
    }

    try:
        return _send_via_resend(payload)
    except Exception as e:
        logger.warning(f"Could not deliver password changed confirmation email: {e}")
        return {}

def send_account_verification_email(to_email: str, token: str, display_name: str = "") -> dict:
    """
    Send an email verification link using Resend.
    Raises EmailServiceNotConfiguredError or EmailDeliveryError if sending fails.
    """
    greeting_name = display_name.strip() if display_name else "Road Surveyor / Contributor"
    subject = "HazardX - Verify Your Contributor Email Address"
    from_address = get_email_from()
    app_url = os.getenv("FRONTEND_URL", "http://localhost:5173")
    verify_url = f"{app_url}?verify_token={token}&email={to_email}"

    html_content = f"""
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Verify Your HazardX Email</title>
      <style>
        body {{
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
          background-color: #f1f5f9;
          margin: 0;
          padding: 32px 16px;
          color: #1e293b;
        }}
        .email-container {{
          max-width: 520px;
          margin: 0 auto;
          background-color: #ffffff;
          border-radius: 8px;
          border: 1px solid #e2e8f0;
          box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
          overflow: hidden;
        }}
        .header {{
          background-color: #0f172a;
          padding: 24px;
          text-align: left;
          border-bottom: 3px solid #b45309;
        }}
        .header h1 {{
          margin: 0;
          font-size: 18px;
          color: #f8fafc;
          letter-spacing: -0.02em;
          font-weight: 700;
        }}
        .header p {{
          margin: 4px 0 0 0;
          font-size: 11px;
          color: #94a3b8;
          text-transform: uppercase;
          letter-spacing: 0.08em;
          font-weight: 600;
        }}
        .content {{
          padding: 28px 24px;
        }}
        .greeting {{
          font-size: 15px;
          font-weight: 600;
          color: #0f172a;
          margin-bottom: 12px;
        }}
        .instruction {{
          font-size: 13.5px;
          line-height: 1.6;
          color: #475569;
          margin-bottom: 24px;
        }}
        .btn-wrapper {{
          text-align: center;
          margin: 28px 0;
        }}
        .verify-btn {{
          display: inline-block;
          background-color: #b45309;
          color: #ffffff !important;
          text-decoration: none;
          font-weight: 600;
          font-size: 14px;
          padding: 12px 28px;
          border-radius: 6px;
          box-shadow: 0 2px 4px rgba(180, 83, 9, 0.2);
        }}
        .security-note {{
          background-color: #f8fafc;
          border-left: 4px solid #0284c7;
          padding: 12px 14px;
          border-radius: 4px;
          margin: 20px 0;
          font-size: 12px;
          line-height: 1.5;
          color: #334155;
        }}
        .url-box {{
          background-color: #f1f5f9;
          padding: 10px;
          border-radius: 4px;
          font-family: monospace;
          font-size: 11px;
          word-break: break-all;
          color: #475569;
          margin-top: 10px;
        }}
        .footer {{
          padding: 18px 24px;
          background-color: #f8fafc;
          border-top: 1px solid #e2e8f0;
          font-size: 11px;
          color: #94a3b8;
          line-height: 1.5;
        }}
      </style>
    </head>
    <body>
      <div class="email-container">
        <div class="header">
          <h1>HAZARDX ROAD INTELLIGENCE</h1>
          <p>Contributor Activation</p>
        </div>
        <div class="content">
          <div class="greeting">Hello {greeting_name},</div>
          <div class="instruction">
            Thank you for registering as a contributor on the HazardX Road Intelligence Platform.
            Please verify your email address (<strong>{to_email}</strong>) to activate full contributor privileges, including AI road defect telemetry uploads.
          </div>

          <div class="btn-wrapper">
            <a href="{verify_url}" class="verify-btn" target="_blank">Verify Email Address</a>
          </div>

          <div class="security-note">
            <strong>Security Notice:</strong> This link is time-limited and will expire in <strong>30 minutes</strong>.
            It can only be used once. If you did not create an account on HazardX, no action is needed and you may safely disregard this email.
          </div>

          <div style="font-size: 11.5px; color: #64748b; margin-top: 16px;">
            If the button above does not work, copy and paste this URL into your browser:
            <div class="url-box">{verify_url}</div>
          </div>
        </div>
        <div class="footer">
          Automated security dispatch from HazardX Spatial Telemetry Core.
        </div>
      </div>
    </body>
    </html>
    """

    plain_text = (
        f"HazardX Road Intelligence - Email Verification\n\n"
        f"Hello {greeting_name},\n\n"
        f"Please verify your email address to activate your contributor account on HazardX:\n"
        f"{verify_url}\n\n"
        f"This link expires in 30 minutes and can only be used once.\n"
        f"If you did not register, please ignore this email.\n"
    )

    payload = {
        "from": from_address,
        "to": [to_email],
        "subject": subject,
        "html": html_content,
        "text": plain_text
    }

    return _send_via_resend(payload)

def send_welcome_verified_email(to_email: str, display_name: str = "") -> dict:
    """
    Send a welcome confirmation email after successful account verification.
    """
    if not is_email_configured():
        return {}

    greeting_name = display_name.strip() if display_name else "Road Surveyor / Contributor"
    subject = "Welcome to HazardX - Contributor Account Activated"
    from_address = get_email_from()

    html_content = f"""
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <title>Welcome to HazardX</title>
      <style>
        body {{
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
          background-color: #f1f5f9;
          padding: 32px 16px;
          color: #1e293b;
        }}
        .container {{
          max-width: 520px;
          margin: 0 auto;
          background: #ffffff;
          border-radius: 8px;
          border: 1px solid #e2e8f0;
          overflow: hidden;
        }}
        .header {{
          background: #0f172a;
          padding: 24px;
          border-bottom: 3px solid #16a34a;
        }}
        .header h1 {{
          margin: 0;
          font-size: 18px;
          color: #f8fafc;
        }}
        .content {{
          padding: 24px;
          font-size: 13.5px;
          line-height: 1.6;
          color: #475569;
        }}
        .badge {{
          display: inline-block;
          background-color: #f0fdf4;
          border: 1px solid #bbf7d0;
          color: #166534;
          font-size: 12px;
          font-weight: 600;
          padding: 4px 10px;
          border-radius: 4px;
          margin-bottom: 12px;
        }}
        .footer {{
          padding: 16px 24px;
          background: #f8fafc;
          border-top: 1px solid #e2e8f0;
          font-size: 11px;
          color: #94a3b8;
        }}
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>HAZARDX ROAD INTELLIGENCE</h1>
        </div>
        <div class="content">
          <div class="badge">Verified Contributor</div>
          <p>Hello <strong>{greeting_name}</strong>,</p>
          <p>
            Your email address (<strong>{to_email}</strong>) has been verified, and your HazardX Contributor account is now fully active!
          </p>
          <p>
            You have full access to:
          </p>
          <ul>
            <li>Run YOLOv8 AI inference on road surface surveys</li>
            <li>Submit geo-located pothole hazard records</li>
            <li>Contribute to road network telemetry and reliability rankings</li>
          </ul>
          <p>
            Thank you for helping improve road safety and infrastructure quality.
          </p>
        </div>
        <div class="footer">
          HazardX Civic Operations & Spatial Telemetry Core
        </div>
      </div>
    </body>
    </html>
    """

    plain_text = (
        f"Welcome to HazardX - Contributor Account Activated\n\n"
        f"Hello {greeting_name},\n\n"
        f"Your email address ({to_email}) has been successfully verified!\n"
        f"Your HazardX contributor account is now fully active.\n\n"
        f"You can now submit road surface detections and contribute to road safety telemetry.\n"
    )

    payload = {
        "from": from_address,
        "to": [to_email],
        "subject": subject,
        "html": html_content,
        "text": plain_text
    }

    try:
        return _send_via_resend(payload)
    except Exception as e:
        logger.warning(f"Could not deliver welcome confirmation email: {e}")
        return {}

