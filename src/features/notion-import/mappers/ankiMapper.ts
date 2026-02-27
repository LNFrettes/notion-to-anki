import type { AnkiCard, ToggleNode } from "../types";

function normalizeTag(value: string): string {
  return value
    .toLowerCase()
    .replace(/\s+/g, "_")
    .replace(/[^a-z0-9_-]/g, "")
    .replace(/_{2,}/g, "_")
    .replace(/^_+|_+$/g, "");
}

export function mapTogglesToAnkiCards(
  toggles: ToggleNode[],
  deckName: string,
): AnkiCard[] {
  return toggles.map((toggle) => {
    const headingTags = toggle.headingPath.map(normalizeTag).filter(Boolean);

    return {
      deck: deckName,
      front: toggle.title,
      back: toggle.contentHtml || toggle.contentText,
      tags: headingTags.join(" "),
      sourceToggleId: toggle.id,
    };
  });
}
