import type { ParsedTarget } from "./types.js";

const GITHUB_SLUG_RE = /^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?\/?$/;
const GITHUB_URL_RE = /^https?:\/\/(?:www\.)?github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?(?:\/.*)?$/i;

function titleCaseBrand(slug: string): string {
  const cleaned = slug.replace(/[-_]+/g, " ").trim();
  if (!cleaned) return "Brand";
  return cleaned
    .split(/\s+/)
    .map((part) => (part.length <= 3 ? part.toUpperCase() : part[0]!.toUpperCase() + part.slice(1)))
    .join(" ");
}

/**
 * Automatically classifies input as either a GitHub repository (`owner/repo` or `github.com/owner/repo`)
 * or an enterprise domain (`acme.com` or `https://acme.com`).
 */
export function parseTarget(rawInput: string): ParsedTarget {
  const raw = rawInput.trim();
  if (!raw) {
    throw new Error("Target domain or GitHub repository cannot be empty.");
  }

  const ghUrl = raw.match(GITHUB_URL_RE);
  if (ghUrl) {
    const owner = ghUrl[1]!;
    const repo = ghUrl[2]!;
    const repoSlug = `${owner}/${repo}`;
    return {
      raw,
      kind: "opensource_repo",
      domain: `github.com/${repoSlug}`,
      url: `https://github.com/${repoSlug}`,
      brandName: titleCaseBrand(repo),
      repoSlug,
    };
  }

  if (!raw.includes("://") && !raw.includes(" ") && GITHUB_SLUG_RE.test(raw)) {
    const firstPart = raw.split("/")[0] ?? "";
    // Distinguish `owner/repo` from `acme.com/pricing` by checking if left side looks like a TLD domain
    const looksLikeDomain = /\.(com|io|ai|app|dev|org|net|co|so|cc|gg|xyz|cloud|tech|cn|uk|de|fr|jp|br)$/i.test(firstPart);
    if (!looksLikeDomain) {
      const m = raw.match(GITHUB_SLUG_RE)!;
      const repoSlug = `${m[1]!}/${m[2]!}`;
      return {
        raw,
        kind: "opensource_repo",
        domain: `github.com/${repoSlug}`,
        url: `https://github.com/${repoSlug}`,
        brandName: titleCaseBrand(m[2]!),
        repoSlug,
      };
    }
  }

  const withProto = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  let hostname: string;
  try {
    hostname = new URL(withProto).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    throw new Error(`Invalid target URL or domain: ${raw}`);
  }
  if (!hostname || !hostname.includes(".")) {
    throw new Error(`Invalid domain: ${raw}`);
  }

  const label = hostname.split(".")[0] ?? hostname;
  return {
    raw,
    kind: "website",
    domain: hostname,
    url: `https://${hostname}`,
    brandName: titleCaseBrand(label),
  };
}
