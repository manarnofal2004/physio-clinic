import { Router } from "express";
import {
  countUnread,
  listNotifications,
  markAllRead,
  markRead,
} from "../controllers/notifications.controller.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { idParams } from "../validators/common.js";
import { listNotificationsQuery } from "../validators/notifications.validators.js";

// The admin's notification bell: what is new in the clinic.
export const notificationsRouter = Router();

notificationsRouter.use(authenticate, authorize("admin"));

notificationsRouter.get("/", validate({ query: listNotificationsQuery }), listNotifications);
notificationsRouter.get("/unread-count", countUnread);
notificationsRouter.post("/read-all", markAllRead);
notificationsRouter.post("/:id/read", validate({ params: idParams }), markRead);
