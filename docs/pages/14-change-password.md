# 14. Change password

|          |                                                                    |
| -------- | ------------------------------------------------------------------ |
| Where    | The user menu (admin panel, therapist panel and the public navbar) |
| Access   | Any logged-in user (admin, therapist, patient)                     |
| Built by | Manar (task 9.7)                                                   |

## Purpose

Lets every user change their own password. The admin still creates the first password when making the account.

## Files

| File                                     | Role                                                                    |
| ---------------------------------------- | ----------------------------------------------------------------------- |
| `features/auth/ChangePasswordDialog.tsx` | The dialog: current password, new password, confirm                     |
| `components/layout/UserMenu.tsx`         | The "Change password" item; after success logs out and goes to `/login` |

## API

`POST /auth/change-password` with `{ currentPassword, newPassword }`, answer `204`. Contract: [`docs/api/auth.md`](../api/auth.md).

## How it works

- Client checks before sending: the new password has at least 8 characters, differs from the current one, and matches the confirmation.
- The server checks the current password and saves the new one. It also raises the account's `sessionVersion`, which is inside every login token, so logins on other devices stop working.
- After success the user is logged out and logs in again with the new password.
- Errors have their own messages: wrong current password, too many tries (10 in 15 minutes), anything else.

## States, languages, responsive

The save button waits while sending; errors show inside the dialog. Texts under `changePassword.*` in `en.ts` / `ar.ts`. On phones the dialog fills the screen like the other dialogs.
