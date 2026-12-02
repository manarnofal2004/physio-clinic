import { useState } from "react";
import type { Reservation } from "@shared/api-types";
import { useMyUpcomingReservations } from "./api";

const STORAGE_KEY = "seen-session-moves";
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

// One move of one reservation. A later move of the same reservation has a new
// rescheduledAt, so it gets a new key and shows again after "Got it".
const moveKey = (r: Reservation) => `${r.id}:${r.rescheduledAt}`;

// A session still going ahead that the clinic moved in the last 7 days.
const isRecentMove = (r: Reservation) =>
  (r.status === "pending" || r.status === "accepted") &&
  r.previousScheduledAt !== null &&
  r.rescheduledAt !== null &&
  Date.now() - new Date(r.rescheduledAt).getTime() < WEEK_MS;

const readSeen = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]") as string[];
  } catch {
    return [];
  }
};

// The patient's upcoming sessions that were moved recently and not dismissed in this
// browser, and "Got it", which dismisses the ones shown now.
export const useRecentMoves = () => {
  const upcoming = useMyUpcomingReservations();
  const [seen, setSeen] = useState(readSeen);

  const list = upcoming.data ?? [];
  const moves = list.filter((r) => isRecentMove(r) && !seen.includes(moveKey(r)));

  const dismiss = () => {
    // Keep only keys of sessions still listed, so the saved list doesn't grow forever.
    const listed = list.map(moveKey);
    const next = [...seen.filter((key) => listed.includes(key)), ...moves.map(moveKey)];
    setSeen(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Without storage the notice just comes back on the next visit.
    }
  };

  return { moves, dismiss };
};
