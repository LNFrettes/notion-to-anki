import { buildApkgBlob } from "../export/apkgExporter";
import { buildDownloadFileName } from "../export/csvExporter";
import { rewriteCardHtmlForAnkiMedia } from "../parser/notionZipParser";
import type { AnkiCard, MediaAsset } from "../types";

export function useCsvExport() {
  const exportCards = async (
    cards: AnkiCard[],
    deckName: string,
    mediaAssets: MediaAsset[],
  ) => {
    const normalizedDeckName = deckName.trim() || "Deck Notion";

    const rewrittenCards = cards.map((card) => ({
      ...card,
      back: rewriteCardHtmlForAnkiMedia(card.back, mediaAssets),
    }));

    const apkgBlob = await buildApkgBlob(
      rewrittenCards,
      normalizedDeckName,
      mediaAssets,
    );

    const url = window.URL.createObjectURL(apkgBlob);

    const link = document.createElement("a");
    link.href = url;
    link.download = buildDownloadFileName(normalizedDeckName).replace(
      /\.csv$/i,
      ".apkg",
    );
    document.body.appendChild(link);
    link.click();

    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  };

  return { exportCards };
}
