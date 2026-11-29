import { MemoryView } from "./_components/memory-view";

export default function MemoryPage() {
  return (
    <main className="flex flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 md:px-6">
        <MemoryView />
      </div>
    </main>
  );
}
