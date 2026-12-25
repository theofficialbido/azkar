// Pure helpers for the GitHub Releases updater (no native imports, so they are unit-testable).

export interface ReleaseInfo {
  /** Version without a leading "v", e.g. "1.2.0". */
  version: string;
  name: string;
  notes: string;
  /** Release page on GitHub. */
  pageUrl: string;
  apkUrl: string;
  apkName: string;
  apkSize: number;
}

/** Strip a leading "v" and any suffix such as "-debug" or "+build". */
export function cleanVersion(v: string): string {
  return v.trim().replace(/^v/i, '').split(/[-+\s]/)[0];
}

/** Numeric compare per dot-separated part; missing parts count as 0. Returns -1, 0 or 1. */
export function compareVersions(a: string, b: string): number {
  const pa = cleanVersion(a).split('.').map((p) => parseInt(p, 10) || 0);
  const pb = cleanVersion(b).split('.').map((p) => parseInt(p, 10) || 0);
  const n = Math.max(pa.length, pb.length);
  for (let i = 0; i < n; i++) {
    const x = pa[i] ?? 0;
    const y = pb[i] ?? 0;
    if (x !== y) return x < y ? -1 : 1;
  }
  return 0;
}

export function isNewer(candidate: string, current: string): boolean {
  return compareVersions(candidate, current) > 0;
}

const isRepo = (repo: string) => /^[\w.-]+\/[\w.-]+$/.test(repo);

/** Only HTTPS downloads from this repo's own GitHub release assets are accepted. */
export function isTrustedAssetUrl(url: string, repo: string): boolean {
  if (!isRepo(repo)) return false;
  // Exactly <tag>/<file> after "download": a ".." segment would be resolved by the downloader and
  // could end up in another repository.
  const m = /^https:\/\/github\.com\/([^/?#\\]+)\/([^/?#\\]+)\/releases\/download\/([^/?#\\]+)\/([^/?#\\]+)$/.exec(url);
  if (!m || [m[3], m[4]].some((part) => /^(\.|%2e){1,2}$/i.test(part))) return false;
  return `${m[1]}/${m[2]}`.toLowerCase() === repo.toLowerCase();
}

/**
 * Parse the body of GET /repos/{repo}/releases/latest. Returns null for drafts, prereleases,
 * malformed JSON or releases without a trusted `.apk` asset.
 */
export function parseRelease(json: unknown, repo: string): ReleaseInfo | null {
  if (!json || typeof json !== 'object') return null;
  const r = json as Record<string, unknown>;
  if (r.draft === true || r.prerelease === true) return null;
  if (typeof r.tag_name !== 'string') return null;
  const version = cleanVersion(r.tag_name);
  if (!/^\d+(\.\d+)*$/.test(version)) return null;
  const assets = Array.isArray(r.assets) ? r.assets : [];
  for (const a of assets) {
    if (!a || typeof a !== 'object') continue;
    const asset = a as Record<string, unknown>;
    const name = asset.name;
    const url = asset.browser_download_url;
    const size = asset.size;
    if (typeof name !== 'string' || !name.toLowerCase().endsWith('.apk')) continue;
    if (typeof url !== 'string' || !isTrustedAssetUrl(url, repo)) continue;
    if (typeof size !== 'number' || !Number.isFinite(size) || size <= 0) continue;
    const pageUrl =
      typeof r.html_url === 'string' && r.html_url.startsWith('https://github.com/')
        ? r.html_url
        : `https://github.com/${repo}/releases/latest`;
    return {
      version,
      name: typeof r.name === 'string' && r.name ? r.name : `v${version}`,
      notes: typeof r.body === 'string' ? r.body : '',
      pageUrl,
      apkUrl: url,
      apkName: name,
      apkSize: size,
    };
  }
  return null;
}

export const CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;

export function isCheckDue(lastChecked: number | null, now: number): boolean {
  return lastChecked === null || now - lastChecked >= CHECK_INTERVAL_MS || now < lastChecked;
}
