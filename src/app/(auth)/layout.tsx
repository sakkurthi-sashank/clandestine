import Image from "next/image";

import { BrandLogo } from "@/components/brand-logo";

export default function AuthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="bg-background min-h-svh lg:grid lg:grid-cols-2">
      <div className="relative hidden min-h-svh overflow-hidden lg:block">
        <Image
          src="/auth-background.png"
          alt=""
          fill
          priority
          className="object-cover"
        />
      </div>
      <div className="bg-background flex min-h-svh flex-col">
        <div className="p-6">
          <BrandLogo />
        </div>
        <div className="flex flex-1 items-center justify-center px-6 pt-6 pb-10 sm:px-10">
          {children}
        </div>
      </div>
    </div>
  );
}
