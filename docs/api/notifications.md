# Notifications (admin)

Something new in the clinic, for the admin's bell in the panel. Admins only (`403` for anyone else).

| Method | Path                          | Body | Response                        |
| ------ | ----------------------------- | ---- | ------------------------------- |
| GET    | `/notifications`              |      | `AppNotification[]` (paginated) |
| GET    | `/notifications/unread-count` |      | `{ count }`                     |
| POST   | `/notifications/:id/read`     |      | `AppNotification`               |
| POST   | `/notifications/read-all`     |      | `{ marked }`                    |

## What creates one

| `type`                  | When                                                | `name`      | `at`         |
| ----------------------- | --------------------------------------------------- | ----------- | ------------ |
| `reservation_new`       | A booking from the website, a patient, or the staff | Who booked  | Session time |
| `reservation_cancelled` | Staff change a reservation to `cancelled`           | Who booked  | Session time |
| `report_new`            | A report is written                                 | The patient | `null`       |
| `patient_new`           | A patient record is added                           | The patient | `null`       |

`targetId` is the reservation, report or patient. The panel writes the sentence in the page language and links to it.

An admin is never told about what they did themselves. Each admin has their own read state. Notifications are removed after 90 days.

## List

```
GET /api/notifications?types=reservation_new,reservation_cancelled&unread=true&page=1&limit=10
```

Newest first. `types` (comma separated) and `unread=true` are optional.

```json
{
  "success": true,
  "data": [
    {
      "id": "6741...",
      "type": "reservation_new",
      "targetId": "6740...",
      "name": "Sara Odeh",
      "at": "2026-12-09T08:00:00.000Z",
      "read": false,
      "createdAt": "2026-12-07T10:12:00.000Z"
    }
  ],
  "meta": { "page": 1, "limit": 10, "total": 1, "totalPages": 1 }
}
```
