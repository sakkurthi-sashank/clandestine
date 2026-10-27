"use client";

import Link from "next/link";
import { useState } from "react";

import { SuccessState } from "@/components/success-state";
import { Button } from "@/components/ui/button";
import type { SupportRequestInput } from "@/lib/schemas/support";

import { PageHeader } from "../_components/page-header";
import { SupportForm } from "./_components/support-form";

export default function HelpPage() {
  const [request, setRequest] = useState<SupportRequestInput | null>(null);

  return (
    <main className="flex flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-4 py-8 md:px-6">
        {request ? (
          <SuccessState
            title="Request received"
            description={
              <>
                Thanks for reaching out about{" "}
                <span className="text-foreground font-medium">
                  &ldquo;{request.subject}&rdquo;
                </span>
                . We&apos;ll get back to you by email as soon as we can.
              </>
            }
          >
            <Button variant="outline" onClick={() => setRequest(null)}>
              Send another request
            </Button>
            <Button asChild>
              <Link href="/">Go to dashboard</Link>
            </Button>
          </SuccessState>
        ) : (
          <>
            <PageHeader
              title="Help"
              description={
                <>
                  Have a question or running into an issue? Send us a message.
                  For ideas and suggestions,{" "}
                  <Link
                    href="/feedback"
                    className="hover:text-primary underline underline-offset-4"
                  >
                    share feedback
                  </Link>{" "}
                  instead.
                </>
              }
            />
            <SupportForm onSuccess={setRequest} />
          </>
        )}
      </div>
    </main>
  );
}
