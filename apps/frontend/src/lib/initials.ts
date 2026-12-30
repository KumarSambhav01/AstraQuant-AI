/** "Ada Lovelace" → "AL", "Ada" → "A". */
export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const initials = (parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "");

  return initials.toUpperCase() || "?";
}
