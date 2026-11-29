import type { RouterOutputs } from "@/trpc/react";

export type SessionsPage = RouterOutputs["sessions"]["list"];

export type SessionSummary = SessionsPage["items"][number];

export type SessionDetail = RouterOutputs["sessions"]["get"];

export type SessionStatus = SessionSummary["status"];
