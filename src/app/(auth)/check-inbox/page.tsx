import { CheckInboxForm } from "../components/check-inbox-form";

export default async function CheckInboxPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>;
}) {
  const params = await searchParams;

  return (
    <div className="pointer-events-auto relative z-10 flex w-full max-w-sm flex-col gap-6">
      <CheckInboxForm email={params.email} />
    </div>
  );
}
