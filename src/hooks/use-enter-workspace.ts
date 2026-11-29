"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

export function useEnterWorkspace() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return async () => {
    await queryClient.resetQueries();
    router.push("/");
  };
}
