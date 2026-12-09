# Reservations

Visitors book a time without logging in; logged-in patients can book too and see their own reservations. A therapist takes a pending reservation for themselves, or the admin assigns one. Patients never know or choose the therapist.

## Booking rules

The server checks these on every create and every change.

1. **Days:** Sunday to Thursday, from today up to 30 days ahead. Friday and Saturday are closed.
2. **Times:** a start time every 15 minutes from 08:00, clinic time. A session lasts 45 minutes and must end by 19:00, so the last start is 18:15. It must also fit inside the therapist's working hours.
3. **A therapist is busy for 45 minutes** from the start of each accepted session, and a new session cannot overlap it. Example: a session at 09:00 blocks that therapist for starts from 08:30 to 09:30; 08:15 and 09:45 are bookable.
4. **A slot is free when** it is in the future and at least one active therapist works at that time and is not busy. The clinic has several rooms, so two therapists can have sessions at the same time.
5. **Pending reservations do not block slots.** Only accepting does.
6. **Taken slots are hidden**, not shown as disabled.
7. **Spam limits:** one phone number can have at most 2 pending reservations (`PENDING_LIMIT_REACHED`; spaces and dashes in the number are ignored), and booking is limited to 5 requests per hour per IP (`TOO_MANY_REQUESTS`).
8. **Any time that breaks these rules** (taken, past, off the 15-minute grid, Friday or Saturday, too late, more than 30 days ahead) returns `SLOT_UNAVAILABLE`.

## A reservation

```json
{
  "id": "6730e1...",
  "userId": null,
  "therapistId": null,
  "fullName": "Sara Odeh",
  "phone": "0597001122",
  "age": 28,
  "scheduledAt": "2026-11-02T06:00:00.000Z",
  "status": "pending",
  "notes": "Knee pain after running",
  "adminNotes": null,
  "reviewedAt": null,
  "previousScheduledAt": null,
  "rescheduledAt": null,
  "createdAt": "2026-10-28T12:00:00.000Z",
  "updatedAt": "2026-10-28T12:00:00.000Z"
}
```

- `userId` is `null` for guests.
- `therapistId` is set when a therapist takes the reservation or the admin assigns one.
- `status`: `pending` → `accepted` / `rejected`, or `cancelled`. Only staff with `reservations.manage` change the status (patients cannot cancel online yet).
- Patients never see `therapistId` or `adminNotes` (both come back `null` for them).

## Public endpoints (no login)

| Method | Path                                | Send               | Returns             |
| ------ | ----------------------------------- | ------------------ | ------------------- |
| GET    | `/public/reservations/date-options` |                    | Bookable days       |
| GET    | `/public/reservations/availability` | `?date=YYYY-MM-DD` | Free times that day |
| GET    | `/public/reservations/today`        |                    | Today's overview    |
| POST   | `/public/reservations`              | `ReservationInput` | `Reservation` (201) |

### The booking form flow

**1. Which days can I pick?** Sunday to Thursday in the next 30 days, on which at least one therapist works.

```
GET /api/public/reservations/date-options
→ { "success": true, "data": ["2026-11-01", "2026-11-02", "2026-11-03"] }
```

**2. Which times are free on that day?**

```
GET /api/public/reservations/availability?date=2026-11-02
```

```json
{
  "success": true,
  "data": {
    "date": "2026-11-02",
    "slots": [
      { "time": "08:00", "scheduledAt": "2026-11-02T06:00:00.000Z" },
      { "time": "08:15", "scheduledAt": "2026-11-02T06:15:00.000Z" },
      { "time": "09:30", "scheduledAt": "2026-11-02T07:30:00.000Z" }
    ]
  }
}
```

Show `time` to the user and send that slot's `scheduledAt` when booking, as is. The client never converts clinic time to UTC itself (the server handles daylight saving).

**3. Book**

```
POST /api/public/reservations
{
  "fullName": "Sara Odeh",
  "phone": "0597001122",
  "age": 28,
  "scheduledAt": "2026-11-02T06:00:00.000Z",
  "notes": "Knee pain after running"
}
```

| Field         | Rules                                                                                                      |
| ------------- | ---------------------------------------------------------------------------------------------------------- |
| `fullName`    | Required, 2-120 chars                                                                                      |
| `phone`       | Required. Spaces and dashes are dropped, then 6-20 digits with an optional leading `+`. Saved without them |
| `age`         | Required, 0-120                                                                                            |
| `scheduledAt` | Required, a `scheduledAt` from availability                                                                |
| `notes`       | Optional, max 2000                                                                                         |

