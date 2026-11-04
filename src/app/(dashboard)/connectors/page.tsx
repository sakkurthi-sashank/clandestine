import { connectorCallbackSchema } from "@/lib/connectors";

import { PageHeader } from "../_components/page-header";
import { ConnectorGrid } from "./_components/connector-grid";

export default async function ConnectorsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const callback = connectorCallbackSchema.safeParse(await searchParams);

  return (
    <main className="flex flex-1 overflow-y-auto">
      <div className="@container mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 md:px-6">
        <PageHeader
          title="Connectors"
          description="Connect the tools your team already uses to bring their context into your workspace."
        />
        <ConnectorGrid callback={callback.success ? callback.data : null} />
      </div>
    </main>
  );
}
