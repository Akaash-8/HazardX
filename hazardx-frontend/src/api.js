// HazardX Centralized Backend API Client

export const API_BASE = (import.meta.env?.VITE_API_BASE || import.meta.env?.VITE_API_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');

const TOKEN_KEY = 'hazardx_auth_token';

export function getAuthToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setAuthToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export function clearAuthToken() {
  localStorage.removeItem(TOKEN_KEY);
}

function getHeaders(customHeaders = {}, includeAuth = true) {
  const headers = { ...customHeaders };
  if (includeAuth) {
    const token = getAuthToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  }
  return headers;
}

// ----------------- Auth Endpoints -----------------
export async function loginUser(email, password) {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Login failed (HTTP ${res.status})`);
  }
  const data = await res.json();
  if (data.token) {
    setAuthToken(data.token);
  }
  return data;
}

export async function registerUser(email, password, displayName) {
  const res = await fetch(`${API_BASE}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email,
      password,
      display_name: displayName,
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Registration failed (HTTP ${res.status})`);
  }
  const data = await res.json();
  if (data.token) {
    setAuthToken(data.token);
  }
  return data;
}

export async function verifyEmailToken(token) {
  const res = await fetch(`${API_BASE}/auth/verify-email`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Email verification failed (HTTP ${res.status})`);
  }
  return await res.json();
}

export async function resendVerificationEmail(email = null) {
  const body = email ? JSON.stringify({ email }) : JSON.stringify({});
  const res = await fetch(`${API_BASE}/auth/resend-verification`, {
    method: 'POST',
    headers: getHeaders({ 'Content-Type': 'application/json' }),
    body: body,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Resend verification failed (HTTP ${res.status})`);
  }
  return await res.json();
}

export async function requestPasswordReset(email) {
  const res = await fetch(`${API_BASE}/auth/password-reset/request`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Password reset request failed (HTTP ${res.status})`);
  }
  return await res.json();
}

export async function verifyPasswordResetOtp(email, otp) {
  const res = await fetch(`${API_BASE}/auth/password-reset/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, otp }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `OTP verification failed (HTTP ${res.status})`);
  }
  return await res.json();
}

export async function resetPasswordWithToken(email, resetToken, newPassword) {
  const res = await fetch(`${API_BASE}/auth/password-reset/reset`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email,
      reset_token: resetToken,
      new_password: newPassword,
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Password reset failed (HTTP ${res.status})`);
  }
  return await res.json();
}

export async function checkEmailServiceStatus() {
  try {
    const res = await fetch(`${API_BASE}/auth/email-service-status`);
    if (res.ok) {
      return await res.json();
    }
  } catch (err) {
    console.debug('Failed to check email service status:', err);
  }
  return { configured: false, provider: 'Resend' };
}

export async function fetchCurrentUser() {
  const token = getAuthToken();
  if (!token) return null;

  const res = await fetch(`${API_BASE}/auth/me`, {
    headers: getHeaders(),
  });
  if (!res.ok) {
    if (res.status === 401) {
      clearAuthToken();
      return null;
    }
    throw new Error(`Failed to fetch user (HTTP ${res.status})`);
  }
  return await res.json();
}

export async function updateUserProfile(displayName, bio) {
  const res = await fetch(`${API_BASE}/auth/me`, {
    method: 'PUT',
    headers: getHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      display_name: displayName,
      bio: bio,
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Update failed (HTTP ${res.status})`);
  }
  return await res.json();
}

// ----------------- Contributor Endpoints -----------------
export async function fetchMyContributions() {
  const res = await fetch(`${API_BASE}/users/me/contributions`, {
    headers: getHeaders(),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Failed to fetch contributions (HTTP ${res.status})`);
  }
  return await res.json();
}

export async function fetchContributorsLeaderboard() {
  const res = await fetch(`${API_BASE}/contributors`);
  if (!res.ok) {
    throw new Error(`Failed to fetch contributors (HTTP ${res.status})`);
  }
  return await res.json();
}

// ----------------- Hazard Detection & Status -----------------
export async function runDetectionInference(formData) {
  const res = await fetch(`${API_BASE}/detect`, {
    method: 'POST',
    headers: getHeaders({}, true), // include Bearer token if logged in
    body: formData,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Detection service returned HTTP ${res.status}`);
  }
  return await res.json();
}

export async function fetchHazardsList() {
  const res = await fetch(`${API_BASE}/hazards`);
  if (!res.ok) {
    throw new Error(`Failed to fetch hazards (HTTP ${res.status})`);
  }
  return await res.json();
}

export async function updateHazardStatusOnServer(hazardId, status, severity = null) {
  const res = await fetch(`${API_BASE}/hazards/${hazardId}/status`, {
    method: 'PATCH',
    headers: getHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      status,
      severity,
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Status update failed (HTTP ${res.status})`);
  }
  return await res.json();
}

// ----------------- Duplicate Detection & Report Linking -----------------
export async function linkHazardObservation(data) {
  const res = await fetch(`${API_BASE}/hazards/link-observation`, {
    method: 'POST',
    headers: getHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Observation linking failed (HTTP ${res.status})`);
  }
  return await res.json();
}

export async function createCanonicalHazard(data) {
  const res = await fetch(`${API_BASE}/hazards/create-canonical`, {
    method: 'POST',
    headers: getHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Creating canonical hazard failed (HTTP ${res.status})`);
  }
  return await res.json();
}

export async function fetchHazardObservations(hazardId) {
  const res = await fetch(`${API_BASE}/hazards/${hazardId}/observations`);
  if (!res.ok) {
    throw new Error(`Failed to fetch observations (HTTP ${res.status})`);
  }
  return await res.json();
}

export async function fetchDuplicateAnalyticsStats() {
  const res = await fetch(`${API_BASE}/analytics/duplicate-stats`);
  if (!res.ok) {
    throw new Error(`Failed to fetch duplicate analytics (HTTP ${res.status})`);
  }
  return await res.json();
}
