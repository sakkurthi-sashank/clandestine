import { connectorIdSchema } from "@/lib/connectors";

import { PageHeader } from "../_components/page-header";
import { ActivityFeed } from "./_components/activity-feed";

export default async function ActivityPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const connector = connectorIdSchema.safeParse((await searchParams).connector);

  return (
    <main className="flex flex-1 overflow-y-auto">
      <div className="@container mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 md:px-6">
        <PageHeader
          title="Activity"
          description="A live log of what's happening in your workspace, from mentions and replies in your connected tools to changes in their access."
        />
        <ActivityFeed connector={connector.success ? connector.data : null} />
      </div>
    </main>
  );
}
