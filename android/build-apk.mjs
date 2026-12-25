#!/usr/bin/env node
/**
 * VerifQuest APK builder
 * ──────────────────────
 * Packages the Vite production build inside a native Android WebView app and
 * produces a signed, installable APK at ../VerifQuest-<version>.apk.
 *
 * No Gradle required — only JDK 17+ and two Android SDK packages:
 *   <sdk>/platforms/android-34/android.jar
 *   <sdk>/build-tools/37.0.0/   (aapt2, zipalign, lib/d8.jar, lib/apksigner.jar)
 *   (build-tools 34.0.0 is accepted as a fallback, but its older D8 crashes on
 *    JDK 21-compiled classes, so 37.x is recommended.)
 *
 * Usage:
 *   node android/build-apk.mjs             build web app, then APK
 *   node android/build-apk.mjs --skip-web  reuse the existing dist/ folder
 *
 * SDK location: ANDROID_SDK_ROOT / ANDROID_HOME, or %LOCALAPPDATA%\Android\Sdk
 * Keystore:     android/keystore/verifquest-release.jks (created on first run;
 *               keep it — Android only installs updates signed with the same key).
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ANDROID_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.dirname(ANDROID_DIR);
const APP = path.join(ANDROID_DIR, 'app');
const BUILD = path.join(ANDROID_DIR, 'build');
const KS_DIR = path.join(ANDROID_DIR, 'keystore');
const WWW = path.join(APP, 'assets', 'www');
const STAGE = path.join(BUILD, 'apk-root');
const IS_WIN = process.platform === 'win32';
const VERSION = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
const SKIP_WEB = process.argv.includes('--skip-web');
const MIN_SDK = '29';
const TARGET_SDK = '34';

const log = (msg) => console.log(`[apk] ${msg}`);
const fail = (msg) => {
  console.error(`\n[apk] ERROR: ${msg}\n`);
  process.exit(1);
};

function run(label, cmd, args, opts = {}) {
  log(label);
  const res = spawnSync(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', ...opts });
  if (res.error) fail(`${label}: ${res.error.message}`);
  if (res.status !== 0) {
    console.error(res.stdout || '');
    console.error(res.stderr || '');
    fail(`${label} failed (exit code ${res.status}).`);
  }
  return res;
}

/* ───────────────────────── Locate the toolchain ───────────────────────── */

const sdkCandidates = [
  process.env.ANDROID_SDK_ROOT,
  process.env.ANDROID_HOME,
  process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Android', 'Sdk') : '',
  path.join(os.homedir(), 'Android', 'Sdk'),
].filter(Boolean);

const BT_PREFERENCE = ['37.0.0', '36.1.0', '36.0.0', '35.0.1', '35.0.0', '34.0.0'];
const hasBuildTools = (dir) => {
  const lib = path.join(dir, 'lib');
  return (
    fs.existsSync(path.join(dir, IS_WIN ? 'aapt2.exe' : 'aapt2')) &&
    fs.existsSync(path.join(dir, IS_WIN ? 'zipalign.exe' : 'zipalign')) &&
    fs.existsSync(path.join(lib, 'd8.jar')) &&
    fs.existsSync(path.join(lib, 'apksigner.jar'))
  );
};
const SDK = sdkCandidates.find(
  (dir) => fs.existsSync(path.join(dir, 'platforms', 'android-34', 'android.jar')) && BT_PREFERENCE.some((v) => hasBuildTools(path.join(dir, 'build-tools', v))),
);
if (!SDK) {
  fail(
    'Android SDK pieces not found.\n' +
      '  Expected: platforms/android-34/android.jar and build-tools/37.0.0/ (or 34.0.0+)\n' +
      '  Looked in: ' +
      sdkCandidates.join(', ') +
      '\n  Set ANDROID_SDK_ROOT to your SDK folder and try again.',
  );
}
const BT_VERSION = BT_PREFERENCE.find((v) => hasBuildTools(path.join(SDK, 'build-tools', v)));
const BT = path.join(SDK, 'build-tools', BT_VERSION);
const ANDROID_JAR = path.join(SDK, 'platforms', 'android-34', 'android.jar');
const tool = (name) => path.join(BT, IS_WIN ? `${name}.exe` : name);
const AAPT2 = tool('aapt2');
const ZIPALIGN = tool('zipalign');
const D8_JAR = path.join(BT, 'lib', 'd8.jar');
const APKSIGNER_JAR = path.join(BT, 'lib', 'apksigner.jar');

