import type {
  HeadingLevel,
  HeadingNode,
  ParsedNotionDocument,
  ToggleNode,
} from "../types";
import {
  cleanText,
  isDetailsToggle,
  isFallbackToggle,
  isHeadingElement,
} from "./notionSelectors";

interface ParseOptions {
  baseUrl?: string;
  resolveImageSrc?: (source: string) => string | null;
}

interface HeadingState {
  byLevel: Partial<Record<HeadingLevel, HeadingNode>>;
  byId: Map<string, HeadingNode>;
}

function getHeadingLevel(element: HTMLHeadingElement): HeadingLevel {
  return Number(element.tagName.slice(1)) as HeadingLevel;
}

function appendHeading(
  headingState: HeadingState,
  headings: HeadingNode[],
  title: string,
  level: HeadingLevel,
): HeadingNode {
  const currentOrder = headings.length + 1;

  if (level < 3) {
    delete headingState.byLevel[(level + 1) as HeadingLevel];
  }
  if (level < 2) {
    delete headingState.byLevel[(level + 2) as HeadingLevel];
  }

  const parentCandidateLevels: HeadingLevel[] = level === 3 ? [2, 1] : [1];
  let parentId: string | null = null;

  for (const parentLevel of parentCandidateLevels) {
    const parent = headingState.byLevel[parentLevel];
    if (parent) {
      parentId = parent.id;
      parent.childrenIds.push(`h-${currentOrder}`);
      break;
    }
  }

  const heading: HeadingNode = {
    id: `h-${currentOrder}`,
    level,
    title: title || `Título ${currentOrder}`,
    parentId,
    childrenIds: [],
    order: currentOrder,
  };

  headings.push(heading);
  headingState.byLevel[level] = heading;
  headingState.byId.set(heading.id, heading);

  return heading;
}

function getHeadingPath(headingState: HeadingState): {
  ids: string[];
  labels: string[];
} {
  const orderedLevels: HeadingLevel[] = [1, 2, 3];
  const ids: string[] = [];
  const labels: string[] = [];

  orderedLevels.forEach((level) => {
    const heading = headingState.byLevel[level];
    if (heading) {
      ids.push(heading.id);
      labels.push(heading.title);
    }
  });

  return { ids, labels };
}

function extractFromDetails(detailsElement: HTMLDetailsElement): {
  title: string;
  titleHtml: string;
  contentHtml: string;
  contentText: string;
  imageCount: number;
} {
  const summary = detailsElement.querySelector(":scope > summary");

  const titleHtml = summary?.innerHTML.trim() ?? "";
  const title = cleanText(summary?.textContent) || "Toggle sin título";

  const clone = detailsElement.cloneNode(true) as HTMLDetailsElement;
  const cloneSummary = clone.querySelector(":scope > summary");
  cloneSummary?.remove();

  const contentHtml = clone.innerHTML.trim();
  const contentText = cleanText(clone.textContent);
  const imageCount = clone.querySelectorAll("img").length;

  return {
    title,
    titleHtml,
    contentHtml,
    contentText,
    imageCount,
  };
}

function absolutizeImageSources(root: Element, options: ParseOptions): void {
  const { baseUrl, resolveImageSrc } = options;

  const images = root.querySelectorAll("img");
  images.forEach((img) => {
    const source = img.getAttribute("src");
    if (!source) {
      return;
    }

    if (resolveImageSrc) {
      const resolvedByCallback = resolveImageSrc(source);
      if (resolvedByCallback) {
        img.setAttribute("src", resolvedByCallback);
        return;
      }
    }

    if (!baseUrl) {
      return;
    }

    try {
      const resolved = new URL(source, baseUrl).toString();
      img.setAttribute("src", resolved);
    } catch {
      // keep original src when URL resolution fails
    }
  });
}

function extractFromFallback(element: Element): {
  title: string;
  titleHtml: string;
  contentHtml: string;
  contentText: string;
  imageCount: number;
} {
  const summary = element.querySelector("summary");
  const internalHeading = element.querySelector("h1, h2, h3");
  const titleElement = summary ?? internalHeading;

  const titleHtml = titleElement?.innerHTML.trim() ?? "";
  const title = cleanText(titleElement?.textContent) || "Toggle sin título";

  const clone = element.cloneNode(true) as Element;
  const cloneTitleElement =
    clone.querySelector("summary") ?? clone.querySelector("h1, h2, h3");
  cloneTitleElement?.remove();

  const contentHtml = clone.innerHTML.trim();
  const contentText = cleanText(clone.textContent);
  const imageCount = clone.querySelectorAll("img").length;

  return {
    title,
    titleHtml,
    contentHtml,
    contentText,
    imageCount,
  };
}

export function parseNotionHtml(
  rawHtml: string,
  options: ParseOptions = {},
): ParsedNotionDocument {
  const parser = new DOMParser();
  const doc = parser.parseFromString(rawHtml, "text/html");

  const headings: HeadingNode[] = [];
  const toggles: ToggleNode[] = [];
  const warnings: string[] = [];

  const headingState: HeadingState = {
    byLevel: {},
    byId: new Map(),
  };

  const visited = new Set<Element>();
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_ELEMENT);

  while (walker.nextNode()) {
    const current = walker.currentNode as Element;

    if (isHeadingElement(current)) {
      appendHeading(
        headingState,
        headings,
        cleanText(current.textContent),
        getHeadingLevel(current),
      );
      continue;
    }

    if (visited.has(current)) {
      continue;
    }

    const isToggle = isDetailsToggle(current) || isFallbackToggle(current);
    if (!isToggle) {
      continue;
    }

    visited.add(current);

    const extraction = isDetailsToggle(current)
      ? extractFromDetails(current)
      : extractFromFallback(current);

    const parser = new DOMParser();
    const contentDoc = parser.parseFromString(
      `<div>${extraction.contentHtml}</div>`,
      "text/html",
    );
    const wrapper = contentDoc.body.firstElementChild;
    if (wrapper) {
      absolutizeImageSources(wrapper, options);
      extraction.contentHtml = wrapper.innerHTML.trim();
    }

    const headingPath = getHeadingPath(headingState);

    if (!extraction.contentHtml && !extraction.contentText) {
      warnings.push(`El toggle "${extraction.title}" no tiene contenido.`);
    }

    toggles.push({
      id: `t-${toggles.length + 1}`,
      title: extraction.title,
      titleHtml: extraction.titleHtml,
      contentHtml: extraction.contentHtml,
      contentText: extraction.contentText,
      headingIds: headingPath.ids,
      headingPath: headingPath.labels,
      order: toggles.length + 1,
      imageCount: extraction.imageCount,
    });
  }

  if (toggles.length === 0) {
    warnings.push("No se detectaron toggles en el HTML cargado.");
  }

  return {
    headings,
    toggles,
    warnings,
    totalImages: toggles.reduce((acc, toggle) => acc + toggle.imageCount, 0),
  };
}
