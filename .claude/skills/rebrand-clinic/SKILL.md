---
name: rebrand-clinic
description: Change the clinic's name or its colours without touching the layout. Use when someone asks to rename the clinic, or to change its brand, colours or theme.
---

# Rebrand the clinic

Changes the clinic's name and colours across the website, the staff panels and the Excel exports. Only names and colour values change: the layout, sizes, spacing, fonts and components stay exactly as they are.

## 1. Ask before changing anything

- The new name in English and in Arabic: a short name (navbar, chat) and a full name (footer, page title, Excel).
- The new colours. If only one main colour is given, propose the rest of the palette (dark, tint, wash, panel, frame) for light and dark mode, show it, and wait for a yes.
- The accent colour: icons and decoration (small lines, dots, handwriting, section subtitles). It is honey today. Ask whether to keep it or change it, and propose one that suits the new main colour.
- Whether the contact email changes too (it contains the old name).
- The pictures (see section 5): the logo, the icon and the spine drawing always show the old name or colours. Ask whether the photos should match the new colours too (home page top, services, gallery, footer, login page), and whether the person has new files for any of them. If yes, ask where the files are.

## 2. Rules

- Change only string values, colour values, and picture files the person gave you (section 5). Never change JSX, components, imports, `sx` sizes, spacing, positions, fonts or breakpoints.
- Do not add, remove or rename translation keys. Every text changed in `en.ts` changes in `ar.ts` too.
- Do not rename code names that contain the old name, such as the event name `sanad:pick-slot` in `frontend/src/features/booking/pickSlot.ts`. Leave code comments alone.
- Text must stay readable: at least 4.5:1 contrast against its background, in light and dark mode.
- If a change seems to need a layout change (for example a much longer name that no longer fits the navbar), stop and say so instead of changing the layout.

## 3. The name

Search first, because the places below can change over time:

```bash
grep -rni "<old name>" frontend/src frontend/index.html backend/src
```

Search the Arabic name too. It is written with diacritics (`سَنَد`), so search with and without them.

Known places:

- `frontend/src/i18n/locales/en.ts` and `ar.ts`: `brand.name`, `brand.fullName`, and the sentences that use the name (gallery title, the FAQ "is typing" line, the contact map title and "is here" label, the contact email, the footer rights line, the privacy page introduction).
- `frontend/index.html`: the `<title>`.
- `backend/src/utils/xlsx.ts`: `book.creator` and the title in the first cell of each sheet.

## 4. The colours

1. `frontend/src/theme/theme.ts`, the `colors` object: the `light` and `dark` palettes (`primary`, `primaryDark`, `tint`, `wash`, `paper`, `text`, `textMuted`, `line`, `panel`, `frame`, and `accent` with `accentDark` for accent text). Most of the app takes its colours from here.
2. Also in `theme.ts`, outside the `colors` object: the hover colours (`action.hover` and the table row hover), written as `rgba(...)` of the main colour, and the light table header background.
3. Fixed colours in other files that follow the brand and must change with it:
   - `frontend/src/components/layout/PanelLayout.tsx`: `SIDEBAR_BG`, `CREAM`, and the sidebar link hover (`rgba(...)` of the cream)
   - `frontend/src/features/landing/ContactSection.tsx`: the map pin, and its pulse (`rgba(...)` of the accent)
   - `frontend/src/features/availability/DayPage.tsx`: the margin line of today's page (`rgba(...)` of the accent, light and dark)
   - `frontend/src/features/reservations/CalendarView.tsx`: the dim backdrop behind an open session (`rgba(...)` of the dark background)
   - `frontend/src/features/landing/FaqSection.tsx` and `LandingSection.tsx`: the beige backgrounds
   - `frontend/src/components/display/sheet.ts`: `sheet` (hex) and `glassSheet` (`rgba(...)`, light and dark), the card behind the appointment card, the login note and today's page
   - `frontend/src/features/landing/GallerySection.tsx`: the gallery frame in dark mode
   - `frontend/src/features/booking/AppointmentCard.tsx`: the handwriting, which follows the accent colour
   - `backend/src/utils/xlsx.ts`: `OLIVE`, `OLIVE_DARK`, `WASH`, `TINT`, and `HONEY`, which follows the accent colour. These are ARGB: `FF` followed by the hex without `#`.
