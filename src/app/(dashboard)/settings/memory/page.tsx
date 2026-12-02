import { MemoryView } from "./_components/memory-view";

export default async function MemorySettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; add?: string }>;
}) {
  const params = await searchParams;
  const initialView = params.view === "suggestions" ? "suggestions" : "saved";
  const initialAdd = params.add === "true";
  return (
    <MemoryView
      key={`${initialView}-${initialAdd}`}
      initialView={initialView}
      initialAdd={initialAdd}
    />
  );
}
