import { SignUpForm } from "../components/signup-form";

export default function SignUpPage() {
  return (
    <div className="pointer-events-auto relative z-10 flex w-full max-w-sm flex-col gap-6 text-white">
      <SignUpForm />
    </div>
  );
}