function jdkBin() {
  const candidates = [];
  if (process.env.JAVA_HOME) candidates.push(path.join(process.env.JAVA_HOME, 'bin'));
  const locator = IS_WIN ? ['where', ['java.exe']] : ['which', ['java']];
  const res = spawnSync(locator[0], locator[1], { encoding: 'utf8' });
  if (res.status === 0) {
    const first = (res.stdout || '').split(/\r?\n/).map((s) => s.trim()).find(Boolean);
    if (first) candidates.push(path.dirname(first));
  }
  const found = candidates.find((bin) => fs.existsSync(path.join(bin, IS_WIN ? 'javac.exe' : 'javac')));
  if (!found) fail('A JDK (17 or newer) was not found. Install one and/or set JAVA_HOME.');
  return found;
}
const JDK = jdkBin();
const java = (args, label) => run(label, path.join(JDK, IS_WIN ? 'java.exe' : 'java'), args);

log(`SDK: ${SDK}`);
log(`Build-tools: ${BT_VERSION}`);
log(`JDK: ${path.dirname(JDK)}`);

/* ───────────────────────────── 1. Web build ───────────────────────────── */

if (!SKIP_WEB) {
  log('Building web app (npm run build)…');
  const res = spawnSync(IS_WIN ? 'npm.cmd run build' : 'npm run build', {
    cwd: ROOT,
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
    shell: true, // npm.cmd is a batch file
  });
  if (res.status !== 0) {
    console.error(res.stdout || '');
    console.error(res.stderr || '');
    fail('Web build failed.');
  }
}
if (!fs.existsSync(path.join(ROOT, 'dist', 'index.html'))) {
  fail('dist/index.html is missing — run without --skip-web first.');
}

log('Staging web assets → android/app/assets/www');
fs.rmSync(WWW, { recursive: true, force: true });
fs.mkdirSync(WWW, { recursive: true });
fs.cpSync(path.join(ROOT, 'dist'), WWW, { recursive: true });

/* ─────────────────────────── 2. Clean build dir ───────────────────────── */

fs.rmSync(BUILD, { recursive: true, force: true });
fs.mkdirSync(BUILD, { recursive: true });
const RES_ZIP = path.join(BUILD, 'res.zip');
const BASE_APK = path.join(BUILD, 'base.apk');
const UNSIGNED_APK = path.join(BUILD, 'unsigned.apk');
const ALIGNED_APK = path.join(BUILD, 'aligned.apk');
const CLASSES = path.join(BUILD, 'classes');
const DEX = path.join(BUILD, 'dex');
const SRC = path.join(APP, 'java', 'com', 'verifquest', 'app', 'MainActivity.java');

/* ─────────────────────── 3. Compile + link resources ──────────────────── */

run('aapt2 compile (resources)', AAPT2, ['compile', '--dir', path.join(APP, 'res'), '-o', RES_ZIP]);

// NOTE: assets are NOT added with aapt2's -A flag: on Windows aapt2 stores their
// ZIP entry names with backslashes, which Android's AssetManager cannot read.
// They are added afterwards with `jar`, which always writes forward slashes.
run('aapt2 link (manifest + resources)', AAPT2, [
  'link',
  '-o', BASE_APK,
  '-I', ANDROID_JAR,
  '--manifest', path.join(APP, 'AndroidManifest.xml'),
  '--min-sdk-version', MIN_SDK,
  '--target-sdk-version', TARGET_SDK,
  RES_ZIP,
]);

/* ─────────────────────────── 4. Compile + dex ─────────────────────────── */

fs.mkdirSync(CLASSES, { recursive: true });
run('javac (MainActivity)', path.join(JDK, IS_WIN ? 'javac.exe' : 'javac'), [
  '--release', '11',
  '-encoding', 'UTF-8',
  '-classpath', ANDROID_JAR,
  '-d', CLASSES,
  SRC,
]);

const classDir = path.join(CLASSES, 'com', 'verifquest', 'app');
const classFiles = fs.readdirSync(classDir).filter((f) => f.endsWith('.class')).map((f) => path.join(classDir, f));
fs.mkdirSync(DEX, { recursive: true });
java(['-cp', D8_JAR, 'com.android.tools.r8.D8', '--release', '--lib', ANDROID_JAR, '--min-api', MIN_SDK, '--output', DEX, ...classFiles], 'd8 (dex bytecode)');

if (!fs.existsSync(path.join(DEX, 'classes.dex'))) fail('d8 did not produce classes.dex.');

log('Adding classes.dex and assets/www to APK');
fs.copyFileSync(BASE_APK, UNSIGNED_APK);
const stagedWww = path.join(STAGE, 'assets', 'www');
fs.mkdirSync(STAGE, { recursive: true });
fs.rmSync(path.join(STAGE, 'assets'), { recursive: true, force: true });
fs.mkdirSync(path.join(STAGE, 'assets'), { recursive: true });
fs.cpSync(WWW, stagedWww, { recursive: true });
run('jar update (assets + classes.dex)', path.join(JDK, IS_WIN ? 'jar.exe' : 'jar'), [
  '--update',
  '--file', UNSIGNED_APK,
  '-C', STAGE, 'assets',
  '-C', DEX, 'classes.dex',
]);

