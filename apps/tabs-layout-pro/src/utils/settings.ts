import type { LayoutSettings } from "../types";
import { normalizeLayoutSettings } from "./gridLayout";
import { AppError } from "./errors";
export const LAYOUT_SETTINGS_KEY = "layoutSettings";
export type SettingsField =
  | keyof LayoutSettings
  | `margins.${keyof LayoutSettings["margins"]}`;
export function fieldValue(
  settings: LayoutSettings,
  field: SettingsField,
): unknown {
  return field.startsWith("margins.")
    ? settings.margins[field.slice(8) as keyof LayoutSettings["margins"]]
    : settings[field as keyof LayoutSettings];
}
export function overlaySettings(
  current: LayoutSettings,
  draft: LayoutSettings,
  fields: SettingsField[],
): LayoutSettings {
  const next = structuredClone(current);
  for (const field of fields) {
    if (field.startsWith("margins."))
      next.margins[field.slice(8) as keyof LayoutSettings["margins"]] =
        fieldValue(draft, field) as number;
    else Object.assign(next, { [field]: fieldValue(draft, field) });
  }
  return next;
}
export function mergeSettings(
  current: LayoutSettings,
  base: LayoutSettings,
  draft: LayoutSettings,
  fields: SettingsField[],
): LayoutSettings {
  for (const field of fields) {
    if (
      JSON.stringify(fieldValue(current, field)) !==
      JSON.stringify(fieldValue(base, field))
    )
      throw new AppError("conflict");
  }
  return normalizeLayoutSettings(overlaySettings(current, draft, fields));
}
export function createQueue() {
  let pending: Promise<unknown> = Promise.resolve();
  return <T>(run: () => Promise<T>): Promise<T> => {
    const operation = pending.then(run);
    pending = operation.catch(() => undefined);
    return operation;
  };
}
