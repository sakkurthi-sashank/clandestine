import { PageHeader } from "../_components/page-header";
import { SessionsView } from "./_components/sessions-view";

export default async function SessionsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { session } = await searchParams;

  return (
    <main className="flex flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 md:px-6">
        <PageHeader
          title="Sessions"
          description="Every task Clandestine works on, from the request that started it to the result it delivered."
        />
        <SessionsView
          initialSessionId={typeof session === "string" ? session : null}
        />
      </div>
    </main>
  );
}