// Sanity check: every asset entry must use forward slashes (ZIP / Android convention).
{
  const listing = run('jar list (verify paths)', path.join(JDK, IS_WIN ? 'jar.exe' : 'jar'), ['--list', '--file', UNSIGNED_APK]).stdout;
  const bad = listing.split(/\r?\n/).filter((line) => line.startsWith('assets') && line.includes('\\'));
  if (bad.length) fail(`Asset entries contain backslashes: ${bad.slice(0, 3).join(', ')}`);
  for (const required of ['assets/www/index.html', 'classes.dex', 'AndroidManifest.xml', 'resources.arsc']) {
    if (!listing.includes(required)) fail(`APK is missing ${required}`);
  }
}

/* ────────────────────────── 5. Align + sign ───────────────────────────── */

run('zipalign', ZIPALIGN, ['-f', '-p', '4', UNSIGNED_APK, ALIGNED_APK]);

fs.mkdirSync(KS_DIR, { recursive: true });
const KS = path.join(KS_DIR, 'verifquest-release.jks');
const KS_PROPS = path.join(KS_DIR, 'keystore.properties');
let storePass = 'verifquest';
let keyAlias = 'verifquest';
if (fs.existsSync(KS_PROPS)) {
  for (const line of fs.readFileSync(KS_PROPS, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([a-zA-Z]+)\s*=\s*(.+?)\s*$/);
    if (!m) continue;
    if (m[1] === 'storePassword') storePass = m[2];
    if (m[1] === 'keyAlias') keyAlias = m[2];
  }
}
const keytool = path.join(JDK, IS_WIN ? 'keytool.exe' : 'keytool');
if (!fs.existsSync(KS)) {
  run('Creating release keystore (first run)', keytool, [
    '-genkeypair', '-v',
    '-keystore', KS,
    '-storetype', 'PKCS12',
    '-alias', keyAlias,
    '-keyalg', 'RSA',
    '-keysize', '2048',
    '-validity', '10000',
    '-storepass', storePass,
    '-keypass', storePass,
    '-dname', 'CN=VerifQuest, OU=Personal, O=VerifQuest, L=India, C=IN',
  ]);
  fs.writeFileSync(
    KS_PROPS,
    `# Signing key for VerifQuest APKs. Keep this folder safe: future updates must be signed with the same key.\nstoreFile=verifquest-release.jks\nstorePassword=${storePass}\nkeyAlias=${keyAlias}\n`,
    'utf8',
  );
}

const OUT_NAME = `VerifQuest-${VERSION}.apk`;
const OUT_APK = path.join(BUILD, OUT_NAME);
java(
  [
    '-jar', APKSIGNER_JAR, 'sign',
    '--ks', KS,
    '--ks-type', 'PKCS12',
    '--ks-key-alias', keyAlias,
    '--ks-pass', `pass:${storePass}`,
    '--key-pass', `pass:${storePass}`,
    '--out', OUT_APK,
    ALIGNED_APK,
  ],
  'apksigner sign',
);

const verify = java(['-jar', APKSIGNER_JAR, 'verify', '--verbose', '--print-certs', OUT_APK], 'apksigner verify');
const verified = /Verifies/.test(verify.stdout + verify.stderr);
if (!verified) fail('Signature verification failed.');

/* ─────────────────────────── 6. Publish + report ──────────────────────── */

const FINAL_APK = path.join(ROOT, OUT_NAME);
fs.copyFileSync(OUT_APK, FINAL_APK);

const badging = run('aapt2 dump badging', AAPT2, ['dump', 'badging', OUT_APK]).stdout;
const pick = (re) => (badging.match(re) || [])[1] ?? '?';
const mb = (n) => `${(n / 1024 / 1024).toFixed(2)} MB`;

console.log('\n────────────────────────────────────────────────────────────');
console.log(`  APK      : ${FINAL_APK}`);
console.log(`  Size     : ${mb(fs.statSync(FINAL_APK).size)}`);
console.log(`  Package  : ${pick(/package: name='([^']+)'/)}`);
console.log(`  Version  : ${pick(/versionName='([^']+)'/)} (code ${pick(/versionCode='([^']+)'/)} — bump in AndroidManifest.xml)`);
console.log(`  SDK      : min ${pick(/(?:minSdkVersion|sdkVersion):'([^']+)'/)} · target ${pick(/targetSdkVersion:'([^']+)'/)}`);
console.log(`  Label    : ${pick(/application-label:'([^']+)'/)}`);
console.log(`  Launch   : ${pick(/launchable-activity: name='([^']+)'/)}`);
const perms = badging.split(/\r?\n/).filter((l) => l.startsWith('uses-permission'));
console.log(`  Perms    : ${perms.length ? perms.join(', ') : 'none (fully offline)'}`);
console.log('────────────────────────────────────────────────────────────\n');
