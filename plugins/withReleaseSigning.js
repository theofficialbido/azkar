// Expo config plugin: signs the Android release build with a key supplied through the
// RELEASE_STORE_FILE / RELEASE_STORE_PASSWORD / RELEASE_KEY_ALIAS / RELEASE_KEY_PASSWORD
// environment variables (or Gradle properties of the same name). If any is missing, the
// release build keeps the default debug signing so anyone can still build from source.
const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = '// [release-signing]';

const RELEASE_CONFIG = `
        ${MARKER}
        release {
            def rel = { String n -> System.getenv(n) ?: project.findProperty(n) }
            def relStore = rel('RELEASE_STORE_FILE')
            def relStorePass = rel('RELEASE_STORE_PASSWORD')
            def relAlias = rel('RELEASE_KEY_ALIAS')
            def relKeyPass = rel('RELEASE_KEY_PASSWORD')
            if (relStore && relStorePass && relAlias && relKeyPass) {
                storeFile file(relStore)
                storePassword relStorePass
                keyAlias relAlias
                keyPassword relKeyPass
            }
        }`;

// storeFile is only set above when all four values are present.
const SIGNING_SELECTION =
  'signingConfig signingConfigs.release.storeFile != null ? signingConfigs.release : signingConfigs.debug';

function patch(src) {
  if (src.includes(MARKER)) return src; // idempotent

  const sc = /signingConfigs\s*\{/;
  if (!sc.test(src)) throw new Error('withReleaseSigning: signingConfigs block not found in app/build.gradle');
  src = src.replace(sc, (m) => m + RELEASE_CONFIG);

  const bt = /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig\s+signingConfigs\.debug/;
  if (!bt.test(src)) throw new Error('withReleaseSigning: release signingConfig line not found in app/build.gradle');
  return src.replace(bt, (_, head) => head + SIGNING_SELECTION);
}

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    cfg.modResults.contents = patch(cfg.modResults.contents);
    return cfg;
  });
};
module.exports.patch = patch;
