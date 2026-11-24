import { AppError } from "./errors.js";

export interface CursorPayload {
  createdAt: string;
  id: string;
}

export function encodeCursor(p: CursorPayload): string {
  return Buffer.from(JSON.stringify(p), "utf8").toString("base64url");
}

export function decodeCursor(raw: string | undefined): CursorPayload | null {
  if (raw === undefined) return null;
  try {
    const parsed = JSON.parse(Buffer.from(raw, "base64url").toString("utf8")) as unknown;
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      typeof (parsed as CursorPayload).createdAt === "string" &&
      typeof (parsed as CursorPayload).id === "string"
    ) {
      return parsed as CursorPayload;
    }
  } catch {
    // fall through
  }
  throw new AppError(400, "invalid_cursor", "Cursor is malformed");
}
