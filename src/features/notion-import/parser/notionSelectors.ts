export const HEADING_SELECTOR = "h1, h2, h3";

export function isHeadingElement(
  element: Element,
): element is HTMLHeadingElement {
  const tag = element.tagName.toLowerCase();
  return tag === "h1" || tag === "h2" || tag === "h3";
}

export function isDetailsToggle(
  element: Element,
): element is HTMLDetailsElement {
  return element.tagName.toLowerCase() === "details";
}

export function isFallbackToggle(element: Element): boolean {
  if (isDetailsToggle(element)) {
    return false;
  }

  const className = (element.getAttribute("class") ?? "").toLowerCase();
  if (!className.includes("toggle")) {
    return false;
  }

  return (
    element.querySelector("summary") !== null ||
    element.querySelector(HEADING_SELECTOR) !== null
  );
}

export function cleanText(value: string | null | undefined): string {
  return (value ?? "").replace(/\s+/g, " ").trim();
}
