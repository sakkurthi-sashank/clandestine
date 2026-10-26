import type { LucideIcon } from "lucide-react";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

export function ErrorState({
  icon: Icon,
  title,
  description,
  code,
  children,
}: {
  icon: LucideIcon;
  title: string;
  description: React.ReactNode;
  code?: string;
  children?: React.ReactNode;
}) {
  return (
    <main className="bg-background flex min-h-svh p-6">
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Icon />
          </EmptyMedia>
          <EmptyTitle>{title}</EmptyTitle>
          <EmptyDescription>{description}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          {children && <div className="flex gap-2">{children}</div>}
          {code && (
            <p className="text-muted-foreground font-mono text-xs break-all">
              {code}
            </p>
          )}
        </EmptyContent>
      </Empty>
    </main>
  );
}