4. Leave alone, because these colours have a meaning:
   - `warning` in `theme.ts` (including its dark `#c19c5e`): pending requests, waiting states, moved sessions and the "stable" progress. It is not the accent colour. Change it only if the person asks.
   - the red `error` colours
   - in `frontend/src/features/reservations/CalendarView.tsx`, the booking kinds and the pending colour
   - in `frontend/src/features/banners/bannerStyle.ts`, the honey of "schedule change" announcements
   - white (`#fff`)

To catch any fixed colour missing from this list (colours are written both ways):

```bash
grep -rn "#[0-9a-fA-F]\{6\}" frontend/src --include=*.ts --include=*.tsx
grep -rn "rgba\?(" frontend/src --include=*.ts --include=*.tsx
```

## 5. The logo and pictures

This skill cannot draw or make pictures. It can only say which ones need replacing, and put in place new files the person gives it.

Always, because they show the old name or colours:

- `frontend/public/logo-full.png` (light mode)
- `frontend/public/logo-full-dark.png` (dark mode)
- `frontend/public/favicon.png` (browser tab, panel, chat)
- `frontend/public/images/spine.webp` (the drawing in "How it works")

The photos also show the old colours (olive clothes, walls, the exercise band). Only if the person wants the photos to match:

- `frontend/public/images/hero.webp` (top of the home page)
- `frontend/public/images/services/` (6 photos, the services section)
- `frontend/public/images/gallery/` (5 photos, the gallery)
- `frontend/public/images/footer/` (4 photos, the footer)
- `frontend/public/images/login-door.webp` (the login page)

`frontend/public/images/chat-pattern.png` is only a shape; its colour comes from the theme, so leave it.

When the person gives new files:

1. Check each one before copying it:
   - Same format as the file it replaces (`.png` or `.webp`). The file name must stay the same, so a different format needs converting first: say so and skip that file.
   - Close to the same shape: width divided by height within about 5% of the old file. A different shape can move the layout, so say so and skip that file.
   - The logo files need a see-through background like the old ones.
2. Copy it over the old file, keeping the name.
3. Make browsers load the new file instead of the one they kept: search for the file's path in `frontend/src` and `frontend/index.html`, and raise its `?v=` number (`?v=3` becomes `?v=4`) everywhere it appears. Where the path has no `?v=`, add `?v=1` to the end of the path string. In the footer the path is built from a name (`/images/footer/${name}.webp`), so add it there once.
4. Look at the page where the picture shows, in light and dark mode.

## 6. Check

- Review `git diff` for the rebrand. The expected changes are text and colour values, picture replacements supplied by the user, and the corresponding `?v=` updates from section 5. Correct any unintended changes introduced by the rebrand.
- In `frontend/`: `pnpm lint` and `pnpm build`. If `xlsx.ts` changed, `pnpm typecheck` in `backend/`. At the root: `pnpm format:check`.
- Look at the landing page, the login page and the admin panel in English and Arabic, light and dark, at phone and desktop widths, and export one Excel file. Check that no part kept the old colours (for example a card or a hover) and that pending requests still look like pending requests.
- The frontend must run on port 5173. If another project holds it, Vite moves to 5174 and the API refuses the requests (`CLIENT_URL` in `backend/.env`), so logging in fails.

## 7. Report

End with:

- what changed (files, old and new values), including each picture that was replaced
- the pictures that still need replacing by hand, one line per file (list every photo inside a folder, not the folder), each with:
  - the full path on this computer, so the person can open the folder and drop the new file in. Build it from the project root (`git rev-parse --show-toplevel`), in the form the person's system uses, for example `F:\my projects\physio-clinic\frontend\public\logo-full.png` on Windows
  - where it shows
  - its format and size in pixels, which the new file must match

  This covers the logo files and the spine drawing if they were not given, and the photos if the person wants them to match.

- after the list, one line saying: after dropping new files in, call this skill again, or ask a developer, so browsers load the new pictures (`?v=`)
- pictures that were given but skipped, and why (format or shape)
- anything left alone and why
