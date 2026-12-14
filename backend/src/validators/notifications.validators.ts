import { z } from "zod";
import { NOTIFICATION_TYPES } from "../constants.js";
import { listQuerySchema } from "../utils/pagination.js";

// Newest first. `types` narrows the list to some kinds, for the filter in the panel:
// "reservation_new,reservation_cancelled" for the reservations group.
export const listNotificationsQuery = listQuerySchema(["createdAt"] as const).extend({
  types: z
    .string()
    .optional()
    .transform((value) => (value ? value.split(",") : undefined))
    .pipe(z.array(z.enum(NOTIFICATION_TYPES)).optional()),
  unread: z.enum(["true"]).optional(),
});

export type ListNotificationsQuery = z.infer<typeof listNotificationsQuery>;
