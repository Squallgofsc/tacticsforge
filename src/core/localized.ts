export type LocalizedText = string | Record<string, string>;

let languages: string[] = ["fr"];
let current = "fr";
const warned = new Set<string>();

export function configureLanguages(list: string[], preferred?: string): void {
  languages = list.length > 0 ? list : ["fr"];
  current = preferred !== undefined && languages.includes(preferred) ? preferred : languages[0];
}

export function setContentLocale(locale: string): boolean {
  if (!languages.includes(locale)) return false;
  current = locale;
  return true;
}

export function getContentLocale(): string {
  return current;
}

export function getContentLanguages(): string[] {
  return [...languages];
}

export function getDefaultLocale(): string {
  return languages[0];
}

export function resolveText(value: LocalizedText, context = "text"): string {
  if (typeof value === "string") return value;
  const direct = value[current];
  if (direct !== undefined) return direct;
  const key = `${context}#${current}`;
  if (!warned.has(key)) {
    warned.add(key);
    console.error(`[i18n] missing translation "${current}" for ${context}; falling back to "${languages[0]}".`);
  }
  return value[languages[0]] ?? Object.values(value)[0] ?? "";
}

export function defaultText(value: LocalizedText): string {
  return typeof value === "string" ? value : value[languages[0]] ?? Object.values(value)[0] ?? "";
}
