import { TriggerEditor } from "../_components/trigger-editor";

export default async function TriggerPage({
  params,
}: {
  params: Promise<{ key: string }>;
}) {
  const { key } = await params;

  return (
    <main className="flex flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 pt-6 md:px-6">
        <TriggerEditor triggerKey={key === "new" ? null : key} />
      </div>
    </main>
  );
}
