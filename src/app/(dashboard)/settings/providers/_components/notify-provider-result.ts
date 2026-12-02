import { toast } from "sonner";

import type { ProviderStatus } from "@/generated/prisma/enums";

type Result = {
  name: string;
  status: ProviderStatus;
  statusMessage: string | null;
};

export function notifyProviderSaved(
  { name, status, statusMessage }: Result,
  verb: "added" | "updated",
) {
  if (status === "VERIFIED") {
    toast.success(`${name} ${verb}`);
  } else {
    toast.warning(`${name} ${verb}, but not verified`, {
      description: statusMessage,
    });
  }
}

export function notifyProviderChecked({ name, status, statusMessage }: Result) {
  if (status === "VERIFIED") {
    toast.success(`${name} is working`);
  } else if (status === "UNVERIFIED") {
    toast.warning(`Couldn't verify ${name}`, { description: statusMessage });
  } else {
    toast.error(`${name} was rejected`, { description: statusMessage });
  }
}
