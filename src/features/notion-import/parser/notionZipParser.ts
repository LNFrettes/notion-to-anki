import JSZip from "jszip";
import { parseNotionHtml } from "./notionHtmlParser";
import type { MediaAsset, ParseZipResult } from "../types";

function normalizeZipPath(path: string): string {
  return path
    .replace(/\\/g, "/")
    .split("/")
    .filter((segment) => segment.length > 0 && segment !== ".")
    .reduce<string[]>((segments, segment) => {
      if (segment === "..") {
        segments.pop();
        return segments;
      }
      segments.push(segment);
      return segments;
    }, [])
    .join("/");
}

function dirname(path: string): string {
  const normalized = normalizeZipPath(path);
  const index = normalized.lastIndexOf("/");
  return index === -1 ? "" : normalized.slice(0, index);
}

function joinPath(baseDir: string, relativePath: string): string {
  if (/^(data:|https?:|blob:|file:|\/)/i.test(relativePath)) {
    return relativePath;
  }

  const combined = baseDir ? `${baseDir}/${relativePath}` : relativePath;
  return normalizeZipPath(combined);
}

function decodeSafe(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function isHtmlFileName(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  return normalized.endsWith(".html") || normalized.endsWith(".htm");
}

function rankHtmlCandidate(path: string): number {
  const normalized = normalizeZipPath(path).toLowerCase();
  const fileName = normalized.split("/").pop() ?? normalized;
  const depth = normalized.split("/").length;

  let score = 0;

  if (
    normalized.includes("private & share") ||
    normalized.includes("private-and-share") ||
    normalized.includes("private_and_share")
  ) {
    score += 100;
  }

  if (fileName === "index.html" || fileName === "index.htm") {
    score += 50;
  }

  score -= depth;
  return score;
}

function resolveZipPathCandidates(htmlDir: string, source: string): string[] {
  const raw = source.trim();
  const fromHtmlDir = joinPath(htmlDir, raw);
  const direct = normalizeZipPath(raw.replace(/^\/+/, ""));
  const decoded = normalizeZipPath(decodeSafe(raw).replace(/^\/+/, ""));
  const decodedFromHtmlDir = joinPath(htmlDir, decodeSafe(raw));

  const candidates = [fromHtmlDir, direct, decodedFromHtmlDir, decoded];
  return Array.from(
    new Set(candidates.filter((candidate) => candidate.length > 0)),
  );
}

function sanitizeFileName(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/\s+/g, "-")
      .replace(/[^a-z0-9._-]/g, "-")
      .replace(/-{2,}/g, "-")
      .replace(/^-+|-+$/g, "") || "asset"
  );
}

function findPrimaryHtml(zip: JSZip): JSZip.JSZipObject {
  const entries = Object.values(zip.files).filter((entry) => !entry.dir);

  const htmlCandidates = Object.values(zip.files).filter(
    (entry) => !entry.dir && isHtmlFileName(entry.name),
  );

  if (htmlCandidates.length > 0) {
    return [...htmlCandidates].sort((a, b) => {
      return rankHtmlCandidate(b.name) - rankHtmlCandidate(a.name);
    })[0];
  }

  const preview = entries
    .map((entry) => normalizeZipPath(entry.name))
    .slice(0, 12)
    .join(", ");

  throw new Error(
    `El ZIP no contiene ningún archivo HTML visible (.html/.htm). Archivos detectados: ${preview || "(vacío)"}`,
  );
}

function looksLikeHtmlContent(content: string): boolean {
  const normalized = content.toLowerCase();
  return (
    normalized.includes("<html") ||
    normalized.includes("<!doctype html") ||
    normalized.includes("<body")
  );
}

async function findPrimaryHtmlByContent(
  zip: JSZip,
): Promise<JSZip.JSZipObject | null> {
  const candidates = Object.values(zip.files)
    .filter((entry) => !entry.dir)
    .sort((a, b) => rankHtmlCandidate(b.name) - rankHtmlCandidate(a.name))
    .slice(0, 24);

  for (const entry of candidates) {
    const lower = entry.name.toLowerCase();
    if (lower.endsWith(".zip") || isImagePath(lower)) {
      continue;
    }

    try {
      const text = await entry.async("text");
      if (looksLikeHtmlContent(text)) {
        return entry;
      }
    } catch {
      // ignore binary/unreadable entries
    }
  }

  return null;
}

