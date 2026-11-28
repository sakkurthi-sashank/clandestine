import { z } from "zod";

export const activityDetailsSchema = z.array(
  z.object({ label: z.string().min(1), value: z.string().min(1) }),
);

export type ActivityDetail = z.infer<typeof activityDetailsSchema>[number];
