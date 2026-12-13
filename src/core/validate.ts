export class ValidationError extends Error {}

export function fail(path: string, message: string): never {
  throw new ValidationError(`${path}: ${message}`);
}

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function levenshtein(a: string, b: string): number {
  const prev = new Array(b.length + 1).fill(0).map((_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let last = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, last + (a[i - 1] === b[j - 1] ? 0 : 1));
      last = tmp;
    }
  }
  return prev[b.length];
}

export function checkKeys(value: unknown, known: string[], path: string): asserts value is Record<string, unknown> {
  if (!isObject(value)) fail(path, "expected an object");
  for (const key of Object.keys(value)) {
    if (known.includes(key)) continue;
    let best: [string, number] | null = null;
    for (const candidate of known) {
      const distance = levenshtein(key, candidate);
      if (!best || distance < best[1]) best = [candidate, distance];
    }
    const hint = best && best[1] <= 2 ? ` - did you mean "${best[0]}"?` : "";
    fail(path, `unknown key "${key}"${hint}`);
  }
}

export function str(obj: Record<string, unknown>, key: string, path: string): string {
  const value = obj[key];
  if (typeof value !== "string" || value.length === 0) fail(path, `"${key}" must be a non-empty string`);
  return value;
}

export function int(obj: Record<string, unknown>, key: string, path: string, min: number, max: number): number {
  const value = obj[key];
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
    fail(path, `"${key}" must be an integer from ${min} to ${max}, got ${String(value)}`);
  }
  return value;
}

export function oneOf(obj: Record<string, unknown>, key: string, path: string, choices: string[]): string {
  const value = str(obj, key, path);
  if (!choices.includes(value)) fail(path, `"${key}" must be one of ${choices.map((c) => `"${c}"`).join(", ")}`);
  return value;
}

export function ref(obj: Record<string, unknown>, key: string, path: string, registry: Set<string>, what: string): string {
  const value = str(obj, key, path);
  if (!registry.has(value)) fail(path, `unknown ${what} "${value}"`);
  return value;
}

export function hexColor(obj: Record<string, unknown>, key: string, path: string): string {
  const value = str(obj, key, path);
  if (!/^#[0-9a-fA-F]{6}$/.test(value)) fail(path, `"${key}" must be a hex color like "#7ec850"`);
  return value;
}

export function uniqueIds(entries: { id: string }[], path: string): void {
  const seen = new Set<string>();
  for (const entry of entries) {
    if (seen.has(entry.id)) fail(path, `duplicate id "${entry.id}"`);
    seen.add(entry.id);
  }
}
