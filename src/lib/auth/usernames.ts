export const USERNAME_PATTERN = /^[a-z0-9][a-z0-9._-]{2,29}$/;

export function normalizeUsername(value: string) {
  return value.trim().toLowerCase();
}

export function validateUsername(value: string) {
  const username = normalizeUsername(value);
  if (!USERNAME_PATTERN.test(username)) {
    return { username, error: "Use 3–30 characters: lowercase letters, numbers, dots, underscores, or hyphens." };
  }
  return { username, error: null };
}

export function isEmailIdentifier(value: string) {
  return value.includes("@");
}
