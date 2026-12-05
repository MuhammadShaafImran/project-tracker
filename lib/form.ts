/** Small FormData readers shared by server actions. */

export function text(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

export function optionalText(formData: FormData, key: string): string | null {
  const value = text(formData, key);
  return value.length > 0 ? value : null;
}

export function checkbox(formData: FormData, key: string): boolean {
  const value = formData.get(key);
  return value === "on" || value === "true" || value === "1";
}

export function intInRange(formData: FormData, key: string, min: number, max: number, fallback: number): number {
  const parsed = Number.parseInt(text(formData, key), 10);
  if (Number.isNaN(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

export function oneOf<T extends string>(formData: FormData, key: string, allowed: readonly T[], fallback: T): T {
  const value = text(formData, key) as T;
  return allowed.includes(value) ? value : fallback;
}

export function percentToScore(value: string): number {
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed)) return 0;
  return Math.min(100, Math.max(0, parsed));
}
