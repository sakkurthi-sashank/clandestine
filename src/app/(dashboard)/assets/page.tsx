import { Images, Plus, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function AssetsPage() {
  return (
    <main className="flex flex-1 overflow-auto">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8 md:px-6">
        <header className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight">Assets</h1>
          <p className="text-muted-foreground max-w-2xl text-base leading-7">
            Organize reusable assets and keep them ready for future workflows.
          </p>
        </header>

        <div className="flex w-full flex-col items-center justify-between gap-3 sm:flex-row">
          <div className="relative w-full sm:max-w-md">
            <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
            <Input placeholder="Search assets" className="pl-9" />
          </div>
          <Button className="w-full sm:w-auto">
            <Plus className="size-4" />
            Add Asset
          </Button>
        </div>

        <div className="text-muted-foreground flex flex-col items-center justify-center gap-3 rounded-lg border p-8 text-center text-sm">
          <div className="bg-muted text-muted-foreground flex size-10 items-center justify-center rounded-md">
            <Images className="size-5" />
          </div>
          <p>No assets yet. The asset library UI will be added here.</p>
        </div>
      </div>
    </main>
  );
}
