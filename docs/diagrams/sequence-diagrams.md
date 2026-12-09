# Sequence diagrams: the main flows

Four flows that cover most of the system: a visitor booking a session, a staff member logging in, the clinic accepting a booking, and a physiotherapist writing a report with files. Each one shows who talks to whom, in order, and where the server can refuse.

The endpoints and error codes come from the API contract in [docs/api/](../api/README.md).

**Who is who in the diagrams**

- **Website:** the React app in the browser (`frontend/`).
- **API:** the Express server (`backend/`). Protected routes check login and required privileges before running their handlers. For report creation, the route validates the request fields before the handler checks patient scope.
- **MongoDB:** the database, including GridFS, where uploaded files are kept.

## 1. A visitor books a session

No account is needed. The visitor picks a day, then a free time, then sends their details. The request stays `pending` until the clinic accepts it (flow 3).

```mermaid
sequenceDiagram
    actor Visitor
    participant Web as Website
    participant API
    participant DB as MongoDB

    Visitor->>Web: Opens the booking section
    Web->>API: GET /public/reservations/date-options
    API->>DB: Working hours of active therapists
    API-->>Web: Bookable days (Sunday to Thursday, next 30 days)

    Visitor->>Web: Picks a day
    Web->>API: GET /public/reservations/availability?date=...
    API->>DB: Therapists working that day and their accepted sessions
    Note over API: A time is free if one active therapist works then<br/>and has no accepted session within 45 minutes
    API-->>Web: Free times, each with its scheduledAt
    Note over Web: Taken times are hidden, not greyed out

    Visitor->>Web: Picks a time, enters name, phone, age, notes
    Web->>API: POST /public/reservations
    Note over API: Limit: 5 booking requests per hour from one address
    API->>API: Check the fields (name, phone, age, notes)
    API->>API: Check the time (future, 15-minute grid, opening hours)
    API->>DB: Is a therapist still free at that time?
    API->>DB: How many pending requests has this phone?

    alt The time was taken in the meantime
        API-->>Web: 409 SLOT_UNAVAILABLE
        Web->>API: Loads the free times again
        Web-->>Visitor: "That time was just taken, pick another"
    else The phone already has 2 pending requests
        API-->>Web: 409 PENDING_LIMIT_REACHED
        Web-->>Visitor: "You already have 2 requests waiting"
    else Everything is fine
        API->>DB: Save the reservation, status pending
        API-->>Web: 201, the reservation
        Web-->>Visitor: Appointment card "Waiting for confirmation"
    end
```

- Pending requests do not block a time. Only accepting does, so two visitors can ask for the same time, and the clinic accepts one.
- The website sends the `scheduledAt` it got from the server as it is. It never converts clinic time to UTC itself.

## 2. Logging in and opening the admin panel

The same login serves the admin, physiotherapists and patients. The token goes with every later request, and the server checks it every time.

```mermaid
sequenceDiagram
    actor User as Staff member
    participant Web as Website
    participant API
    participant DB as MongoDB

    User->>Web: Opens /admin
    Note over Web: No token saved
    Web-->>User: Redirects to /login, remembering /admin

    User->>Web: Enters email and password
    Web->>API: POST /auth/login
    Note over API: Limit: 10 tries in 15 minutes from one address
    API->>DB: Find the user by email
    API->>API: Compare the password with the saved hash (bcrypt)

    alt Wrong email or wrong password
        API-->>Web: 401 INVALID_CREDENTIALS
        Web-->>User: "The email or password is incorrect"
    else The admin turned the account off
        API-->>Web: 403 ACCOUNT_DISABLED
        Web-->>User: Account turned off message
    else Correct
        API-->>Web: Token (valid 1 day) and the user, with role and privileges
        Web->>Web: Saves the token in the browser
        Web-->>User: Back to /admin
    end

    Note over User,DB: Later, on every page load
    Web->>API: GET /auth/me, with the token
    API->>DB: Load the user again
    API-->>Web: The user, with current privileges
    Web->>Web: Shows only the pages this role and these privileges allow

    Note over User,DB: When the token expires (after a day)
    Web->>API: Any request with the old token
    API-->>Web: 401 UNAUTHORIZED
    Web->>Web: Clears the token and logs out
    Web-->>User: Login page
```

