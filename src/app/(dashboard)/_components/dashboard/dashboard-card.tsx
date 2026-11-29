import Link from "next/link";

import { cn } from "@/lib/utils";

export function DashboardCard({
  title,
  description,
  href,
  linkLabel,
  className,
  children,
}: {
  title: string;
  description?: string;
  href?: string;
  linkLabel?: string;
  className?: string;
  children: React.ReactNode;
}) {
  const headingId = `dashboard-${title.toLowerCase().replace(/\W+/g, "-")}`;

  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        "bg-card flex min-w-0 flex-col overflow-hidden rounded-xl border",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3 px-4 pt-4 pb-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id={headingId} className="text-sm font-medium">
            {title}
          </h2>
          {description && (
            <p className="text-muted-foreground text-[13px]">{description}</p>
          )}
        </div>
        {href && (
          <Link
            href={href}
            className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 shrink-0 rounded-sm text-[13px] font-medium transition-colors duration-150 outline-none focus-visible:ring-3"
          >
            {linkLabel ?? "View all"}
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}
