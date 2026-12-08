---
name: admin-manual
description: Write or refresh the clinic admin's user manual (docs/manuals/admin-manual.md) from the project as it is now - how to run it, log in, add an admin and use the admin panel. Use when asked for the user manual, the admin guide, or to update them. Asks first for the language (English, Arabic or both) and the format (Markdown, or also a web page).
---

# Admin manual

Writes the user manual for the clinic's admin from the current code, every time it is called. Build it from the project, never from memory or from the previous manual: the old manual may be out of date.

## 1. Ask first

The person may not know these choices exist, so ask both in one short message before reading anything, with the choices spelled out:

- **Language:** English, Arabic, or both.
- **Format:** a Markdown file only (shows well on GitHub), or also a web page (an HTML file that opens in any browser and prints well).

If the request already answers one (for example "in Arabic", "html" or "ar"), do not ask it again. Wait for the answers before going on.

## 2. Read the project as it is now

Collect the facts from these sources. If a file has moved, search for it.

- `README.md`: what to install, setup, scripts, sample accounts, the live site and who has its accounts.
- `package.json` at the root and `scripts/`: what `pnpm install`, `pnpm dev`, `pnpm seed` and `pnpm db:down` do.
- `backend/.env.example` and `frontend/.env.example`: the names of the settings.
- `backend/src/scripts/seed.ts`: the default admin email and password, `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD`, the new admin's name, what else it creates, and what it prints.
- `backend/src/validators/users.validators.ts` and `backend/src/routes/users.routes.ts`: which roles the panel can create.
- `backend/src/routes/`: whether a password change or reset exists.
- `backend/src/middleware/rate-limit.ts`: the login and booking limits.
- `backend/src/config/env.ts`: how long a login lasts (`JWT_EXPIRES_IN`).
- `frontend/src/components/layout/adminNavItems.tsx`: the admin pages, in menu order. Their names are in `frontend/src/i18n/locales/en.ts`. What each page does: its feature folder, its subtitle text, and the page reports in `docs/pages/`.
- `.claude/skills/`: other skills the admin can use. For section 7, read `rebrand-clinic/SKILL.md`: what it asks, and its full list of pictures to replace by hand (the logo files, the drawing and the photos).
- What changed since the manual's last update: `git log --oneline -1 -- docs/manuals/admin-manual.md`, then `git log --oneline <that commit>..HEAD`.

## 3. Rules

- Write only what the code or the README shows. If something cannot be confirmed, leave it out. Never guess.
- Never copy secrets: no values from `.env` files, no live passwords, no connection strings, tokens or keys. The sample accounts from `seed.ts` and the README are fine, marked as local only.
- Written for the clinic's admin, not for developers: plain words, short numbered steps, every command in its own code block, ready to copy. Explain a technical word the first time it appears.
- When something the admin would expect is missing (for example no "add admin" button, no password change), say so plainly and say who to ask.
- The Arabic copy uses the same structure, reads naturally in Arabic, and keeps commands, file names and code in English.

## 4. Structure

Start with one line: `Last updated <date> from commit <short hash>.`

1. What the system has
2. The live site (only if the README names one)
3. Run it on your computer: what you need, first time, start, sample accounts, stop
4. Add an admin
5. The admin panel: a table with one row per menu page
6. Accounts and passwords: logins for physiotherapists and patients, what each physiotherapist may do, turning accounts off, password changes
7. Change the clinic's name or colours (only if the `rebrand-clinic` skill exists): how to call it, what it asks, and every picture to replace by hand, each with its file and where it shows
8. Common problems: only ones the code or README supports, such as Docker not running, port 5173 taken (`CLIENT_URL`), the login limit, a login that expired

## 5. Output

Write everything in `docs/manuals/`, overwriting the files from last time, following the answers to section 1:

| Language | Markdown             | Web page (if chosen)   |
| -------- | -------------------- | ---------------------- |
| English  | `admin-manual.md`    | `admin-manual.html`    |
| Arabic   | `admin-manual.ar.md` | `admin-manual.ar.html` |

- A web page is one file with the same content as its Markdown file: CSS inside the file, no outside links, fonts or scripts, readable on screen and printed. The Arabic one uses `dir="rtl"` and `lang="ar"`.
- Leave alone the files of a language or format that was not chosen this time, and say in the report that they were not updated.
- Run `pnpm format:check` at the root. If a new file fails, run `npx prettier --write <file>`.

## 6. Report

End with what changed in the manual since the last version, and the gaps found: things the admin cannot do yet.
