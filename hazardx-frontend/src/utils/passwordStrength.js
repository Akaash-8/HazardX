/**
 * Evaluates password strength using zxcvbn with fast-path heuristic fallback
 * and dynamic lazy-loading.
 * Conforms to NIST SP 800-63B guidelines (12-128 chars, passphrase support, entropy checks).
 */

let cachedZxcvbn = null;
let zxcvbnLoadingPromise = null;

export function preloadZxcvbn() {
  if (cachedZxcvbn) return Promise.resolve(cachedZxcvbn);
  if (!zxcvbnLoadingPromise) {
    zxcvbnLoadingPromise = import('zxcvbn')
      .then((mod) => {
        cachedZxcvbn = mod.default || mod;
        return cachedZxcvbn;
      })
      .catch((err) => {
        console.warn('Could not load zxcvbn dynamically:', err);
        return null;
      });
  }
  return zxcvbnLoadingPromise;
}

// Fast heuristic entropy score when zxcvbn dictionary is loading
function computeFastHeuristicScore(pwd) {
  let score = 0;
  if (pwd.length >= 12) score += 1;
  if (pwd.length >= 16) score += 1;
  if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score += 1;
  if (/[0-9]/.test(pwd)) score += 0.5;
  if (/[^A-Za-z0-9]/.test(pwd)) score += 0.5;
  if (pwd.includes(' ')) score += 1; // passphrases
  return Math.min(4, Math.floor(score));
}

export function evaluatePasswordStrength(password, userInputs = []) {
  if (!password) {
    return {
      score: 0,
      label: 'Too short',
      color: '#64748b',
      percent: 0,
      suggestions: ['Minimum 12 characters required.', 'Passphrases with spaces or password manager credentials are encouraged.'],
      warning: null,
      isValid: false,
    };
  }

  if (password.length < 12) {
    return {
      score: 0,
      label: 'Too short',
      color: '#ef4444',
      percent: Math.min(25, Math.round((password.length / 12) * 25)),
      suggestions: [
        `Need at least 12 characters (currently ${password.length}).`,
        'Use a longer passphrase with multiple words or spaces.'
      ],
      warning: 'Password does not meet the minimum 12-character requirement.',
      isValid: false,
    };
  }

  if (password.length > 128) {
    return {
      score: 0,
      label: 'Too long',
      color: '#ef4444',
      percent: 100,
      suggestions: ['Password must be 128 characters or fewer.'],
      warning: 'Maximum 128 characters exceeded.',
      isValid: false,
    };
  }

  // Trigger background lazy load if not already started
  if (!cachedZxcvbn && !zxcvbnLoadingPromise) {
    preloadZxcvbn();
  }

  const cleanInputs = userInputs
    .filter(inp => typeof inp === 'string' && inp.trim().length >= 3)
    .map(inp => inp.trim());

  let zScore = 1;
  let feedback = {};

  if (cachedZxcvbn) {
    const result = cachedZxcvbn(password, cleanInputs);
    zScore = result.score;
    feedback = result.feedback || {};
  } else {
    zScore = computeFastHeuristicScore(password);
  }

  const levels = [
    { label: 'Weak', color: '#ef4444', percent: 25 },
    { label: 'Weak', color: '#f97316', percent: 45 },
    { label: 'Fair', color: '#eab308', percent: 65 },
    { label: 'Strong', color: '#3b82f6', percent: 85 },
    { label: 'Very strong', color: '#10b981', percent: 100 },
  ];

  const currentLevel = levels[zScore] || levels[0];

  const suggestions = [];
  if (feedback.warning) {
    suggestions.push(feedback.warning);
  }
  if (feedback.suggestions && feedback.suggestions.length > 0) {
    suggestions.push(...feedback.suggestions);
  }

  if (zScore < 2 && suggestions.length === 0) {
    suggestions.push('Avoid common dictionary words, predictable sequences, or names.');
    suggestions.push('Try a multi-word passphrase like "orange sunset over calm water".');
  } else if (zScore >= 2 && suggestions.length === 0) {
    suggestions.push('Good passphrase strength.');
  }

  return {
    score: zScore,
    label: currentLevel.label,
    color: currentLevel.color,
    percent: currentLevel.percent,
    suggestions: suggestions.slice(0, 2),
    warning: feedback.warning || null,
    isValid: zScore >= 2 && password.length >= 12 && password.length <= 128,
  };
}
