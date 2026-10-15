import { useState, useEffect } from 'react';
import { 
  X, 
  Lock, 
  Mail, 
  User, 
  ShieldCheck, 
  ArrowRight, 
  AlertCircle, 
  CheckCircle2, 
  Clock, 
  RotateCcw, 
  KeyRound, 
  ArrowLeft, 
  Eye, 
  EyeOff,
  SendHorizontal
} from 'lucide-react';
import { 
  loginUser, 
  registerUser, 
  requestPasswordReset, 
  verifyPasswordResetOtp, 
  resetPasswordWithToken,
  resendVerificationEmail
} from './api';
import PasswordStrengthMeter from './components/PasswordStrengthMeter';

function AuthModal({ isOpen, onClose, onAuthSuccess }) {
  // Modes: 'login' | 'register' | 'register_pending' | 'forgot_request' | 'forgot_otp' | 'forgot_new_password' | 'forgot_success'
  const [mode, setMode] = useState('login');
  
  // Login / Register state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [registerConfirmPassword, setRegisterConfirmPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showRegisterPassword, setShowRegisterPassword] = useState(false);
  const [showRegisterConfirmPassword, setShowRegisterConfirmPassword] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState('');
  const [verificationCooldown, setVerificationCooldown] = useState(0);
  
  // Password Reset state
  const [resetEmail, setResetEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [expirySeconds, setExpirySeconds] = useState(600);
  const [resendCooldown, setResendCooldown] = useState(0);

  // Common Feedback State
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Countdown timer for OTP expiry and resend cooldowns
  useEffect(() => {
    let timer = null;
    if (mode === 'forgot_otp') {
      timer = setInterval(() => {
        setExpirySeconds((prev) => (prev > 0 ? prev - 1 : 0));
        setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    } else if (mode === 'register_pending') {
      timer = setInterval(() => {
        setVerificationCooldown((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [mode]);

  if (!isOpen) return null;

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // Reset modal state when switching modes
  const resetFormState = () => {
    setError('');
    setSuccessMsg('');
    setLoading(false);
  };

  // Switch to Forgot Password Step 1
  const handleOpenForgot = () => {
    setResetEmail(email.trim());
    setMode('forgot_request');
    resetFormState();
  };

  // Return to Login Mode
  const handleBackToLogin = (prefilledEmail = null) => {
    if (prefilledEmail) {
      setEmail(prefilledEmail);
    }
    setMode('login');
    setPassword('');
    setRegisterConfirmPassword('');
    setResetToken('');
    setOtpCode('');
    resetFormState();
  };

  // Handle standard Login & Registration
  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);

    try {
      if (mode === 'login') {
        const data = await loginUser(email, password);
        if (onAuthSuccess) {
          onAuthSuccess(data.user);
        }
        onClose();
      } else {
        // Registration validations
        if (!displayName.trim()) {
          setError('Please provide your name or scout callout.');
          setLoading(false);
          return;
        }
        if (password.length < 12) {
          setError('Password must be at least 12 characters long.');
          setLoading(false);
          return;
        }
        if (password.length > 128) {
          setError('Password must not exceed 128 characters.');
          setLoading(false);
          return;
        }
        if (password !== registerConfirmPassword) {
          setError('Passwords do not match. Please verify both password entries.');
          setLoading(false);
          return;
        }

        const data = await registerUser(email, password, displayName);
        setRegisteredEmail(email);
        if (onAuthSuccess) {
          onAuthSuccess(data.user);
        }
        setMode('register_pending');
        setVerificationCooldown(60);
        setSuccessMsg(data.message || 'Verification link dispatched to your inbox.');
      }
    } catch (err) {
      setError(err.message || 'Authentication request failed. Please check your inputs.');
    } finally {
      setLoading(false);
    }
  };

  // Step 1: Request Password Reset OTP
  const handleRequestOtp = async (e) => {
    e.preventDefault();
    const targetEmail = resetEmail.trim().toLowerCase();
    if (!targetEmail || !targetEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }

    setError('');
    setSuccessMsg('');
    setLoading(true);

    try {
      const res = await requestPasswordReset(targetEmail);
      setMode('forgot_otp');
      setOtpCode('');
      setExpirySeconds(res.expires_in_seconds || 600);
      setResendCooldown(res.resend_cooldown_seconds || 60);
      setSuccessMsg(res.message || 'Verification code sent to your email.');
    } catch (err) {
      setError(err.message || 'Unable to request password reset code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Resend OTP Code
  const handleResendOtp = async () => {
    if (resendCooldown > 0 || loading) return;

    setError('');
    setSuccessMsg('');
    setLoading(true);

    try {
      const res = await requestPasswordReset(resetEmail);
      setExpirySeconds(res.expires_in_seconds || 600);
      setResendCooldown(res.resend_cooldown_seconds || 60);
      setSuccessMsg('A new verification code has been dispatched.');
    } catch (err) {
      setError(err.message || 'Failed to resend verification code.');
    } finally {
      setLoading(false);
    }
  };

  // Resend Email Verification link (for new accounts)
  const handleResendAccountVerification = async () => {
    if (verificationCooldown > 0 || loading) return;

    setError('');
    setSuccessMsg('');
    setLoading(true);

    try {
      const target = registeredEmail || email;
      const res = await resendVerificationEmail(target);
      setVerificationCooldown(60);
      setSuccessMsg(res.message || 'A fresh verification link has been sent to your email.');
    } catch (err) {
      setError(err.message || 'Failed to resend verification link.');
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Verify OTP
  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    const cleanCode = otpCode.trim();
    if (cleanCode.length !== 6) {
      setError('Please enter the full 6-digit numeric verification code.');
      return;
    }

    setError('');
    setSuccessMsg('');
    setLoading(true);

    try {
      const res = await verifyPasswordResetOtp(resetEmail, cleanCode);
      setResetToken(res.reset_token);
      setMode('forgot_new_password');
      setNewPassword('');
      setConfirmPassword('');
      setSuccessMsg('Code verified successfully. Please enter your new password.');
    } catch (err) {
      setError(err.message || 'Verification code is invalid or expired.');
    } finally {
      setLoading(false);
    }
  };

  // Step 3: Reset Password
  const handleResetPassword = async (e) => {
    e.preventDefault();

    if (newPassword.length < 12) {
      setError('Password must be at least 12 characters long.');
      return;
    }
    if (newPassword.length > 128) {
      setError('Password must not exceed 128 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match. Please re-enter.');
      return;
    }

    setError('');
    setSuccessMsg('');
    setLoading(true);

    try {
      await resetPasswordWithToken(resetEmail, resetToken, newPassword);
      setMode('forgot_success');
    } catch (err) {
      setError(err.message || 'Failed to update password. Your reset session may have expired.');
    } finally {
      setLoading(false);
    }
  };

  const fillDemoAccount = () => {
    setEmail('surveyor@hazardx.org');
    setPassword('Surveyor#2026');
    setMode('login');
    resetFormState();
  };

  const isSpecialFlow = ['forgot_request', 'forgot_otp', 'forgot_new_password', 'forgot_success', 'register_pending'].includes(mode);

  return (
    <div 
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.65)',
        backdropFilter: 'blur(3px)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px'
      }}
      onClick={onClose}
    >
      <div 
        className="gov-card" 
        style={{
          width: '100%',
          maxWidth: '460px',
          maxHeight: '90vh',
          overflowY: 'auto',
          padding: '24px',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
          background: 'var(--bg-surface)',
          position: 'relative'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
          <div>
            <span style={{ fontSize: '11px', textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: 600, letterSpacing: '0.05em' }}>
              HazardX Contributor Access
            </span>
            <h3 style={{ fontSize: '17px', fontWeight: 700, color: 'var(--text-primary)', marginTop: '2px' }}>
              {mode === 'login' && 'Sign In to Your Account'}
              {mode === 'register' && 'Create Contributor Account'}
              {mode === 'register_pending' && 'Email Verification Required'}
              {mode === 'forgot_request' && 'Reset Password - Email Verification'}
              {mode === 'forgot_otp' && 'Verify One-Time Code'}
              {mode === 'forgot_new_password' && 'Create New Password'}
              {mode === 'forgot_success' && 'Password Reset Complete'}
            </h3>
          </div>
          <button 
            className="btn btn-ghost" 
            style={{ padding: '4px', color: 'var(--text-muted)' }}
            onClick={onClose}
            title="Close modal"
          >
            <X size={16} />
          </button>
        </div>

        {/* Mode Toggle Tabs (only on normal login/register) */}
        {!isSpecialFlow && (
          <div style={{ display: 'flex', borderBottom: '1px solid var(--border-subtle)', marginBottom: '18px' }}>
            <button
              type="button"
              style={{
                flex: 1,
                padding: '8px',
                fontSize: '12.5px',
                fontWeight: mode === 'login' ? 600 : 400,
                color: mode === 'login' ? 'var(--accent-primary)' : 'var(--text-secondary)',
                borderBottom: mode === 'login' ? '2px solid var(--accent-primary)' : 'none',
                background: 'none',
                borderTop: 'none',
                borderLeft: 'none',
                borderRight: 'none',
                cursor: 'pointer'
              }}
              onClick={() => { setMode('login'); resetFormState(); }}
            >
              Sign In
            </button>
            <button
              type="button"
              style={{
                flex: 1,
                padding: '8px',
                fontSize: '12.5px',
                fontWeight: mode === 'register' ? 600 : 400,
                color: mode === 'register' ? 'var(--accent-primary)' : 'var(--text-secondary)',
                borderBottom: mode === 'register' ? '2px solid var(--accent-primary)' : 'none',
                background: 'none',
                borderTop: 'none',
                borderLeft: 'none',
                borderRight: 'none',
                cursor: 'pointer'
              }}
              onClick={() => { setMode('register'); resetFormState(); }}
            >
              New Contributor Registration
            </button>
          </div>
        )}

        {/* Back navigation banner for forgot password steps */}
        {isSpecialFlow && mode !== 'forgot_success' && mode !== 'register_pending' && (
          <div style={{ marginBottom: '14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <button
              type="button"
              className="btn btn-ghost"
              style={{ padding: '2px 6px', fontSize: '11.5px', color: 'var(--text-muted)' }}
              onClick={() => handleBackToLogin(resetEmail)}
            >
              <ArrowLeft size={13} />
              <span>Back to Sign In</span>
            </button>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 500 }}>
              {mode === 'forgot_request' && 'Step 1 of 3'}
              {mode === 'forgot_otp' && 'Step 2 of 3'}
              {mode === 'forgot_new_password' && 'Step 3 of 3'}
            </span>
          </div>
        )}

        {/* Error Banner */}
        {error && (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 12px',
            background: '#fef2f2',
            border: '1px solid #fecaca',
            borderRadius: 'var(--radius-sm)',
            color: '#dc2626',
            fontSize: '12px',
            marginBottom: '14px'
          }}>
            <AlertCircle size={15} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        {/* Success Banner */}
        {successMsg && (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 12px',
            background: '#f0fdf4',
            border: '1px solid #bbf7d0',
            borderRadius: 'var(--radius-sm)',
            color: '#166534',
            fontSize: '12px',
            marginBottom: '14px'
          }}>
            <CheckCircle2 size={15} style={{ flexShrink: 0 }} />
            <span>{successMsg}</span>
          </div>
        )}

        {/* ----------------- MODE 1 & 2: LOGIN / REGISTER ----------------- */}
        {!isSpecialFlow && (
          <form onSubmit={handleAuthSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {mode === 'register' && (
              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  Display Name (Scout / Surveyor Callout)
                </label>
                <input
                  type="text"
                  className="gov-input"
                  placeholder="e.g. Rohan M. (Road Scout)"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  required
                />
              </div>
            )}

            <div>
              <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                Email Address
              </label>
              <input
                type="email"
                className="gov-input"
                placeholder="e.g. scout@hazardx.org"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            {/* Password Field */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                <label style={{ fontSize: '11.5px', fontWeight: 500, color: 'var(--text-secondary)' }}>
                  Password
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={handleOpenForgot}
                    style={{
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      fontSize: '11.5px',
                      color: 'var(--accent-primary)',
                      cursor: 'pointer',
                      fontWeight: 500
                    }}
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div style={{ position: 'relative' }}>
                <input
                  type={mode === 'login' ? (showLoginPassword ? 'text' : 'password') : (showRegisterPassword ? 'text' : 'password')}
                  className="gov-input"
                  placeholder={mode === 'register' ? 'Minimum 12 characters or passphrase' : 'Enter account password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  style={{ paddingRight: '36px' }}
                  required
                />
                <button
                  type="button"
                  onClick={() => {
                    if (mode === 'login') {
                      setShowLoginPassword(!showLoginPassword);
                    } else {
                      setShowRegisterPassword(!showRegisterPassword);
                    }
                  }}
                  style={{
                    position: 'absolute',
                    right: '8px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                    padding: '2px'
                  }}
                  tabIndex={-1}
                  aria-label="Toggle password visibility"
                >
                  {(mode === 'login' ? showLoginPassword : showRegisterPassword) ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>

              {/* Password Strength Meter on Registration */}
              {mode === 'register' && (
                <PasswordStrengthMeter 
                  password={password} 
                  userInputs={[email, displayName]} 
                />
              )}
            </div>

            {/* Confirm Password Field on Registration */}
            {mode === 'register' && (
              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  Confirm Password
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showRegisterConfirmPassword ? 'text' : 'password'}
                    className="gov-input"
                    placeholder="Re-enter password to confirm"
                    value={registerConfirmPassword}
                    onChange={(e) => setRegisterConfirmPassword(e.target.value)}
                    style={{ paddingRight: '36px' }}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowRegisterConfirmPassword(!showRegisterConfirmPassword)}
                    style={{
                      position: 'absolute',
                      right: '8px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      color: 'var(--text-muted)',
                      cursor: 'pointer',
                      padding: '2px'
                    }}
                    tabIndex={-1}
                    aria-label="Toggle confirm password visibility"
                  >
                    {showRegisterConfirmPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>
            )}

            <button
              type="submit"
              className="btn btn-primary"
              style={{ padding: '9px', fontSize: '13px', fontWeight: 600, marginTop: '6px' }}
              disabled={loading}
            >
              {loading ? 'Authenticating...' : (mode === 'login' ? 'Sign In & Load Stats' : 'Register Contributor Account')}
            </button>
          </form>
        )}

        {/* Demo Account Quick-Fill for Sign In */}
        {mode === 'login' && (
          <div style={{ marginTop: '16px', paddingTop: '12px', borderTop: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
              Quick fill with verified surveyor:
            </span>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ fontSize: '11px', padding: '3px 8px' }}
              onClick={fillDemoAccount}
            >
              Lead Surveyor Demo
            </button>
          </div>
        )}

        {/* ----------------- REGISTER CONFIRMATION PENDING ----------------- */}
        {mode === 'register_pending' && (
          <div style={{ textAlign: 'center', padding: '10px 0 6px 0' }}>
            <div style={{
              width: '52px',
              height: '52px',
              borderRadius: '50%',
              background: '#eff6ff',
              color: '#2563eb',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '12px'
            }}>
              <Mail size={28} />
            </div>

            <h4 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '8px' }}>
              Check Your Email for Verification Link
            </h4>

            <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: '14px' }}>
              We have dispatched a time-limited confirmation link to <strong style={{ color: 'var(--text-primary)' }}>{registeredEmail || email}</strong>.
            </p>

            <div style={{
              padding: '10px 12px',
              background: '#f8fafc',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-sm)',
              fontSize: '11.5px',
              color: 'var(--text-secondary)',
              textAlign: 'left',
              lineHeight: 1.5,
              marginBottom: '16px'
            }}>
              <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                <ShieldCheck size={13} color="#2563eb" />
                <span>Account Security Policy</span>
              </div>
              • Single-use verification link is valid for <strong>30 minutes</strong>.<br />
              • Unverified accounts can explore all public roadway maps and analytics, but cannot upload defect detections or modify hazard statuses until confirmed.
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <button
                type="button"
                className="btn btn-secondary"
                style={{
                  padding: '8px 12px',
                  fontSize: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px'
                }}
                disabled={verificationCooldown > 0 || loading}
                onClick={handleResendAccountVerification}
              >
                <RotateCcw size={13} />
                <span>
                  {verificationCooldown > 0 
                    ? `Resend Verification Link (${verificationCooldown}s)` 
                    : 'Resend Verification Email'}
                </span>
              </button>

              <button
                type="button"
                className="btn btn-primary"
                style={{ padding: '9px', fontSize: '13px', fontWeight: 600 }}
                onClick={onClose}
              >
                Continue to HazardX
              </button>
            </div>
          </div>
        )}

        {/* ----------------- FORGOT FLOW STEP 1: REQUEST EMAIL ----------------- */}
        {mode === 'forgot_request' && (
          <form onSubmit={handleRequestOtp} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              Enter the email address registered with your HazardX account. We will send a secure 6-digit one-time code to verify your identity.
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                Registered Email Address
              </label>
              <input
                type="email"
                className="gov-input"
                placeholder="e.g. surveyor@hazardx.org"
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                required
                autoFocus
              />
            </div>

            <button
              type="submit"
              className="btn btn-accent"
              style={{ padding: '9px', fontSize: '13px', fontWeight: 600, marginTop: '4px' }}
              disabled={loading}
            >
              {loading ? 'Sending Code...' : 'Send Verification Code'}
            </button>
          </form>
        )}

        {/* ----------------- FORGOT FLOW STEP 2: VERIFY OTP ----------------- */}
        {mode === 'forgot_otp' && (
          <form onSubmit={handleVerifyOtp} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              A 6-digit verification code was sent to <strong style={{ color: 'var(--text-primary)' }}>{resetEmail}</strong>. Enter it below to authorize password reset.
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                One-Time Verification Code
              </label>
              <input
                type="text"
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                autoComplete="one-time-code"
                className="gov-input mono"
                placeholder="••••••"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                style={{
                  fontSize: '22px',
                  fontWeight: 700,
                  letterSpacing: '10px',
                  textAlign: 'center',
                  padding: '9px 12px'
                }}
                required
                autoFocus
              />
            </div>

            {/* Expiry and Resend Controls */}
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '6px 10px',
              background: 'var(--bg-subtle)',
              borderRadius: 'var(--radius-sm)',
              fontSize: '11.5px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '5px', color: expirySeconds < 60 ? '#dc2626' : 'var(--text-secondary)' }}>
                <Clock size={13} />
                <span>
                  {expirySeconds > 0 ? (
                    <>Expires in <strong>{formatTime(expirySeconds)}</strong></>
                  ) : (
                    <strong style={{ color: '#dc2626' }}>Code expired</strong>
                  )}
                </span>
              </div>

              <button
                type="button"
                className="btn btn-ghost"
                style={{
                  padding: '3px 6px',
                  fontSize: '11.5px',
                  color: resendCooldown > 0 ? 'var(--text-muted)' : 'var(--accent-primary)',
                  fontWeight: 600
                }}
                disabled={resendCooldown > 0 || loading}
                onClick={handleResendOtp}
              >
                <RotateCcw size={12} />
                <span>{resendCooldown > 0 ? `Resend (${resendCooldown}s)` : 'Resend Code'}</span>
              </button>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ padding: '9px', fontSize: '13px', fontWeight: 600 }}
              disabled={loading || otpCode.length !== 6 || expirySeconds === 0}
            >
              {loading ? 'Verifying Code...' : 'Verify Code & Proceed'}
            </button>

            <div style={{ textAlign: 'center' }}>
              <button
                type="button"
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '11.5px', cursor: 'pointer', textDecoration: 'underline' }}
                onClick={() => { setMode('forgot_request'); setOtpCode(''); resetFormState(); }}
              >
                Wrong email address? Change email
              </button>
            </div>
          </form>
        )}

        {/* ----------------- FORGOT FLOW STEP 3: SET NEW PASSWORD ----------------- */}
        {mode === 'forgot_new_password' && (
          <form onSubmit={handleResetPassword} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              Verification complete for <strong style={{ color: 'var(--text-primary)' }}>{resetEmail}</strong>. Create and confirm your new password below.
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                New Password
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  className="gov-input"
                  placeholder="Minimum 12 characters or passphrase"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  style={{ paddingRight: '36px' }}
                  required
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  style={{
                    position: 'absolute',
                    right: '8px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                    padding: '2px'
                  }}
                  tabIndex={-1}
                  aria-label="Toggle new password visibility"
                >
                  {showNewPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>

              {/* Password Strength Meter on Reset Password */}
              <PasswordStrengthMeter 
                password={newPassword} 
                userInputs={[resetEmail]} 
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                Confirm New Password
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  className="gov-input"
                  placeholder="Re-type new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  style={{ paddingRight: '36px' }}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  style={{
                    position: 'absolute',
                    right: '8px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                    padding: '2px'
                  }}
                  tabIndex={-1}
                  aria-label="Toggle confirm password visibility"
                >
                  {showConfirmPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ padding: '9px', fontSize: '13px', fontWeight: 600, marginTop: '4px' }}
              disabled={loading}
            >
              {loading ? 'Updating Password...' : 'Reset Password & Save'}
            </button>
          </form>
        )}

        {/* ----------------- FORGOT FLOW STEP 4: SUCCESS CONFIRMATION ----------------- */}
        {mode === 'forgot_success' && (
          <div style={{ textAlign: 'center', padding: '12px 0 8px 0' }}>
            <div style={{
              width: '48px',
              height: '48px',
              borderRadius: '50%',
              background: '#f0fdf4',
              color: '#16a34a',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '14px'
            }}>
              <CheckCircle2 size={28} />
            </div>

            <h4 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '6px' }}>
              Password Reset Successfully
            </h4>

            <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: '20px' }}>
              Your account password has been updated in the database. You can now sign in using your new password.
            </p>

            <button
              type="button"
              className="btn btn-primary"
              style={{ width: '100%', padding: '9px', fontSize: '13px', fontWeight: 600 }}
              onClick={() => handleBackToLogin(resetEmail)}
            >
              Return to Sign In
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default AuthModal;
