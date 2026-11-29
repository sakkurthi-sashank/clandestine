import { Suspense } from "react";

import { DashboardView } from "./_components/dashboard/dashboard-view";

export default function Home() {
  return (
    <main className="flex flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 md:px-6">
        <Suspense>
          <DashboardView />
        </Suspense>
      </div>
    </main>
  );
}
