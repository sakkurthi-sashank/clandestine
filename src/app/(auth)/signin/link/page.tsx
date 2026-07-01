import { MagicLinkEmailForm } from "../../components/magic-link-email";

export default function SignInWithLinkPage() {
  return (
    <div className="pointer-events-auto relative z-10 flex w-full max-w-sm flex-col gap-6">
      <MagicLinkEmailForm />
    </div>
  );
}
