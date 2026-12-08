// Expo config plugin: adds R8 keep rules for Room databases to android/app/proguard-rules.pro.
//
// expo-background-task uses WorkManager 2.9, which brings Room 2.5. Room 2.5's own rule
// (`-keep class * extends androidx.room.RoomDatabase`) keeps the generated database classes
// but not their constructors, and R8 in full mode then removes the constructor of
// WorkDatabase_Impl. Room creates that class by reflection at startup, so a minified release
// build crashes on launch with "Failed to create an instance of ...WorkDatabase". Newer Room
// versions ship the rule below; this adds it until the dependency catches up.
const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('expo/config-plugins');

const MARKER = '# [room-keep-rules]';

const RULES = `
${MARKER}
-keep class * extends androidx.room.RoomDatabase { <init>(); }
`;

module.exports = function withRoomKeepRules(config) {
  return withDangerousMod(config, [
    'android',
    async (cfg) => {
      const file = path.join(cfg.modRequest.platformProjectRoot, 'app', 'proguard-rules.pro');
      const src = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
      if (!src.includes(MARKER)) fs.writeFileSync(file, src.trimEnd() + '\n' + RULES);
      return cfg;
    },
  ]);
};
