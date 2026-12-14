# Clinic database ERD

The diagram shows the MongoDB collections used for accounts, patients, physiotherapists, bookings, reports, and announcements. It follows the [Mongoose models](../../backend/src/models) on `main` after PR #78, plus the notifications from PR #74. The fields shown are the ones that identify each record or explain its relationships and lifecycle.

`PK` marks a document ID, `UK` marks a unique field, and `FK` marks an application-level reference. Mongoose and the application use these IDs to look up related documents. MongoDB enforces uniqueness through indexes.

```mermaid
erDiagram
    PATIENT |o..o| USER : "has a login"
    THERAPIST |o..o| USER : "has a login"
    PATIENT }o..o{ USER : "is in explicit patient scope"
    USER |o..o{ RESERVATION : "is linked to"
    THERAPIST |o..o{ RESERVATION : "is assigned to"
    PATIENT ||..o{ REPORT : "has"
    THERAPIST |o..o{ REPORT : "is credited on"
    REPORT |o..o{ UPLOAD : "claims"
    USER ||..o{ UPLOAD : "uploads"
    THERAPIST ||..o{ PHOTO : "owns uploaded files"
    THERAPIST |o..o| PHOTO : "points to current photo"
    USER |o..o{ NOTIFICATION : "acted (actorId)"
    USER }o..o{ NOTIFICATION : "has read (readBy)"

    USER {
        ObjectId _id PK
        string fullName
        string email UK
        string role
        boolean isActive
        ObjectId patientId FK "Optional and unique when set"
        ObjectId therapistId FK "Optional and unique when set"
        string[] privileges
        object patientScope "Embedded all flag and patientIds"
        number sessionVersion "Raised when the password changes; ends old sessions"
    }

    PATIENT {
        ObjectId _id PK
        string fullName
        string phone
        number age
        string condition
        string status
        boolean isHidden
        date lastVisit
    }

    THERAPIST {
        ObjectId _id PK
        string fullName
        string specialty
        boolean isActive
        object[] schedule "Embedded day, start, and end entries"
        ObjectId photoId FK "Optional current GridFS photo"
    }

    RESERVATION {
        ObjectId _id PK
        ObjectId userId FK "Optional linked patient account"
        ObjectId therapistId FK "Optional assignment"
        string fullName
        string phone
        number age
        date scheduledAt
        string status
        date previousScheduledAt
        date rescheduledAt
    }

    REPORT {
        ObjectId _id PK
        ObjectId patientId FK
        ObjectId therapistId FK "Optional"
        date date
        string diagnosis
        string treatmentPlan
        string progress
        object[] attachments "Embedded GridFS file IDs and display details"
    }

    UPLOAD {
        ObjectId _id PK
        string filename
        number length
        date uploadDate
        object metadata "mimeType, uploadedBy, optional reportId"
    }

    PHOTO {
        ObjectId _id PK
        string filename
        number length
        date uploadDate
        object metadata "mimeType and therapistId"
    }

    BANNER {
        ObjectId _id PK
        string type
        string messageEn
        string messageAr
        boolean isActive
        number order
    }

    NOTIFICATION {
        ObjectId _id PK
        string type "reservation_new, reservation_cancelled, report_new, patient_new"
        ObjectId targetId "The reservation, report or patient"
        string name
        date at "Session time, for reservations"
        ObjectId actorId FK "Null for a visitor"
        ObjectId[] readBy FK
        date createdAt "Removed after 90 days (TTL index)"
    }
```

## How the relationships work

- **Accounts and patient scope.** A patient or physiotherapist can have at most one login. An admin account can exist without either profile. The explicit patient-scope relationship comes from `user.patientScope.patientIds`. The separate `all` flag can grant access to all patients without listing their IDs.
- **Reservations.** A guest booking has a null `userId` and stores the visitor's name, phone, and age on the booking. A linked patient account can connect a reservation to the patient's profile through `user.patientId`. The reservation schema has no direct `patientId`. An accepted reservation is subject to a unique compound index on `therapistId` and `scheduledAt`.
- **Files.** `UPLOAD` represents `uploads.files` and `PHOTO` represents `photos.files`. GridFS stores the file bytes in the corresponding `.chunks` collections, linked by `files_id`. An upload can exist before a report claims it. Claiming it sets `metadata.reportId`, and the report embeds the file ID and display details. A therapist's `photoId` points to the current photo, while the photo's metadata records its owner.
- **Announcements.** Banners are independent documents displayed in the public announcement bar.
- **Notifications.** One document per event, shared by all admins. `targetId` points to a reservation, report or patient depending on `type`, so it has no fixed relationship line. `readBy` holds the admins who have read it, and the admin in `actorId` is not shown their own action.
- **Sessions.** `user.sessionVersion` is copied into each login token. Changing the password raises it, so older tokens stop working.

See the [sequence diagrams](sequence-diagrams.md) for the booking, login, acceptance, and report-upload flows.
