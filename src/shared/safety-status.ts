export const SAFETY_STATUS_EVENT = "pise:safety:status";
export const SAFETY_STATUS_REQUEST = "pise:safety:status-request";

export interface SafetyStatus {
    sessionId: string;
    promptsEnabled: boolean;
}

export function isSafetyStatus(value: unknown): value is SafetyStatus {
    if (!value || typeof value !== "object") return false;
    const status = value as Partial<SafetyStatus>;
    return typeof status.sessionId === "string" && typeof status.promptsEnabled === "boolean";
}
