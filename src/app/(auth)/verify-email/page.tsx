import { VerifyEmailForm } from "../components/verify-email-form";

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>;
}) {
  const params = await searchParams;

  return (
    <div className="pointer-events-auto relative z-10 flex w-full max-w-sm flex-col gap-6 text-white">
      <VerifyEmailForm email={params.email} />
    </div>
  );
}
