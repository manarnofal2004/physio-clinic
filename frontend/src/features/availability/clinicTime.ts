import { clinicTime } from "@/lib/dates";

// Minutes since midnight in clinic time, e.g. "08:45" -> 525.
// Used to place a session on the day's timeline.
export const clinicMinutes = (iso: string) => {
  const [hours = 0, minutes = 0] = clinicTime(iso).split(":").map(Number);
  return hours * 60 + minutes;
};
