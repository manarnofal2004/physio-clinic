// A free time picked outside the booking form (on the "today" page of the landing)
// is handed to the form with a browser event, so the two sections don't need to know
// each other. The form listens, fills in the day and the time, and the page scrolls to it.

const EVENT = "sanad:pick-slot";

export interface PickedSlot {
  date: string; // "2026-11-29"
  scheduledAt: string; // the slot's exact moment, as the server sent it
}

export const pickSlot = (slot: PickedSlot) =>
  window.dispatchEvent(new CustomEvent<PickedSlot>(EVENT, { detail: slot }));

// Returns the function that stops listening, so it fits straight into useEffect.
export const onPickSlot = (listener: (slot: PickedSlot) => void) => {
  const handle = (event: Event) => listener((event as CustomEvent<PickedSlot>).detail);
  window.addEventListener(EVENT, handle);
  return () => window.removeEventListener(EVENT, handle);
};
