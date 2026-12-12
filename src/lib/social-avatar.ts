function extractInstagramHandle(raw?: string | null): string | null {
  if (!raw) return null;
  const clean = raw
    .trim()
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, "")
    .replace(/[/?#].*$/, "")
    .replace(/^@/, "");
  return /^[A-Za-z0-9_.]{2,30}$/.test(clean) ? clean : null;
}

function extractFacebookTarget(raw?: string | null): {
  handle: string | null;
  url: string | null;
} {
  if (!raw) return { handle: null, url: null };
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) {
    const m = trimmed.match(/(?:facebook\.com|fb\.com)\/([^/?#]+)/i);
    const slug = m?.[1];
    const validSlug =
      slug && !["profile.php", "people", "share", "groups"].includes(slug.toLowerCase())
        ? slug
        : null;
    return { handle: validSlug, url: trimmed };
  }
  const clean = trimmed
    .replace(/^(?:www\.)?(?:facebook\.com|fb\.com)\//i, "")
    .replace(/[/?#].*$/, "")
    .replace(/^@/, "");
  if (!clean) return { handle: null, url: null };
  return {
    handle: clean,
    url: `https://www.facebook.com/${clean}`,
  };
}

async function checkImageUrlValid(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, {
      method: "GET",
      redirect: "follow",
      signal: AbortSignal.timeout(3000),
      headers: { "User-Agent": "PhotoFlow/1.0" },
    });
    if (!res.ok) return null;
    const ct = res.headers.get("content-type") || "";
    if (!ct.toLowerCase().startsWith("image/")) return null;
    return res.url || url;
  } catch {
    return null;
  }
}

async function extractOgImageFromPage(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, {
      method: "GET",
      redirect: "follow",
      signal: AbortSignal.timeout(3000),
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; PhotoFlowBot/1.0; +https://photoflow-xi.vercel.app)",
        "Accept-Language": "en-US,en;q=0.9",
      },
    });
    if (!res.ok) return null;
    const html = await res.text();
    const match =
      html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
      html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
    const imgUrl = match?.[1]?.replace(/&amp;/g, "&");
    if (!imgUrl || !imgUrl.startsWith("https://")) return null;
    // Ignore Instagram/Facebook generic login logo placeholders
    if (/static\.cdninstagram\.com|rsrc\.php\/v3|facebook\.com\/images\/fb_icon/i.test(imgUrl)) {
      return null;
    }
    return imgUrl;
  } catch {
    return null;
  }
}

export async function resolveClientAvatarUrl(params: {
  instagram?: string | null;
  facebook?: string | null;
}): Promise<string | null> {
  try {
    const igHandle = extractInstagramHandle(params.instagram);
    if (igHandle) {
      const viaUnavatar = await checkImageUrlValid(
        `https://unavatar.io/instagram/${encodeURIComponent(igHandle)}?fallback=false`
      );
      if (viaUnavatar) return viaUnavatar;

      const viaOg = await extractOgImageFromPage(
        `https://www.instagram.com/${encodeURIComponent(igHandle)}/`
      );
      if (viaOg) return viaOg;
    }

    const fb = extractFacebookTarget(params.facebook);
    if (fb.handle) {
      const viaUnavatar = await checkImageUrlValid(
        `https://unavatar.io/facebook/${encodeURIComponent(fb.handle)}?fallback=false`
      );
      if (viaUnavatar) return viaUnavatar;
    }
    if (fb.url) {
      const viaOg = await extractOgImageFromPage(fb.url);
      if (viaOg) return viaOg;
    }

    return null;
  } catch {
    return null;
  }
}
