import type { ProviderStatus } from "@/generated/prisma/enums";
import type {
  PROVIDER_METHODS,
  ProviderMethodId,
  ProviderValues,
} from "@/lib/providers";

export type ProviderCheck = {
  status: ProviderStatus;
  message: string | null;
};

export type ProviderRuntime = {
  env: Record<string, string>;
  files?: { path: string; content: string }[];
  args?: string[];
};

export type ProviderHandler<V = Record<string, string>> = {
  hint(values: V): string;
  check(values: V): Promise<ProviderCheck>;
  runtime(values: V): ProviderRuntime;
  renew?: { path: string; apply(values: V, content: string): V | null };
};

export type ProviderHandlers<Ids extends ProviderMethodId> = {
  [Id in Ids]: ProviderHandler<ProviderValues<(typeof PROVIDER_METHODS)[Id]>>;
};