async function findPrimaryHtmlSource(
  zip: JSZip,
  depth = 0,
): Promise<{ zip: JSZip; htmlEntry: JSZip.JSZipObject }> {
  try {
    const htmlEntry = findPrimaryHtml(zip);
    return { zip, htmlEntry };
  } catch {
    const byContent = await findPrimaryHtmlByContent(zip);
    if (byContent) {
      return { zip, htmlEntry: byContent };
    }

    if (depth >= 1) {
      throw new Error(
        "No se encontró HTML dentro del ZIP. Verifica que sea la exportación HTML completa de Notion.",
      );
    }

    const nestedZipEntries = Object.values(zip.files).filter(
      (entry) => !entry.dir && entry.name.toLowerCase().endsWith(".zip"),
    );

    for (const nestedZipEntry of nestedZipEntries) {
      try {
        const nestedBuffer = await nestedZipEntry.async("arraybuffer");
        const nestedZip = await JSZip.loadAsync(nestedBuffer);
        const nestedSource = await findPrimaryHtmlSource(nestedZip, depth + 1);
        return nestedSource;
      } catch {
        // keep trying other nested zip entries
      }
    }

    throw new Error(
      "No se encontró HTML dentro del ZIP. Verifica que sea la exportación HTML completa de Notion.",
    );
  }
}

function isImagePath(path: string): boolean {
  return /\.(png|jpe?g|gif|webp|svg|bmp|avif)$/i.test(path);
}

export async function parseNotionZip(file: File): Promise<ParseZipResult> {
  if (!file.name.toLowerCase().endsWith(".zip")) {
    throw new Error("El archivo debe ser ZIP (.zip).");
  }

  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const htmlSource = await findPrimaryHtmlSource(zip);
  const sourceZip = htmlSource.zip;
  const htmlEntry = htmlSource.htmlEntry;
  const htmlPath = normalizeZipPath(htmlEntry.name);
  const htmlDir = dirname(htmlPath);

  const htmlContent = await htmlEntry.async("text");

  const mediaAssetByPath = new Map<string, MediaAsset>();
  const referencedPaths = new Set<string>();
  const captureReferencedPaths = (rawHtml: string) => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(rawHtml, "text/html");
    doc.querySelectorAll("img").forEach((img) => {
      const src = img.getAttribute("src");
      if (!src || /^(data:|https?:|blob:|file:|\/)/i.test(src)) {
        return;
      }

      const pathCandidates = resolveZipPathCandidates(htmlDir, src);
      pathCandidates.forEach((candidate) => referencedPaths.add(candidate));
    });
  };

  captureReferencedPaths(htmlContent);

  for (const resolvedPath of referencedPaths) {
    const zipEntry = sourceZip.file(resolvedPath);
    if (!zipEntry || zipEntry.dir || !isImagePath(resolvedPath)) {
      continue;
    }

    const blob = await zipEntry.async("blob");
    const baseName = sanitizeFileName(resolvedPath.split("/").pop() ?? "asset");
    const fileName = `${mediaAssetByPath.size + 1}-${baseName}`;
    const objectUrl = URL.createObjectURL(blob);
    const mediaAsset: MediaAsset = {
      fileName,
      blob,
      objectUrl,
    };

    mediaAssetByPath.set(resolvedPath, mediaAsset);
  }

  const parsed = parseNotionHtml(htmlContent, {
    resolveImageSrc: (source) => {
      if (/^(data:|https?:|blob:|file:|\/)/i.test(source)) {
        return source;
      }

      const pathCandidates = resolveZipPathCandidates(htmlDir, source);
      for (const resolvedPath of pathCandidates) {
        const mediaAsset = mediaAssetByPath.get(resolvedPath);
        if (mediaAsset) {
          return mediaAsset.objectUrl;
        }
      }

      return null;
    },
  });

  if (mediaAssetByPath.size === 0) {
    parsed.warnings.push(
      "No se detectaron imágenes del ZIP para la vista previa.",
    );
  }

  return {
    parsed,
    mediaAssets: Array.from(mediaAssetByPath.values()),
  };
}

export function rewriteCardHtmlForAnkiMedia(
  html: string,
  mediaAssets: MediaAsset[],
): string {
  let nextHtml = html;

  mediaAssets.forEach((asset) => {
    if (!nextHtml.includes(asset.objectUrl)) {
      return;
    }

    nextHtml = nextHtml.split(asset.objectUrl).join(asset.fileName);
  });

  return nextHtml;
}
