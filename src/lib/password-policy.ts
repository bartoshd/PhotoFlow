export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 128;

export interface PasswordRule {
  id: "length" | "uppercase" | "lowercase" | "digit" | "special" | "noSpaces";
  label: string;
  test: (password: string) => boolean;
}

export const PASSWORD_RULES: PasswordRule[] = [
  {
    id: "length",
    label: `Щонайменше ${PASSWORD_MIN_LENGTH} символів`,
    test: (pw) => pw.length >= PASSWORD_MIN_LENGTH && pw.length <= PASSWORD_MAX_LENGTH,
  },
  {
    id: "uppercase",
    label: "Мінімум 1 велика літера (A–Z)",
    test: (pw) => /\p{Lu}/u.test(pw),
  },
  {
    id: "lowercase",
    label: "Мінімум 1 мала літера (a–z)",
    test: (pw) => /\p{Ll}/u.test(pw),
  },
  {
    id: "digit",
    label: "Мінімум 1 цифра (0–9)",
    test: (pw) => /\d/.test(pw),
  },
  {
    id: "special",
    label: "Мінімум 1 спецсимвол (!@#$%^&*…)",
    test: (pw) => /[^\p{L}\p{N}\s]/u.test(pw),
  },
  {
    id: "noSpaces",
    label: "Без пробілів",
    test: (pw) => pw.length > 0 && !/\s/.test(pw),
  },
];

export function evaluatePasswordStrength(password: string) {
  const checks = PASSWORD_RULES.map((rule) => ({
    id: rule.id,
    label: rule.label,
    passed: rule.test(password),
  }));
  const passedCount = checks.filter((c) => c.passed).length;
  return {
    checks,
    passedCount,
    totalCount: checks.length,
    allPassed: passedCount === checks.length,
  };
}

export function getPasswordValidationError(password: string): string | null {
  if (password.length < PASSWORD_MIN_LENGTH) {
    return `Пароль має містити щонайменше ${PASSWORD_MIN_LENGTH} символів`;
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    return `Пароль не може перевищувати ${PASSWORD_MAX_LENGTH} символів`;
  }
  if (/\s/.test(password)) {
    return "Пароль не повинен містити пробілів";
  }
  if (!/\p{Lu}/u.test(password)) {
    return "Пароль має містити хоча б одну велику літеру";
  }
  if (!/\p{Ll}/u.test(password)) {
    return "Пароль має містити хоча б одну малу літеру";
  }
  if (!/\d/.test(password)) {
    return "Пароль має містити хоча б одну цифру";
  }
  if (!/[^\p{L}\p{N}\s]/u.test(password)) {
    return "Пароль має містити хоча б один спецсимвол (!@#$%^&*...)";
  }
  return null;
}

export function generateStrongPassword(length = 14): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const special = "!@#$%^&*-_+=";
  const all = upper + lower + digits + special;

  const pick = (pool: string) => {
    if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      return pool[buf[0] % pool.length];
    }
    return pool[Math.floor(Math.random() * pool.length)];
  };

  const chars = [pick(upper), pick(lower), pick(digits), pick(special)];
  while (chars.length < Math.max(length, PASSWORD_MIN_LENGTH)) {
    chars.push(pick(all));
  }

  for (let i = chars.length - 1; i > 0; i--) {
    const j =
      typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function"
        ? crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1)
        : Math.floor(Math.random() * (i + 1));
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}
