import Image from "next/image";

import { cn } from "@/lib/utils";

export const BrandLogo = ({
  height = 36,
  width = 150,
}: {
  height?: number;
  width?: number;
}) => {
  return (
    <div className="flex items-center" aria-label="Clandestine" role="img">
      <Image
        src="/dark-logo.svg"
        alt="Clandestine"
        width={width}
        height={height}
        priority
        className="block dark:hidden"
      />
      <Image
        src="/light-logo.svg"
        alt="Clandestine"
        width={width}
        height={height}
        priority
        className="hidden dark:block"
      />
    </div>
  );
};

export const BrandMark = ({ className }: { className?: string }) => {
  return (
    <svg
      viewBox="0 5 38 38"
      xmlns="http://www.w3.org/2000/svg"
      fill="currentColor"
      aria-hidden="true"
      className={cn("text-primary", className)}
    >
      <path d="m14.25 5c0 7.8701-6.37994 14.25-14.25 14.25v9.5h14.25v14.25h9.5c0-7.8701 6.3799-14.25 14.25-14.25v-9.5h-14.25v-14.25z" />
    </svg>
  );
};
