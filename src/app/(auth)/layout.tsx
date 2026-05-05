import { BrandLogo } from "@/components/brand-logo";

export default function AuthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="relative flex min-h-svh flex-col items-center justify-center gap-6 p-6 md:p-10">
      <div className="fixed top-4 left-4">
        <BrandLogo />
      </div>
      {children}
    </div>
  );
}
