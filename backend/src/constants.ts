// Mirrors the enums in shared/api-types.ts. Switch to importing from shared/
// once it is part of the server build, and keep both in sync until then.

export const ROLES = ["admin", "therapist", "patient"] as const;
export type Role = (typeof ROLES)[number];

export const PRIVILEGES = [
  "patients.view",
  "patients.edit",
  "reports.view",
  "reports.edit",
  "reservations.view",
  "reservations.take",
  "reservations.manage",
  "banners.manage",
  "dashboard.view",
] as const;
export type Privilege = (typeof PRIVILEGES)[number];

export const GENDERS = ["male", "female"] as const;
export type Gender = (typeof GENDERS)[number];

export const PATIENT_STATUSES = ["active", "completed"] as const;
export type PatientStatus = (typeof PATIENT_STATUSES)[number];

export const REPORT_PROGRESS = ["improving", "stable", "worse"] as const;
export type ReportProgress = (typeof REPORT_PROGRESS)[number];

// Uploads: images and PDFs only, 5 MB each, 5 per upload and per report.
export const UPLOAD_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
] as const;
export type UploadMimeType = (typeof UPLOAD_MIME_TYPES)[number];
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const MAX_FILES = 5;

// A physiotherapist's photo: one image, 2 MB at most.
export const PHOTO_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export type PhotoMimeType = (typeof PHOTO_MIME_TYPES)[number];
export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

// 0 = Sunday ... 4 = Thursday. The clinic is closed Friday and Saturday.
export const WORK_DAYS = [0, 1, 2, 3, 4] as const;
export type WorkDay = (typeof WORK_DAYS)[number];

export const CLINIC_OPENS = "08:00";
export const CLINIC_CLOSES = "19:00";

// Booking rules (see docs/api/reservations.md).
export const SLOT_MINUTES = 15; // a start time every 15 minutes
export const SESSION_MINUTES = 45; // a therapist is busy 45 minutes from a session's start
export const BOOKING_DAYS_AHEAD = 30;
export const MAX_PENDING_PER_PHONE = 2;

export const BANNER_TYPES = ["announcement", "schedule_update"] as const;
export type BannerType = (typeof BANNER_TYPES)[number];
export const BANNER_MESSAGE_MAX = 300;

// What happened, for the admin's notification bell. The panel groups them:
// reservations (new, cancelled), reports and patients.
export const NOTIFICATION_TYPES = [
  "reservation_new",
  "reservation_cancelled",
  "report_new",
  "patient_new",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const RESERVATION_STATUSES = ["pending", "accepted", "rejected", "cancelled"] as const;
export type ReservationStatus = (typeof RESERVATION_STATUSES)[number];
