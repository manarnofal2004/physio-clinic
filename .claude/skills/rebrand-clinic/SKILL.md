---
name: rebrand-clinic
description: Change the clinic's name or its colours without touching the layout. Use when someone asks to rename the clinic, or to change its brand, colours or theme.
---

# Rebrand the clinic

Changes the clinic's name and colours across the website, the staff panels and the Excel exports. Only names and colour values change: the layout, sizes, spacing, fonts and components stay exactly as they are.

## 1. Ask before changing anything

- The new name in English and in Arabic: a short name (navbar, chat) and a full name (footer, page title, Excel).
- The new colours. If only one main colour is given, propose the rest of the palette (dark, tint, wash, panel, frame) for light and dark mode, show it, and wait for a yes.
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

1. `frontend/src/theme/theme.ts`, the `colors` object: the `light` and `dark` palettes (`primary`, `primaryDark`, `tint`, `wash`, `paper`, `text`, `textMuted`, `line`, `warning`, `panel`, `frame`). Most of the app takes its colours from here.
2. Fixed colours in other files that follow the brand and must change with it:
   - `frontend/src/components/layout/PanelLayout.tsx`: `SIDEBAR_BG` and `CREAM`
   - `frontend/src/features/landing/ContactSection.tsx`: the map pin
   - `frontend/src/features/landing/FaqSection.tsx` and `LandingSection.tsx`: the beige backgrounds
   - `frontend/src/components/display/sheet.ts` and `frontend/src/features/landing/GallerySection.tsx`: the beige of sheets and the gallery frame
   - `frontend/src/features/banners/bannerStyle.ts` and `frontend/src/features/booking/AppointmentCard.tsx`: the honey (waiting) colour
   - `backend/src/utils/xlsx.ts`: `OLIVE`, `OLIVE_DARK`, `WASH`, `TINT`, `HONEY`. These are ARGB: `FF` followed by the hex without `#`.
3. Leave alone unless they clash with the new colours: the booking kinds in `frontend/src/features/reservations/CalendarView.tsx` (they tell kinds of booking apart), white (`#fff`) and the text colours.

To catch any fixed colour missing from this list:

```bash
grep -rn "#[0-9a-fA-F]\{6\}" frontend/src --include=*.ts --include=*.tsx
```

## 5. The logo

The logo and the icon are pictures, so this skill does not change them. Tell the person to replace these files with new ones of the same size and shape, keeping the file names:

- `frontend/public/logo-full.png` (light mode)
- `frontend/public/logo-full-dark.png` (dark mode)
- `frontend/public/favicon.png` (browser tab, panel, chat)

Browsers keep the old pictures, so after a new logo raise the `?v=3` number everywhere these files are loaded (search for `?v=`).

## 6. Check

- `git diff` must show only changed texts and colour values. Undo any other change.
- In `frontend/`: `pnpm lint` and `pnpm build`. If `xlsx.ts` changed, `pnpm typecheck` in `backend/`. At the root: `pnpm format:check`.
- Look at the landing page, the login page and the admin panel in English and Arabic, light and dark, at phone and desktop widths, and export one Excel file.

## 7. Report

End with what changed (files, old and new values), what the person still has to do by hand (the logo files), and anything left alone and why.
