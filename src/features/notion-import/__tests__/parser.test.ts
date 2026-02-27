import { describe, expect, it } from "vitest";
import { parseNotionHtml } from "../parser/notionHtmlParser";
import { rewriteCardHtmlForAnkiMedia } from "../parser/notionZipParser";

describe("ZIP HTML media mapping", () => {
  it("resolves relative image src through parser callback", () => {
    const parsed = parseNotionHtml(
      `
      <h1>Biología</h1>
      <details>
        <summary>¿Qué es una célula?</summary>
        <p>Contenido</p>
        <img src="assets/celula.png" alt="celula" />
      </details>
      `,
      {
        resolveImageSrc: (source) =>
          source === "assets/celula.png" ? "blob:media-1" : null,
      },
    );

    expect(parsed.toggles).toHaveLength(1);
    expect(parsed.toggles[0].contentHtml).toContain("blob:media-1");
  });

  it("rewrites preview blob urls to media filenames for anki export", () => {
    const html =
      '<p>Texto<img src="blob:media-1" alt="a" /><img src="blob:media-2" alt="b" /></p>';

    const rewritten = rewriteCardHtmlForAnkiMedia(html, [
      {
        fileName: "1-celula.png",
        blob: new Blob(["a"], { type: "image/png" }),
        objectUrl: "blob:media-1",
      },
      {
        fileName: "2-nucleo.png",
        blob: new Blob(["b"], { type: "image/png" }),
        objectUrl: "blob:media-2",
      },
    ]);

    expect(rewritten).toContain('src="1-celula.png"');
    expect(rewritten).toContain('src="2-nucleo.png"');
  });
});
