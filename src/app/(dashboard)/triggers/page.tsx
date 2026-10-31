import { Zap } from "lucide-react";

import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

import { PageHeader } from "../_components/page-header";

export default function TriggersPage() {
  return (
    <main className="flex flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 md:px-6">
        <PageHeader
          title="Triggers"
          description="Choose the events in Linear, GitHub and Slack that start your actions."
        />
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Zap strokeWidth={1.75} />
            </EmptyMedia>
            <EmptyTitle>No triggers yet</EmptyTitle>
            <EmptyDescription>
              Triggers you create will show up here.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      </div>
    </main>
  );
}
