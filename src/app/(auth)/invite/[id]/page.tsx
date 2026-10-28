import { AcceptInvite } from "../../components/accept-invite";

export default async function InvitePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <div className="pointer-events-auto relative z-10 flex w-full max-w-sm flex-col gap-6">
      <AcceptInvite invitationId={id} />
    </div>
  );
}
