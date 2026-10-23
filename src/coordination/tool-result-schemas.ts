import { StringEnum } from "@earendil-works/pi-ai";
import { Type, type TProperties } from "typebox";
import { MESSAGE_TYPES } from "./protocol.ts";
import { TEAM_TOOL_RESULT_SCHEMA } from "./tool-results.ts";

const object = <T extends TProperties>(properties: T) => Type.Object(properties, { additionalProperties: false });
const count = Type.Integer({ minimum: 0 });
const nullableText = Type.Union([Type.String(), Type.Null()]);
const conditions = Type.Array(StringEnum(["waiting_offline", "budget_blocked", "paused", "uncertain"] as const));
const base = { schema: Type.Literal(TEAM_TOOL_RESULT_SCHEMA), conditions, guidance: Type.String() };
const delivery = object({
    recipient: object({ id: Type.String(), name: Type.String() }), presence: Type.String(),
    state: StringEnum(["pending", "claimed", "queued", "recorded", "uncertain", "cancelled"] as const),
    obligation: StringEnum(["none", "open", "answered", "resolved", "cancelled", "redirected"] as const),
    acknowledged: Type.Boolean(), error: nullableText, conditions,
    wake: object({ eligible: Type.Boolean(), reason: StringEnum(["request", "actionable_handoff", "requested_reply", "informational", "no_outstanding_request", "self"] as const) }),
    pauseReason: Type.String(),
});
const encodedText = Type.Union([Type.String(), object({ encoding: Type.Literal("base64"), data: Type.String() })]);
const messageFields = {
    id: Type.String(), roomId: Type.String(), threadId: Type.String(), sequence: count, type: StringEnum(MESSAGE_TYPES),
    subject: Type.String(), threadState: StringEnum(["open", "resolved"] as const), replyTo: nullableText, actionable: Type.Boolean(),
    author: object({ id: Type.String(), name: Type.String(), role: Type.String(), kind: StringEnum(["peer", "human"] as const) }),
    createdAt: Type.Number(), deliveries: Type.Array(delivery),
};
const message = object(messageFields);
const fullMessage = object({ ...messageFields, body: encodedText, references: Type.Array(encodedText) });
const summaryMessage = object({ ...messageFields, preview: Type.String() });
const status = object({
    ...base, operation: Type.Literal("status"), room: object({ id: Type.String(), name: Type.String(), paused: Type.Boolean() }),
    selfParticipantId: Type.String(), observedAt: Type.Number(), counts: object({ openRequests: count, openThreads: count, attention: count }),
    automation: object({ roomUsed: count, roomLimit: count, threadLimit: Type.Union([count, Type.Null()]), blocked: count, localHold: Type.Boolean() }),
    participants: Type.Array(object({
        id: Type.String(), name: Type.String(), role: Type.String(), presence: StringEnum(["connected", "disconnected", "left"] as const),
        runtime: StringEnum(["working", "idle", "waiting-for-user", "unknown"] as const), paused: Type.Boolean(), pauseReason: Type.String(), recovery: Type.Union([StringEnum(["human_continuation_or_explicit_resume", "inspect_then_explicit_resume"] as const), Type.Null()]), lastSeen: Type.Number(),
        counts: object({ pending: count, eligiblePending: count, unread: count, needsReply: count }),
        work: object({ summary: Type.String(), blocker: Type.String(), truncated: Type.Boolean(), omitted: Type.Optional(Type.Literal(true)) }), conditions,
    })),
    omissions: Type.Optional(object({ participantWork: count })),
});
const send = object({ ...base, operation: Type.Literal("send"), acceptance: Type.Literal("stored"), idempotencyKey: Type.String(), message });
const readMessage = object({ ...base, operation: Type.Literal("read"), kind: Type.Literal("message"), message: fullMessage });
const readPage = object({
    ...base, operation: Type.Literal("read"), kind: Type.Literal("page"), roomId: Type.String(),
    query: object({ threadId: Type.Optional(Type.String()), cursor: count, limit: count, history: Type.Boolean() }),
    items: Type.Array(summaryMessage), nextCursor: Type.Union([count, Type.Null()]),
});
const ack = object({ ...base, operation: Type.Literal("ack"), roomId: Type.String(), messageId: Type.String(), acknowledgement: Type.Literal("receipt"), taskComplete: Type.Literal(false), approval: Type.Literal(false) });
const truncated = (operation: "status" | "send" | "read" | "ack") => object({
    ...base, operation: Type.Literal(operation), truncated: Type.Literal(true),
    retry: object({ roomId: Type.Optional(Type.String()), messageId: Type.Optional(Type.String()), threadId: Type.Optional(Type.String()), cursor: Type.Optional(count), history: Type.Optional(Type.Boolean()), suggestedLimit: Type.Optional(count) }),
});

/** Public result DTO schemas, not broker/storage schemas. Match the post-sanitization, bounded output. */
export const TeamStatusOutput = Type.Union([status, truncated("status")]);
export const TeamSendOutput = Type.Union([send, truncated("send")]);
export const TeamReadOutput = Type.Union([readMessage, readPage, ack, truncated("read"), truncated("ack")]);
