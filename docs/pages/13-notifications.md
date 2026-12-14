# 13. Notifications (the bell)

|          |                                                      |
| -------- | ---------------------------------------------------- |
| Where    | The top bar of every admin page (`PanelLayout`)      |
| Access   | Admins only (the server checks `authorize("admin")`) |
| Built by | Manar (task 9.5)                                     |

## Purpose

Tells the admin what happened in the clinic without opening each page: a new booking, a cancelled booking, a new report, a new patient. The number on the bell is what this admin has not read yet.

## Layout

```
                                        [bell (3)]  [user menu]
                   ┌ Notifications            Mark all as read ┐
                   │ [All] [Bookings] [Reports] [Patients]      │
                   │ ● (icon) Sara Ali booked a session for     │
                   │          Sun 14 Dec, 10:00    2 min ago    │
                   │   (icon) A new report was written for …    │
                   │                [Show more]                 │
                   └────────────────────────────────────────────┘
```

## Files

| File                                          | Role                                                                           |
| --------------------------------------------- | ------------------------------------------------------------------------------ |
| `features/notifications/NotificationBell.tsx` | The bell, the number, the popover with the filter and the list                 |
| `features/notifications/api.ts`               | Hooks: unread count, the list (ten at a time), mark read; where each one leads |
| `components/layout/PanelLayout.tsx`           | Shows the bell for admins                                                      |
| `features/reservations/ReservationsPage.tsx`  | `?open=<id>` opens that booking in the manage dialog                           |
| `lib/dates.ts`                                | `timeAgo` ("2 min ago")                                                        |

## API

| Request                               | Used for                   |
| ------------------------------------- | -------------------------- |
| `GET /notifications/unread-count`     | The number on the bell     |
| `GET /notifications?page&limit&types` | The list, filtered by kind |
| `POST /notifications/:id/read`        | Clicking one               |
| `POST /notifications/read-all`        | "Mark all as read"         |

Full contract: [`docs/api/notifications.md`](../api/notifications.md). The server writes a notification when a booking is made (website or staff), cancelled, and when a report or a patient is added. The person who did it is not told about it. Each admin has their own read state (`readBy`). Notifications are deleted after 90 days (a TTL index).

## How it works

- The number is asked every 5 seconds while the tab is in view, and at once when the admin comes back to the tab. A hidden tab asks nothing.
- When the number goes up, the dashboard, reservations, patients, reports and notifications data load again, so the page behind the bell is up to date without a refresh.
- The list is only loaded while the bell is open, newest first, ten at a time.
- Each kind has its own icon and colour: new booking olive, cancelled red, report honey, patient stone.
- Clicking a notification marks it read and opens it: a report or a patient opens its page; a booking opens the reservations page with the manage dialog. The dialog waits for fresh data from the server (`gcTime: 0`, `isFetchedAfterMount`), so it never shows an old copy that could undo another admin's change.

## States, languages, responsive

Loading, error with "Try again", "Nothing new yet" (with what will show there) and "Nothing of this kind yet" for an empty filter. Texts under `notifications.*` in `en.ts` / `ar.ts`; the day and time use an Arabic comma in Arabic. The bell's label says how many are unread for screen readers. The popover is 380px wide and never wider than the screen, so it fits phones.
