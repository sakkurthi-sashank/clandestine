"use client";

import { ForgotPasswordForm } from "../components/forgot-password-form";

export default function ForgotPasswordPage() {
  return (
    <div className="pointer-events-auto relative z-10 flex w-full max-w-sm flex-col gap-6 text-white">
      <ForgotPasswordForm />
    </div>
  );
}
