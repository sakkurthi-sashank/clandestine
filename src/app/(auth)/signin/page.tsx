import { SignInForm } from "../components/signin-form";

export default function SignInPage() {
  return (
    <div className="pointer-events-auto relative z-10 flex w-full max-w-sm flex-col gap-6 text-white">
      <SignInForm />
    </div>
  );
}
