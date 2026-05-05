"use client";

import { Suspense } from "react";
import { ResetPasswordForm } from "../components/reset-password-form";

export default function ResetPasswordPage() {
  return (
    <div className="pointer-events-auto relative z-10 flex w-full max-w-sm flex-col gap-6 text-white">
      <Suspense>
        <ResetPasswordForm />
      </Suspense>
    </div>
  );
}
