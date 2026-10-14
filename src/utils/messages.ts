import type {
  LayoutSettings,
  ArrangeWindowsResult,
  WindowLayout,
} from "../types";
import type { SettingsField } from "./settings";
import type { ErrorInfo } from "./errors";
import { AppError } from "./errors";
export type Request =
  | { action: "select-layout" | "remove-layout"; layoutId: string }
  | { action: "restore-layouts" }
  | {
      action: "update-settings" | "apply-settings";
      base: LayoutSettings;
      draft: LayoutSettings;
      fields: SettingsField[];
    }
  | {
      action: "arrange-windows";
      layoutId?: string;
      preserveWindowSlots?: boolean;
    }
  | {
      action: "arrange-layout-slot";
      layoutId: string;
      slotIndex: number;
      moveOnlyCurrent: boolean;
    }
  | { action: "capture-layout" };
export interface AppliedSettingsResult {
  settings: LayoutSettings;
  arrangement?: ArrangeWindowsResult;
  error?: ErrorInfo;
}
export interface Results {
  "apply-settings": AppliedSettingsResult;
  "select-layout": LayoutSettings;
  "remove-layout": LayoutSettings;
  "restore-layouts": LayoutSettings;
  "update-settings": LayoutSettings;
  "arrange-windows": ArrangeWindowsResult;
  "arrange-layout-slot": ArrangeWindowsResult;
  "capture-layout": { layout: WindowLayout; hasOverlaps: boolean };
}
export type Response<T> =
  | { success: true; result: T }
  | { success: false; error: ErrorInfo };
export async function request<A extends Request["action"]>(
  message: Extract<Request, { action: A }> | (Request & { action: A }),
): Promise<Results[A]> {
  const response: Response<Results[A]> =
    await chrome.runtime.sendMessage(message);
  if (!response || !response.success) {
    const info =
      response && !response.success
        ? response.error
        : { code: "unexpected" as const };
    throw new AppError(info.code, info.params);
  }
  return response.result;
}
export async function selectThenApply(
  select: () => Promise<unknown>,
  apply: () => Promise<unknown>,
) {
  await select();
  await apply();
}
