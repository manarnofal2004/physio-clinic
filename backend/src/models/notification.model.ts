import { Schema, model, type HydratedDocument, type Types } from "mongoose";
import { NOTIFICATION_TYPES, type NotificationType } from "../constants.js";

// Something new for the admins: a booking, a cancellation, a report, a patient. One
// record for all admins; each admin who has read it is in `readBy`.
export interface INotification {
  type: NotificationType;
  targetId: Types.ObjectId; // the reservation, report or patient
  name: string; // who it is about, for the sentence in the panel
  at: Date | null; // the session time, for reservations
  actorId: Types.ObjectId | null; // who did it (null: a visitor); they are not told
  readBy: Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

export type NotificationDocument = HydratedDocument<INotification>;

// Kept for 90 days, then MongoDB removes them by itself.
export const NOTIFICATION_TTL_SECONDS = 90 * 24 * 60 * 60;

const notificationSchema = new Schema<INotification>(
  {
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    targetId: { type: Schema.Types.ObjectId, required: true },
    name: { type: String, required: true, trim: true },
    at: { type: Date, default: null },
    actorId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    readBy: [{ type: Schema.Types.ObjectId, ref: "User" }],
  },
  { timestamps: true },
);

notificationSchema.index({ createdAt: -1 });
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: NOTIFICATION_TTL_SECONDS });

export const Notification = model<INotification>("Notification", notificationSchema);
