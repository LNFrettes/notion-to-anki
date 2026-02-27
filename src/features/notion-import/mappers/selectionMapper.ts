import type { ParsedNotionDocument } from "../types";

export function getToggleIdsForHeading(
  parsed: ParsedNotionDocument,
  headingId: string,
): string[] {
  return parsed.toggles
    .filter((toggle) => toggle.headingIds.includes(headingId))
    .map((toggle) => toggle.id);
}

export function toggleIdsFromHeading(
  parsed: ParsedNotionDocument,
  selectedToggleIds: string[],
  headingId: string,
  checked: boolean,
): string[] {
  const headingToggleIds = getToggleIdsForHeading(parsed, headingId);
  const next = new Set(selectedToggleIds);

  headingToggleIds.forEach((toggleId) => {
    if (checked) {
      next.add(toggleId);
    } else {
      next.delete(toggleId);
    }
  });

  return Array.from(next);
}

export function toggleSingle(
  selectedToggleIds: string[],
  toggleId: string,
  checked: boolean,
): string[] {
  const next = new Set(selectedToggleIds);

  if (checked) {
    next.add(toggleId);
  } else {
    next.delete(toggleId);
  }

  return Array.from(next);
}

export function isHeadingFullySelected(
  parsed: ParsedNotionDocument,
  selectedToggleIds: string[],
  headingId: string,
): boolean {
  const headingToggleIds = getToggleIdsForHeading(parsed, headingId);
  if (headingToggleIds.length === 0) {
    return false;
  }

  const selectedSet = new Set(selectedToggleIds);
  return headingToggleIds.every((id) => selectedSet.has(id));
}

export function getUngroupedToggles(parsed: ParsedNotionDocument) {
  return parsed.toggles.filter((toggle) => toggle.headingIds.length === 0);
}
