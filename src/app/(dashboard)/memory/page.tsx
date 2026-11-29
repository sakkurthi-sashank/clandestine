import { MemoryView } from "./_components/memory-view";

export default async function MemoryPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; add?: string }>;
}) {
  const params = await searchParams;
  const initialView = params.view === "suggestions" ? "suggestions" : "saved";
  const initialAdd = params.add === "true";
  return (
    <main className="flex flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 md:px-6">
        <MemoryView
          key={`${initialView}-${initialAdd}`}
          initialView={initialView}
          initialAdd={initialAdd}
        />
      </div>
    </main>
  );
}
