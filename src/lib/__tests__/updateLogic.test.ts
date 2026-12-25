import { cleanVersion, compareVersions, isCheckDue, isNewer, parseRelease } from '../updateLogic';

const REPO = 'theofficialbido/azkar';
const asset = (over = {}) => ({
  name: 'azkar-1.2.0.apk',
  size: 1234,
  browser_download_url: `https://github.com/${REPO}/releases/download/v1.2.0/azkar-1.2.0.apk`,
  ...over,
});
const release = (over = {}) => ({
  tag_name: 'v1.2.0',
  name: 'Azkar 1.2.0',
  body: 'Notes',
  html_url: `https://github.com/${REPO}/releases/tag/v1.2.0`,
  draft: false,
  prerelease: false,
  assets: [asset()],
  ...over,
});

describe('versions', () => {
  it('compares numerically per part', () => {
    expect(compareVersions('1.22', '1.23')).toBe(-1);
    expect(compareVersions('1.9', '1.10')).toBe(-1);
    expect(compareVersions('1.0.0', '1.0')).toBe(0);
    expect(compareVersions('2.0', '1.99.9')).toBe(1);
  });
  it('strips v prefix and suffixes', () => {
    expect(cleanVersion('v1.1.0-debug')).toBe('1.1.0');
    expect(isNewer('v1.2.0', '1.1.0-debug')).toBe(true);
    expect(isNewer('1.1.0', '1.1.0')).toBe(false);
  });
});

describe('parseRelease', () => {
  it('parses a normal release', () => {
    const r = parseRelease(release(), REPO)!;
    expect(r.version).toBe('1.2.0');
    expect(r.notes).toBe('Notes');
    expect(r.apkSize).toBe(1234);
    expect(r.apkName).toBe('azkar-1.2.0.apk');
  });
  it('skips drafts, prereleases and junk', () => {
    expect(parseRelease(release({ draft: true }), REPO)).toBeNull();
    expect(parseRelease(release({ prerelease: true }), REPO)).toBeNull();
    expect(parseRelease(null, REPO)).toBeNull();
    expect(parseRelease('x', REPO)).toBeNull();
    expect(parseRelease(release({ tag_name: 'nightly' }), REPO)).toBeNull();
  });
  it('picks the first .apk asset and ignores others', () => {
    const r = parseRelease(
      release({ assets: [asset({ name: 'notes.txt' }), asset({ name: 'b.apk' })] }),
      REPO,
    )!;
    expect(r.apkName).toBe('b.apk');
  });
  it('rejects untrusted hosts, other repos, http and missing apk', () => {
    expect(parseRelease(release({ assets: [asset({ browser_download_url: 'https://evil.com/a.apk' })] }), REPO)).toBeNull();
    expect(
      parseRelease(
        release({ assets: [asset({ browser_download_url: 'https://github.com/other/azkar/releases/download/v1/a.apk' })] }),
        REPO,
      ),
    ).toBeNull();
    expect(
      parseRelease(
        release({ assets: [asset({ browser_download_url: `http://github.com/${REPO}/releases/download/v1/a.apk` })] }),
        REPO,
      ),
    ).toBeNull();
    expect(parseRelease(release({ assets: [] }), REPO)).toBeNull();
    for (const path of ['../../../../other/app/releases/download/v1/a.apk', 'v1/%2E%2e/a.apk', 'v1/..\\a.apk']) {
      const url = `https://github.com/${REPO}/releases/download/${path}`;
      expect(parseRelease(release({ assets: [asset({ browser_download_url: url })] }), REPO)).toBeNull();
    }
    expect(parseRelease(release({ assets: [asset({ size: 0 })] }), REPO)).toBeNull();
  });
});

describe('isCheckDue', () => {
  it('is due when never checked or after 24h', () => {
    expect(isCheckDue(null, 1000)).toBe(true);
    expect(isCheckDue(0, 24 * 3600 * 1000)).toBe(true);
    expect(isCheckDue(1000, 2000)).toBe(false);
    expect(isCheckDue(5000, 1000)).toBe(true); // clock went backwards
  });
});
