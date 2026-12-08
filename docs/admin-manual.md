# Admin manual

Last updated 2026-12-08 from commit 75619bc.

How to run the Sanad clinic system, log in as the admin, add another admin, and do the daily work in the admin panel.

## 1. What the system has

- **Public website:** visitors read about the clinic, see today's free times and book a session without an account.
- **Admin panel** (`/admin`): the clinic's staff manage patients, reports, reservations, physiotherapists, accounts and announcements.
- **Physiotherapist panel** (`/therapist`): each physiotherapist sees only the pages the admin allows.
- **Patient portal:** patients with an account see their own reports and bookings.

## 2. The live site

- Website: https://sanad-clinic.surge.sh/
- Admin login: https://sanad-clinic.surge.sh/login

The live site has its own accounts and passwords. The sample passwords in section 3 do not work there. Ask Manar for the admin account.

## 3. Run it on your computer

### What you need

- Node.js 22.13 or newer
- pnpm: `npm install -g pnpm`
- Docker Desktop, open and running (it provides the database)
- Git

### First time

```bash
git clone https://github.com/manarnofal2004/physio-clinic.git
cd physio-clinic
pnpm install
```

`pnpm install` also creates the settings files `backend/.env` and `frontend/.env` with working local values.

Optional: to choose your own admin email and password before the first run, open `backend/.env` and set:

```
SEED_ADMIN_EMAIL=you@example.com
SEED_ADMIN_PASSWORD=a-long-password
```

### Start

```bash
pnpm dev
```

This starts the database in Docker, adds sample data, then starts the server and the website. When the terminal shows both parts running, open:

- Website: http://localhost:5173
- Admin login: http://localhost:5173/login

### Sample accounts (local only)

| Role            | Email               | Password       |
| --------------- | ------------------- | -------------- |
| Admin           | `admin@clinic.com`  | `Admin12345`   |
| Physiotherapist | `lina@clinic.com`   | `Therapist123` |
| Patient         | `ahmad@example.com` | `Patient123`   |

If you set `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD`, use those for the admin instead.

### Stop

- Press `Ctrl + C` in the terminal to stop the server and the website.
- Run `pnpm db:down` to stop the database too. Your data is kept for next time.

## 4. Add an admin

There is no button for this: the panel and the server only create physiotherapist and patient accounts. An admin is added with the seed script.

1. Open `backend/.env` and set the new admin's details:

   ```
   SEED_ADMIN_EMAIL=new.admin@example.com
   SEED_ADMIN_PASSWORD=a-long-password
   ```

2. From the project folder, run:

   ```bash
   pnpm seed
   ```

3. The terminal prints `created  new.admin@example.com`. The new admin can log in now. If it prints `exists`, an account with that email is already there and nothing changed.

Good to know:

- The new admin's name is "Clinic Admin".
- The script also adds the sample data (therapists, patients, reports) if it is missing. That is fine on your computer, but do not run it against the live database. For an admin on the live site, ask Manar.
- There is no password change yet (see section 6), so choose the password carefully.

## 5. The admin panel

| Page             | What you do there                                                                                                                                  |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dashboard        | Today's sessions, new booking requests, who is working now, reports and progress over time.                                                        |
| Patients         | Add and edit patients, search, filter, export to Excel or CSV. Patients are never deleted: mark them completed, or hide them.                      |
| Reports          | Write and read treatment reports, attach files.                                                                                                    |
| Reservations     | Accept, assign, move or decline booking requests, and book sessions for callers. List or calendar view.                                            |
| Physiotherapists | Add physiotherapists, their photo and working hours. Bookings only go to physiotherapists who are working at that time.                            |
| Users            | Create logins for physiotherapists and patients, choose what each physiotherapist may do and which patients they see, and turn accounts on or off. |
| Banners          | The announcement bar at the top of the website: add, edit, turn on or off, change the order.                                                       |

## 6. Accounts and passwords

- **A physiotherapist's login:** first add them on the Physiotherapists page, then create their account on the Users page with an email and a password of at least 8 characters. Give the password to them privately.
- **What a physiotherapist may do:** on the Users page, choose their privileges (for example view patients, edit reports, take reservations) and which patients they see: all, or a chosen list.
- **A patient's login:** the same way, from an existing patient on the Patients page.
- **Turning an account off:** on the Users page. The person can no longer log in; nothing is deleted.
- **Passwords:** there is no way to change or reset a password yet, for any account, including the admin's. Ask the developers.
- **Google:** if the clinic set up "Sign in with Google", a person can also log in with the Google account that has the same email.

## 7. Change the clinic's name or colours

The project has a Claude Code skill for this. In Claude Code, type `/rebrand-clinic`, or just ask to change the clinic's name or colours. It asks for the new name and colours, changes only those, and keeps the layout as it is. The logo pictures must be replaced by hand; the skill lists them.

## 8. Common problems

| Problem                                                       | What to do                                                                                               |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `pnpm dev` fails at the start with a Docker error             | Open Docker Desktop, wait until it is running, then run `pnpm dev` again.                                |
| The website opens on `http://localhost:5174`, and login fails | Another program is using port 5173. Close it, stop `pnpm dev` with `Ctrl + C`, and start it again.       |
| "Too many attempts" when logging in                           | Login allows 10 tries in 15 minutes from one computer, and successful logins count too. Wait 15 minutes. |
| The page loads but shows no data                              | The server is not running. Check the terminal of `pnpm dev` for an error.                                |
| A login stops working after a day                             | Logins last one day. Log in again.                                                                       |