Returns the reservation with `status: "pending"`. If the slot was taken in the meantime: `SLOT_UNAVAILABLE`. If a valid token is sent, the reservation is linked to that user.

### Today's overview (landing page)

```
GET /api/public/reservations/today
```

```json
{
  "success": true,
  "data": {
    "date": "2026-11-02",
    "now": "2026-11-02T08:20:00.000Z",
    "runningNow": 2,
    "sessions": [
      {
        "startsAt": "2026-11-02T06:00:00.000Z",
        "endsAt": "2026-11-02T06:45:00.000Z",
        "state": "done"
      },
      {
        "startsAt": "2026-11-02T08:00:00.000Z",
        "endsAt": "2026-11-02T08:45:00.000Z",
        "state": "running"
      }
    ],
    "availableSlotsLeft": 14
  }
}
```

Shows the sessions running right now, for example "2 sessions running, ending at 09:45". Never includes names or phone numbers.

## Logged-in endpoints

| Method | Path                        | Needs                               | Send                        | Returns                 |
| ------ | --------------------------- | ----------------------------------- | --------------------------- | ----------------------- |
| GET    | `/reservations`             | Patient (own), or staff (see below) | list params + filters below | `Reservation[]` (paged) |
| GET    | `/reservations/reschedules` | `reservations.view`                 | `?date=YYYY-MM-DD`          | `RescheduleNews[]`      |
| GET    | `/reservations/:id`         | Owner, or staff (see below)         |                             | `Reservation`           |
| POST   | `/reservations`             | Patient                             | `ReservationInput`          | `Reservation` (201)     |
| POST   | `/reservations/staff`       | `reservations.manage`               | `StaffReservationInput`     | `Reservation` (201)     |
| POST   | `/reservations/:id/take`    | `reservations.take`                 | `{ "adminNotes"? }`         | `Reservation`           |
| PUT    | `/reservations/:id`         | `reservations.manage`               | `ReservationUpdate`         | `Reservation`           |

- A patient only sees their own reservations. Another patient's id returns `FORBIDDEN`.
- What staff see: `reservations.view` or `reservations.manage` → every reservation; only `reservations.take` → pending requests and their own sessions. Anything else returns `FORBIDDEN`.
- Logged-in patients book with `POST /reservations` (same body as the public form). `POST /public/reservations` with a patient token also works and links the request to them.
- Filters: `status`, `therapistId`, `from`, `to` (clinic days, both included); `mine=true` for the logged-in therapist's own sessions. Sort by `scheduledAt`, `createdAt` or `status`.

### Staff: book for someone (a phone call)

```
POST /api/reservations/staff
{ "fullName": "Hala Yousef", "phone": "0599622014", "age": 45,
  "scheduledAt": "2026-12-07T08:45:00.000Z", "therapistId": "6730b1...", "notes": "Back pain" }
```

- Saved as `accepted` at once with that therapist, `reviewedAt` set, `userId` null.
- The visitor limits don't apply: no limit of requests per hour, and no limit of pending requests per phone number.
- The booking rules do: a real start time in the booking window (`SLOT_UNAVAILABLE` otherwise), and the therapist working and free then (`SLOT_UNAVAILABLE`); an unknown therapist is `NOT_FOUND`.

### Therapist: take a reservation

```
POST /api/reservations/6730e1.../take
{ "adminNotes": "First visit, knee" }
```

Accepts the pending reservation with the logged-in therapist as `therapistId` and sets `reviewedAt`. Fails with `SLOT_UNAVAILABLE` if the therapist is busy or does not work at that time, and `CONFLICT` if it is no longer pending.

### Admin (or `reservations.manage`): accept, reject, assign or reschedule

```
PUT /api/reservations/6730e1...
{ "status": "accepted", "therapistId": "6730b1...", "adminNotes": "First visit" }
```

- Changing `status` sets `reviewedAt`.
- Accepting needs a `therapistId` (missing: `VALIDATION_ERROR`) who is free then (list from `GET /therapists/free`), otherwise `SLOT_UNAVAILABLE`.
- Changing `scheduledAt` reschedules: the same rules apply, and the old time is saved in `previousScheduledAt` with `rescheduledAt` set to now.

### Rescheduling news

```
GET /api/reservations/reschedules?date=2026-11-02
→ [{ "reservationId": "6730e1...", "fullName": "Sara Odeh", "previousScheduledAt": "...", "scheduledAt": "...", "rescheduledAt": "..." }]
```

Reservations moved on that day, for the staff "rescheduling news" component.
