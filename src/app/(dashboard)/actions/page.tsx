import { CirclePlay } from "lucide-react";

import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

import { PageHeader } from "../_components/page-header";
import { ActionsTable } from "./_components/actions-table";
import { SAMPLE_ACTIONS } from "./_components/sample-actions";

export default function ActionsPage() {
  return (
    <main className="flex flex-1 overflow-y-auto">
      <div className="@container mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 md:px-6">
        <PageHeader
          title="Actions"
          description="See every action your workspace has run, what triggered it and how it went."
        />
        {SAMPLE_ACTIONS.length ? (
          <ActionsTable data={SAMPLE_ACTIONS} />
        ) : (
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <CirclePlay strokeWidth={1.75} />
              </EmptyMedia>
              <EmptyTitle>No actions yet</EmptyTitle>
              <EmptyDescription>
                Actions you create will show up here.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
      </div>
    </main>
  );
}
