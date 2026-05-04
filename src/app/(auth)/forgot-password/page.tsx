"use client";

import { ForgotPasswordForm } from "../components/forgot-password-form";

export default function ForgotPasswordPage() {
  return (
    <div className="relative flex min-h-svh flex-col items-center justify-center gap-6 p-6 md:p-10">
      <div className="pointer-events-auto relative z-10 flex w-full max-w-sm flex-col gap-6 text-white">
        <ForgotPasswordForm />
      </div>
    </div>
  );
}
