import { BrandLogo } from "@/components/brand-logo";
import { FlickeringGrid } from "@/components/ui/flickering-grid";
import Link from "next/link";

export default function AuthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="bg-background min-h-svh lg:grid lg:grid-cols-2">
      <div className="relative hidden min-h-svh overflow-hidden lg:block">
        <FlickeringGrid
          className="absolute inset-0 z-0 size-full"
          squareSize={4}
          gridGap={6}
          color="#6B7280"
          maxOpacity={0.5}
          flickerChance={0.1}
        />
      </div>
      <div className="bg-background flex min-h-svh flex-col">
        <div className="p-6">
          <Link
            href="/"
            aria-label="Go to home"
            className="focus-visible:ring-ring/50 inline-flex rounded-sm outline-none focus-visible:ring-3"
          >
            <BrandLogo />
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center px-6 pt-6 pb-10 sm:px-10">
          {children}
        </div>
      </div>
    </div>
  );
}
