// CLI wrapper around scripts/gradle-stamp.mjs for CI:
//   node scripts/stamp-android.mjs mobile/patient
// Stamps versionCode/versionName from the app's package.json and adds the
// release signingConfig that `npx cap add android` does not generate.
// Shared with build-apk.mjs so a CI rebuild stamps exactly like a local one.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stampGradle, computeVersionCode } from './gradle-stamp.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = process.argv[2];
if (!arg) {
  console.error('usage: node scripts/stamp-android.mjs <app-dir, e.g. mobile/patient>');
  process.exit(2);
}

const appDir = resolve(root, arg);
const pkg = JSON.parse(readFileSync(join(appDir, 'package.json'), 'utf8'));
const gradleFile = join(appDir, 'android', 'app', 'build.gradle');
const stamped = stampGradle(readFileSync(gradleFile, 'utf8'), pkg.version);
writeFileSync(gradleFile, stamped);
console.log(
  `stamped ${gradleFile} to ${pkg.version} (versionCode ${computeVersionCode(pkg.version)})`
);
