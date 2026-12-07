import type { Types } from "mongoose";
import type { NotificationType } from "../constants.js";
import { Notification, type NotificationDocument } from "../models/notification.model.js";
import type { UserDocument } from "../models/user.model.js";

interface NotifyInput {
  targetId: Types.ObjectId;
  name: string;
  at?: Date | null;
  actor?: UserDocument | null;
}

// Records something new for the admins. A notification is a side effect: if saving it
// fails, the booking, report or patient is still saved and the request still succeeds.
export async function notify(type: NotificationType, input: NotifyInput): Promise<void> {
  try {
    await Notification.create({
      type,
      targetId: input.targetId,
      name: input.name,
      at: input.at ?? null,
      actorId: input.actor?._id ?? null,
    });
  } catch (error) {
    console.error(`Could not save a "${type}" notification:`, error);
  }
}

// What an admin sees: everything except what they did themselves.
export function notificationsFor(user: UserDocument) {
  return { actorId: { $ne: user._id } };
}

export function toNotificationDto(notification: NotificationDocument, user: UserDocument) {
  return {
    id: notification.id as string,
    type: notification.type,
    targetId: notification.targetId.toString(),
    name: notification.name,
    at: notification.at,
    read: notification.readBy.some((id) => id.equals(user._id)),
    createdAt: notification.createdAt,
  };
}
