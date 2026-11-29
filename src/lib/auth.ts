import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { magicLink, organization } from "better-auth/plugins";
import { Resend } from "resend";
import { env } from "@/env";
import {
  INVITATION_EXPIRES_IN_DAYS,
  roleWithArticle,
  toWorkspaceRole,
} from "@/lib/workspace";
import { revokeWorkspaceConnections } from "@/server/connectors";
import { db } from "@/server/db";
import { killSandbox } from "@/server/sessions/sandbox";

const resend = new Resend(env.RESEND_API_KEY);

async function sendEmail(email: { to: string; subject: string; html: string }) {
  const { error } = await resend.emails.send({
    from: env.RESEND_FROM_EMAIL,
    ...email,
  });
  if (error) throw new Error("Couldn't send the email. Please try again.");
}

const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ]!,
  );

export async function sendInvitationEmail({
  id,
  email,
  role,
  workspace,
  inviter,
}: {
  id: string;
  email: string;
  role: string | null;
  workspace: string;
  inviter: { name: string; email: string };
}) {
  const url = `${env.NEXT_PUBLIC_BASE_URL}/invite/${id}`;

  await sendEmail({
    to: email,
    subject: `${inviter.name} invited you to ${workspace}`,
    html: `<p>${escapeHtml(inviter.name)} (${escapeHtml(inviter.email)}) invited you to join <strong>${escapeHtml(workspace)}</strong> as ${roleWithArticle(toWorkspaceRole(role))}.</p><p><a href="${url}">Accept invitation</a></p><p>This invitation expires in ${INVITATION_EXPIRES_IN_DAYS} days. If you weren't expecting it, you can ignore this email.</p>`,
  });
}

export const auth = betterAuth({
  advanced: {
    cookiePrefix: "auth-token",
  },
  onAPIError: {
    errorURL: `${env.NEXT_PUBLIC_BASE_URL}/auth/error`,
  },
  plugins: [
    magicLink({
      sendMagicLink: async ({ email, url }) => {
        await sendEmail({
          to: email,
          subject: "Your sign-in link",
          html: `<p>Use this secure link to sign in:</p><p><a href="${url}">Sign in</a></p>`,
        });
      },
    }),
    organization({
      invitationExpiresIn: INVITATION_EXPIRES_IN_DAYS * 24 * 60 * 60,
      organizationHooks: {
        beforeDeleteOrganization: async ({ organization }) => {
          const sessions = await db.agentSession.findMany({
            where: { workspaceId: organization.id, sandboxId: { not: null } },
            select: { sandboxId: true },
          });
          await Promise.all([
            revokeWorkspaceConnections(organization.id),
            ...sessions.map(({ sandboxId }) =>
              sandboxId ? killSandbox(sandboxId).catch(() => undefined) : null,
            ),
          ]);
        },
      },
    }),
    nextCookies(),
  ],
  databaseHooks: {
    session: {
      create: {
        before: async (session) => {
          const membership = await db.member.findFirst({
            where: { userId: session.userId },
            orderBy: { createdAt: "asc" },
            select: { organizationId: true },
          });

          return {
            data: {
              ...session,
              activeOrganizationId: membership?.organizationId ?? null,
            },
          };
        },
      },
    },
  },
  database: prismaAdapter(db, {
    provider: "postgresql",
  }),
  emailAndPassword: {
    requireEmailVerification: true,
    enabled: true,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: "Reset your password",
        html: `<p>Use this link to reset your password:</p><p><a href="${url}">Reset password</a></p>`,
      });
    },
  },
  emailVerification: {
    sendVerificationEmail: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: "Verify your email",
        html: `<p>Use this link to verify your email address:</p><p><a href="${url}">Verify email</a></p>`,
      });
    },
    sendOnSignUp: true,
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
  },

  trustedOrigins: [env.NEXT_PUBLIC_BASE_URL],
  socialProviders: {
    google: {
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
      accessType: "offline",
      prompt: "select_account",
      overrideUserInfoOnSignIn: true,
    },
  },
  baseURL: env.NEXT_PUBLIC_BASE_URL,
});
