import { CONNECTORS } from "@/lib/connectors";

import { PageHeader } from "../_components/page-header";
import { ConnectorCard } from "./_components/connector-card";

export default function ConnectorsPage() {
  return (
    <main className="flex flex-1 overflow-y-auto">
      <div className="@container mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 md:px-6">
        <PageHeader
          title="Connectors"
          description="Connect the tools your team already uses to bring their context into your workspace."
        />
        <div className="grid grid-cols-1 gap-4 pb-6 @xl:grid-cols-2 @4xl:grid-cols-3">
          {Object.entries(CONNECTORS).map(([id, connector]) => (
            <ConnectorCard key={id} connector={connector} />
          ))}
        </div>
      </div>
    </main>
  );
}
