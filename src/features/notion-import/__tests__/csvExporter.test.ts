import { describe, expect, it } from "vitest";
import { buildAnkiCsv, buildDownloadFileName } from "../export/csvExporter";

describe("csvExporter", () => {
  it("escapes quotes and keeps line breaks in fields", () => {
    const csv = buildAnkiCsv([
      {
        deck: "Mazo Demo",
        front: 'Pregunta con "comillas"',
        back: "<p>Línea 1</p>\n<p>Línea 2</p>",
        tags: "bio celula",
        sourceToggleId: "t-1",
      },
    ]);

    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain('"Pregunta con ""comillas"""');
    expect(csv).toContain('"<p>Línea 1</p>\n<p>Línea 2</p>"');
  });

  it("builds safe file name from deck name", () => {
    const fileName = buildDownloadFileName("Histología - Parcial #1");

    expect(fileName).toMatch(/^histologa-parcial-1-\d{4}-\d{2}-\d{2}\.csv$/);
  });
});
