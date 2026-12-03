export const NAME_MIN = 3;
export const NAME_MAX = 30;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX_BYTES = 72;
export const EMAIL_MAX = 254;
export const REQUEST_TIMEOUT_MS = 15000;

const EMAIL_RE = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)*\.[^\s@.]{2,}$/;

const byteLength = (value) => new TextEncoder().encode(value).length;

export function validateEmail(value) {
  const email = value.trim();
  if (!email) return "Enter your email address.";
  if (email.length > EMAIL_MAX) return "That email address is too long.";
  if (!EMAIL_RE.test(email)) return "Enter a valid email address, like you@university.dz.";
  return "";
}

export function validateName(value) {
  const name = value.trim();
  if (!name) return "Enter your full name.";
  if (name.length < NAME_MIN) return `Name must be at least ${NAME_MIN} characters.`;
  if (name.length > NAME_MAX) return `Name must be ${NAME_MAX} characters or fewer.`;
  return "";
}

export function validateNewPassword(value) {
  if (!value) return "Create a password.";
  if (value.length < PASSWORD_MIN) return `Password must be at least ${PASSWORD_MIN} characters.`;
  if (byteLength(value) > PASSWORD_MAX_BYTES) {
    return `Password is too long. Use ${PASSWORD_MAX_BYTES} characters or fewer (non-Latin letters count extra).`;
  }
  return "";
}

export function validateConfirmPassword(password, confirm) {
  if (!confirm) return "Confirm your password.";
  if (password !== confirm) return "Passwords do not match.";
  return "";
}

/** Turns an axios error into one clear sentence for the form's alert area. */
export function getServerError(err) {
  if (err?.response) {
    const { status, data } = err.response;
    if (status === 429) return "Too many attempts. Wait a moment and try again.";
    if (status >= 500) return "Something went wrong on our side. Try again in a moment.";
    const message = data?.message || data?.error;
    if (typeof message === "string" && message.trim()) return message;
    return "We could not complete that request. Check your details and try again.";
  }
  if (err?.code === "ECONNABORTED") return "The request took too long. Try again.";
  if (err?.request) return "Cannot reach the server. Check your connection and try again.";
  return "Something went wrong. Try again.";
}
