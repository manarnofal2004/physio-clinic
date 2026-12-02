import type { Response } from "express";
import ExcelJS from "exceljs";
import { env } from "../config/env.js";
import { clinicDayAndTime } from "./time.js";

// The site's colours, used 60-30-10: the light rows carry most of the sheet, olive
// marks the title and the header row, and honey is kept for the few values that
// need attention.
const OLIVE = "FF4F6A2A";
const OLIVE_DARK = "FF33461B";
const WASH = "FFF7F2EA"; // every other row, a lighter take on the page's beige
const TINT = "FFE3EAD6"; // thin lines between rows
const HONEY = "FF9A6B1F";
const INK = "FF2B2B2B";
const MUTED = "FF6B6B6B";

// How many lines a wrapped text takes in a column this wide (in characters).
const linesIn = (text: string, width: number) =>
  text
    .split("\n")
    .reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / (width - 2))), 0);

export interface SheetColumn<T> {
  header: string;
  width: number; // in Excel's character units
  // Text, a number, a Date (written as the clinic's day), null or undefined.
  value: (row: T) => string | number | Date | null | undefined;
  wrap?: boolean; // long text that may take more than one line
  // "accent" paints the value in honey, "good" in olive, for the 10% that should stand out.
  tone?: (row: T) => "accent" | "good" | undefined;
}

interface Sheet<T> {
  title: string; // "Patients", also the tab name
  subtitle: string; // e.g. "12 patients, exported 29 Nov 2026"
  rows: readonly T[];
  columns: readonly SheetColumn<T>[];
}

const HEADER_ROW = 4; // title, subtitle, a gap, then the header

// A Date as the clinic's calendar day, stored at midnight UTC so Excel shows that day.
const clinicDay = (date: Date) => {
  const [y, m, d] = clinicDayAndTime(date, env.CLINIC_TIMEZONE).day.split("-").map(Number);
  return new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1));
};

// A real Excel file in the clinic's colours: a title, a frozen olive header with
// filters, light rows in turn, dates as dates, and phone numbers kept as text.
export async function toXlsx<T>({ title, subtitle, rows, columns }: Sheet<T>): Promise<Buffer> {
  const book = new ExcelJS.Workbook();
  book.creator = "Sanad Physiotherapy";
  book.created = new Date();
  const sheet = book.addWorksheet(title, {
    views: [{ state: "frozen", ySplit: HEADER_ROW, showGridLines: false }],
    pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  sheet.columns = columns.map((c) => ({ width: c.width }));
  const last = columns.length;

  // Title and subtitle above the table.
  sheet.getCell(1, 1).value = `Sanad Physiotherapy: ${title}`;
  sheet.getCell(1, 1).font = { name: "Georgia", size: 16, bold: true, color: { argb: OLIVE_DARK } };
  sheet.getRow(1).height = 26;
  sheet.getCell(2, 1).value = subtitle;
  sheet.getCell(2, 1).font = { size: 10, italic: true, color: { argb: HONEY } };
  sheet.getRow(3).height = 8;

  // The header row.
  const header = sheet.getRow(HEADER_ROW);
  header.height = 24;
  columns.forEach((c, i) => {
    const cell = header.getCell(i + 1);
    cell.value = c.header;
    cell.font = { bold: true, size: 11, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: OLIVE } };
    cell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  });

  // The rows.
  rows.forEach((row, r) => {
    const line = sheet.getRow(HEADER_ROW + 1 + r);
    // Excel doesn't grow a row for wrapped text by itself, so make room for the
    // longest wrapped cell: each written line counts, and a long one takes about one
    // line per column width of characters. 409 is the tallest row Excel allows.
    const lines = Math.max(
      1,
      ...columns.map((c) => {
        const value = c.value(row);
        return c.wrap && typeof value === "string" ? linesIn(value, c.width) : 1;
      }),
    );
    line.height = Math.min(409, Math.max(22, lines * 15 + 7));
    const shaded = r % 2 === 1;
    columns.forEach((c, i) => {
      const cell = line.getCell(i + 1);
      const value = c.value(row);
      if (value instanceof Date) {
        cell.value = clinicDay(value);
        cell.numFmt = "dd mmm yyyy";
      } else if (typeof value === "string" && /^0\d{5,14}$/.test(value)) {
        // A phone like 0599123456: a number shown with its leading 0, so Excel keeps
        // the 0 without marking the cell as "number stored as text".
        cell.value = Number(value);
        cell.numFmt = "0".repeat(value.length);
      } else {
        // Other text stays text, so a value starting with "=" is never run as a formula.
        cell.value = value ?? "";
      }
      const tone = c.tone?.(row);
      cell.font = {
        size: 11,
        bold: Boolean(tone),
        color: { argb: tone === "accent" ? HONEY : tone === "good" ? OLIVE : INK },
      };
      if (shaded) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: WASH } };
      cell.alignment = {
        vertical: "middle",
        horizontal: "left",
        indent: 1,
        wrapText: Boolean(c.wrap),
      };
      cell.border = { bottom: { style: "thin", color: { argb: TINT } } };
    });
  });

  if (rows.length === 0) {
    sheet.getCell(HEADER_ROW + 1, 1).value = "Nothing matches these filters.";
    sheet.getCell(HEADER_ROW + 1, 1).font = { italic: true, color: { argb: MUTED } };
  }

  sheet.autoFilter = {
    from: { row: HEADER_ROW, column: 1 },
    to: { row: HEADER_ROW + Math.max(rows.length, 1), column: last },
  };

  return Buffer.from(await book.xlsx.writeBuffer());
}

export function sendXlsx(res: Response, filename: string, file: Buffer) {
  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  );
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.send(file);
}

// "29 Nov 2026" for the subtitle.
export const exportDay = () =>
  new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: env.CLINIC_TIMEZONE,
  }).format(new Date());
