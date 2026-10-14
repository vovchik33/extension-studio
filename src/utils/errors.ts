export type ErrorCode =
  | "conflict"
  | "unknownLayout"
  | "unknownSlot"
  | "noWindow"
  | "noDisplay"
  | "bounds"
  | "margins"
  | "smallSlot"
  | "invalidObject"
  | "finiteNumber"
  | "positionStart"
  | "positionSize"
  | "positionArea"
  | "layoutArray"
  | "layoutCount"
  | "layoutId"
  | "duplicateId"
  | "windowCount"
  | "totalWindows"
  | "outsideArea"
  | "invalidJson"
  | "unexpected";
export interface ErrorInfo {
  code: ErrorCode;
  params?: Record<string, string | number>;
}
export class AppError extends Error {
  constructor(
    public code: ErrorCode,
    public params: ErrorInfo["params"] = {},
  ) {
    super(code);
  }
}
export function errorInfo(error: unknown): ErrorInfo {
  if (error instanceof AppError)
    return { code: error.code, params: error.params };
  console.error("Tabs Layout Pro operation failed", error);
  return { code: "unexpected" };
}
