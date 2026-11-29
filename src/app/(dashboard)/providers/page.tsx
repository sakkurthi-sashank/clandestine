import { ProvidersView } from "./_components/providers-view";

export default function ProvidersPage() {
  return (
    <main className="flex flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 md:px-6">
        <ProvidersView />
      </div>
    </main>
  );
}
