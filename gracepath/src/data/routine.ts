export const ROUTINE_ITEMS = [
  { id: "pause", label: "Pause for one minute" },
  { id: "breathe", label: "Take five slow breaths" },
  { id: "write", label: "Write one line down" },
  { id: "move", label: "Move and stretch" },
  { id: "outside", label: "Step outside for a moment" },
  { id: "wind-down", label: "Wind down without a screen" },
] as const;

export function getLocalDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
