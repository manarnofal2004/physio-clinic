import type { RequestHandler } from "express";
import { currentUser } from "../middleware/auth.js";
import { Notification } from "../models/notification.model.js";
import { notificationsFor, toNotificationDto } from "../services/notifications.service.js";
import { AppError } from "../utils/app-error.js";
import { buildPaginationMeta, getSkip } from "../utils/pagination.js";
import { sendSuccess } from "../utils/response.js";
import type { ListNotificationsQuery } from "../validators/notifications.validators.js";

export const listNotifications: RequestHandler = async (req, res) => {
  const user = currentUser(req);
  const { page, limit, sort, types, unread } = req.query as unknown as ListNotificationsQuery;
  const filter = {
    ...notificationsFor(user),
    ...(types && { type: { $in: types } }),
    ...(unread && { readBy: { $ne: user._id } }),
  };
  const [items, total] = await Promise.all([
    Notification.find(filter).sort(sort).skip(getSkip(page, limit)).limit(limit),
    Notification.countDocuments(filter),
  ]);
  sendSuccess(
    res,
    items.map((n) => toNotificationDto(n, user)),
    { meta: buildPaginationMeta(page, limit, total) },
  );
};

// The number on the bell. The panel asks every few seconds, so it is one count and nothing else.
export const countUnread: RequestHandler = async (req, res) => {
  const user = currentUser(req);
  const count = await Notification.countDocuments({
    ...notificationsFor(user),
    readBy: { $ne: user._id },
  });
  sendSuccess(res, { count });
};

export const markRead: RequestHandler = async (req, res) => {
  const user = currentUser(req);
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, ...notificationsFor(user) },
    { $addToSet: { readBy: user._id } },
    { returnDocument: "after" },
  );
  if (!notification) throw new AppError(404, "NOT_FOUND", "Notification not found");
  sendSuccess(res, toNotificationDto(notification, user));
};

export const markAllRead: RequestHandler = async (req, res) => {
  const user = currentUser(req);
  const { modifiedCount } = await Notification.updateMany(
    { ...notificationsFor(user), readBy: { $ne: user._id } },
    { $addToSet: { readBy: user._id } },
  );
  sendSuccess(res, { marked: modifiedCount });
};