- Wrong email and wrong password give the same answer, so nobody can find out which emails have accounts.
- The website hides pages a user may not open, but the server checks the role and privileges again on every request. Hiding is only for comfort; the server is what protects the data.

## 3. The clinic accepts a booking request

Staff with the `reservations.manage` privilege (the admin always has it) accept a request and assign a physiotherapist. A physiotherapist with `reservations.take` can instead take a request for themselves with `POST /reservations/:id/take`, which runs the same free-time check.

```mermaid
sequenceDiagram
    actor Admin
    participant Web as Website
    participant API
    participant DB as MongoDB

    Admin->>Web: Opens Reservations
    Web->>API: GET /reservations?status=pending
    API->>API: Token valid? Has reservations.view?
    API->>DB: Pending reservations
    API-->>Web: The list

    Admin->>Web: Opens a request, chooses Accept
    Web->>API: GET /therapists/free?scheduledAt=...
    API->>DB: Active therapists working then, without an accepted session within 45 minutes
    API-->>Web: Free physiotherapists
    Admin->>Web: Picks one, saves
    Web->>API: PUT /reservations/:id with status accepted, therapistId
    API->>API: Has reservations.manage?
    API->>DB: Load the reservation
    API->>DB: Is this therapist still free then?

    alt No physiotherapist chosen
        API-->>Web: 400 VALIDATION_ERROR
    else The therapist got another session meanwhile
        API-->>Web: 409 SLOT_UNAVAILABLE
        Web-->>Admin: "This physiotherapist is not free at this time"
    else Free
        API->>DB: Save status accepted, therapist, reviewedAt
        Note over DB: A unique index on therapist and time<br/>stops two accepted sessions at the same start
        API-->>Web: The updated reservation
        Web->>API: Loads the lists again
        Web-->>Admin: Request accepted, the time is now blocked
    end
```

- From now on this session blocks that physiotherapist for 45 minutes, and the public site stops offering that time if nobody else is free.
- Moving a session (`scheduledAt` in the same `PUT`) follows the same booking rules. The old time is kept, so staff see the change in "Rescheduled sessions".

## 4. A physiotherapist writes a report with files

Files are uploaded first, then the report is saved with their ids. Two layers of access apply: the privilege (`reports.edit`) and the patient scope, which says which patients this physiotherapist may see.

```mermaid
sequenceDiagram
    actor Therapist as Physiotherapist
    participant Web as Website
    participant API
    participant DB as MongoDB

    Therapist->>Web: Opens a patient, chooses Write a report
    Therapist->>Web: Adds 1 to 5 files (JPEG, PNG, WebP or PDF, 5 MB each)
    Web->>API: POST /uploads (the files)
    API->>API: Has reports.edit?
    API->>API: Checks the file's first bytes, not only its claimed type
    API->>DB: Save each file in GridFS, not attached to any report yet
    API-->>Web: The file ids

    Therapist->>Web: Fills diagnosis, plan, notes, progress, saves
    Web->>API: POST /reports with patientId and the file ids
    API->>API: Has reports.edit? Fields valid?
    API->>DB: Find the patient within this user's scope

    alt Patient outside the scope, or hidden
        API-->>Web: 404 NOT_FOUND
        Note over API: 404, not 403, so the patient's existence is not revealed
    else In scope
        API->>DB: Claim the uploaded files using the new report ID
        API->>DB: Save the report with its attachments
        API->>DB: Update the patient's last visit
        API-->>Web: 201, the report
        Web-->>Therapist: Report saved
    end

    Note over API,DB: The standalone server checks at startup and hourly<br/>for unattached uploads older than 24 hours.<br/>The Vercel handler does not run this job.
```

- The admin has every privilege and sees every patient. A physiotherapist sees all patients or only a chosen list, as the admin set on the Users page.
- Opening a file later (`GET /uploads/:id`) needs the token too, so the website downloads it and then shows it.
