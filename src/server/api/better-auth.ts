import { TRPCError } from "@trpc/server";
import { APIError } from "better-auth/api";

const STATUS_TO_CODE: Partial<Record<string, TRPCError["code"]>> = {
  BAD_REQUEST: "BAD_REQUEST",
  UNAUTHORIZED: "FORBIDDEN",
  FORBIDDEN: "FORBIDDEN",
  NOT_FOUND: "NOT_FOUND",
  CONFLICT: "CONFLICT",
  TOO_MANY_REQUESTS: "TOO_MANY_REQUESTS",
};

const MESSAGES: Partial<Record<string, string>> = {
  USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION: "Already a member.",
  USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION:
    "Already invited. Resend the invite from the members list.",
  YOU_CANNOT_LEAVE_THE_ORGANIZATION_AS_THE_ONLY_OWNER:
    "A workspace needs at least one owner. Make someone else an owner first.",
  YOU_CANNOT_LEAVE_THE_ORGANIZATION_WITHOUT_AN_OWNER:
    "A workspace needs at least one owner. Make someone else an owner first.",
  YOU_ARE_NOT_THE_RECIPIENT_OF_THE_INVITATION:
    "This invitation was sent to a different email address.",
  INVITATION_NOT_FOUND: "This invitation is no longer valid.",
  ORGANIZATION_SLUG_ALREADY_TAKEN: "That workspace name is taken. Try another.",
};

function toWorkspaceCopy(message: string) {
  return message.replace(/organization/gi, (match) =>
    match.startsWith("O") ? "Workspace" : "workspace",
  );
}

export async function callAuth<T>(request: () => Promise<T>): Promise<T> {
  try {
    return await request();
  } catch (error) {
    if (!(error instanceof APIError)) throw error;

    const code = typeof error.body?.code === "string" ? error.body.code : "";
    throw new TRPCError({
      code: STATUS_TO_CODE[error.status] ?? "INTERNAL_SERVER_ERROR",
      message: MESSAGES[code] ?? toWorkspaceCopy(error.body?.message ?? ""),
      cause: error,
    });
  }
}
