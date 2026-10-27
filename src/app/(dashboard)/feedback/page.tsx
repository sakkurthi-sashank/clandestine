"use client";

import Link from "next/link";
import { useState } from "react";

import { SuccessState } from "@/components/success-state";
import { Button } from "@/components/ui/button";

import { PageHeader } from "../_components/page-header";
import { FeedbackForm } from "./_components/feedback-form";

export default function FeedbackPage() {
  const [submitted, setSubmitted] = useState(false);

  return (
    <main className="flex flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-4 py-8 md:px-6">
        {submitted ? (
          <SuccessState
            title="Thanks for your feedback"
            description="We read every submission. It helps us decide what to build and fix next."
          >
            <Button variant="outline" onClick={() => setSubmitted(false)}>
              Send more feedback
            </Button>
            <Button asChild>
              <Link href="/">Go to dashboard</Link>
            </Button>
          </SuccessState>
        ) : (
          <>
            <PageHeader
              title="Feedback"
              description="Tell us what's working, what isn't, and what you'd like to see next."
            />
            <FeedbackForm onSuccess={() => setSubmitted(true)} />
          </>
        )}
      </div>
    </main>
  );
}
