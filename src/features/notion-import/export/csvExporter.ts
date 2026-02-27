import type { AnkiCard } from "../types";

function escapeCsvField(value: string): string {
  const safe = value.replace(/"/g, '""');
  return `"${safe}"`;
}

export function buildAnkiCsv(cards: AnkiCard[]): string {
  const header = ["front", "back", "tags"];
  const rows = cards.map((card) => [card.front, card.back, card.tags]);

  const serialized = [header, ...rows]
    .map((row) => row.map((column) => escapeCsvField(column ?? "")).join(","))
    .join("\n");

  return `\uFEFF${serialized}`;
}

export function buildDownloadFileName(deckName: string): string {
  const clean = deckName
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "");

  return `${clean || "anki-deck"}-${new Date().toISOString().slice(0, 10)}.csv`;
}
