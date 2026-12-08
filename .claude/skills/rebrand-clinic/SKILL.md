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

## 2. Rules

- Change only string values and colour values. Never change JSX, components, imports, `sx` sizes, spacing, positions, fonts or breakpoints.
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
   - `frontend/src/components/layout/PanelLayout.tsx`: `SIDEBAR_BG` and `CREAM`
   - `frontend/src/features/landing/ContactSection.tsx`: the map pin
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

The logo, the icon and some drawings are pictures in the old colours, so this skill does not change them. Tell the person to replace these files with new ones of the same size and shape, keeping the file names:

- `frontend/public/logo-full.png` (light mode)
- `frontend/public/logo-full-dark.png` (dark mode)
- `frontend/public/favicon.png` (browser tab, panel, chat)
- `frontend/public/images/spine.webp` (the drawing in "How it works")

The photos in `frontend/public/images/` can stay.

Browsers keep the old pictures, so after a new logo raise the `?v=3` number everywhere these files are loaded (search for `?v=`).

## 6. Check

- `git diff` must show only changed texts and colour values. Undo any other change.
- In `frontend/`: `pnpm lint` and `pnpm build`. If `xlsx.ts` changed, `pnpm typecheck` in `backend/`. At the root: `pnpm format:check`.
- Look at the landing page, the login page and the admin panel in English and Arabic, light and dark, at phone and desktop widths, and export one Excel file. Check that no part kept the old colours (for example a card or a hover) and that pending requests still look like pending requests.
- The frontend must run on port 5173. If another project holds it, Vite moves to 5174 and the API refuses the requests (`CLIENT_URL` in `backend/.env`), so logging in fails.

## 7. Report

End with what changed (files, old and new values), what the person still has to do by hand (the logo files and the spine drawing), and anything left alone and why.
