import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { prisma } from "@/services/db";
import { nextCookies } from "better-auth/next-js";
import { magicLink } from "better-auth/plugins";
import { Resend } from "resend";
import { env } from "@/env";

const resend = new Resend(env.RESEND_API_KEY);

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
        await resend.emails.send({
          from: env.RESEND_FROM_EMAIL,
          to: email,
          subject: "Your sign-in link",
          html: `<p>Use this secure link to sign in:</p><p><a href="${url}">Sign in</a></p>`,
        });
      },
    }),
    nextCookies(),
  ],
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  emailAndPassword: {
    requireEmailVerification: true,
    enabled: true,
    sendResetPassword: async ({ user, url }) => {
      await resend.emails.send({
        from: env.RESEND_FROM_EMAIL,
        to: user.email,
        subject: "Reset your password",
        html: `<p>Use this link to reset your password:</p><p><a href="${url}">Reset password</a></p>`,
      });
    },
  },
  emailVerification: {
    sendVerificationEmail: async ({ user, url }) => {
      await resend.emails.send({
        from: env.RESEND_FROM_EMAIL,
        to: user.email,
        subject: "Verify your email",
        html: `<p>Use this link to verify your email address:</p><p><a href="${url}">Verify email</a></p>`,
      });
    },
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
  },

  trustedOrigins: [env.NEXT_PUBLIC_BASE_URL],
  socialProviders: {
    google: {
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
      accessType: "offline",
      prompt: "select_account",
    },
  },
  baseURL: env.NEXT_PUBLIC_BASE_URL,
});
