export function readString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export function normalizeServiceStatus(value: unknown): "active" | "disabled" | "" {
  const status = readString(value).toLowerCase();

  if (status === "active" || status === "enabled") {
    return "active";
  }

  if (status === "disabled" || status === "inactive" || status === "suspended") {
    return "disabled";
  }

  return "";
}

export function readPositiveNumber(value: unknown) {
  const numberValue = typeof value === "number" ? value : Number(readString(value));
  return Number.isFinite(numberValue) && numberValue > 0 ? numberValue : null;
}

export function readBoolean(value: unknown, fallback: boolean) {
  if (typeof value === "boolean") {
    return value;
  }

  if (typeof value === "string") {
    if (value.toLowerCase() === "true") {
      return true;
    }

    if (value.toLowerCase() === "false") {
      return false;
    }
  }

  return fallback;
}

export function readPermissions(value: unknown, fallback: string[]) {
  if (!Array.isArray(value)) {
    return fallback;
  }

  const permissions = value
    .map((permission) => readString(permission))
    .filter(Boolean);

  return permissions.length > 0 ? permissions : fallback;
}

export function readStringArray(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.map((item) => readString(item)).filter(Boolean);
}

export function readRecord(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  return value as Record<string, unknown>;
}
