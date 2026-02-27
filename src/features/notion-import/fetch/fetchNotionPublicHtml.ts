function normalizePublicNotionUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new Error("Ingresa una URL pública de Notion.");
  }

  const withProtocol = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  const url = new URL(withProtocol);

  if (
    !url.hostname.includes("notion.site") &&
    !url.hostname.includes("notion.so")
  ) {
    throw new Error(
      "La URL debe ser pública de Notion (notion.site o notion.so).",
    );
  }

  return url.toString();
}

async function fetchDirect(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return response.text();
}

async function fetchViaAllOrigins(url: string): Promise<string> {
  const proxyUrl = `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`;
  const response = await fetch(proxyUrl);
  if (!response.ok) {
    throw new Error(`allorigins HTTP ${response.status}`);
  }
  return response.text();
}

export async function fetchNotionPublicHtml(
  rawUrl: string,
): Promise<{ html: string; normalizedUrl: string }> {
  const normalizedUrl = normalizePublicNotionUrl(rawUrl);

  try {
    const html = await fetchDirect(normalizedUrl);
    return { html, normalizedUrl };
  } catch {
    const html = await fetchViaAllOrigins(normalizedUrl);
    return { html, normalizedUrl };
  }
}
