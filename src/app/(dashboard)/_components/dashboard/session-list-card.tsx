import { SessionRow } from "../../sessions/_components/session-row";
import { DashboardCard } from "./dashboard-card";
import type { Overview } from "./types";

export function SessionListCard({
  title,
  description,
  sessions,
  empty,
  now,
}: {
  title: string;
  description?: string;
  sessions: Overview["recent"];
  empty: string;
  now: number;
}) {
  return (
    <DashboardCard
      title={title}
      description={description}
      href="/sessions"
      linkLabel="All sessions"
    >
      {sessions.length === 0 ? (
        <p className="text-muted-foreground border-t px-4 py-4 text-[13px]">
          {empty}
        </p>
      ) : (
        <ul className="divide-y border-t">
          {sessions.map((session) => (
            <SessionRow
              key={session.id}
              session={session}
              now={now}
              withDate
              href={`/sessions?session=${session.id}`}
            />
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}
