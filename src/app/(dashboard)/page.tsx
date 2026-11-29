import { DashboardView } from "./_components/dashboard/dashboard-view";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { range } = await searchParams;

  return (
    <main className="flex flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 md:px-6">
        <DashboardView
          initialRange={range === "30d" || range === "90d" ? range : "7d"}
        />
      </div>
    </main>
  );
}
