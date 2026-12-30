// Writes what was built, from what, and with which tools, next to a mobile build.
// Usage: node infrastructure/scripts/mobile-build-info.mjs <ios|android> <folder>
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [platform, dir] = process.argv.slice(2);
if (!['ios', 'android'].includes(platform) || !dir) throw new Error('Usage: mobile-build-info.mjs <ios|android> <folder>');
const run = (c) => { try { return execSync(c, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; } };
const json = (p) => JSON.parse(readFileSync(p, 'utf8'));
const e = process.env;
const files = readdirSync(dir).filter((f) => /\.(zip|apk)$/.test(f)).map((f) => ({ file: f, sha256: createHash('sha256').update(readFileSync(join(dir, f))).digest('hex') }));
if (!files.length) throw new Error(`No build found in ${dir}`);
writeFileSync(join(dir, 'build-info.json'), JSON.stringify({
  platform, purpose: platform === 'ios' ? 'Simulator only. Unsigned, cannot be installed on an iPhone or sent to the App Store.' : 'Emulator tests only. Signed with a public debug key and allowed to use plain HTTP. Do not distribute.',
  commit: e.GITHUB_SHA ?? run('git rev-parse HEAD'), run: e.GITHUB_RUN_ID ? `${e.GITHUB_SERVER_URL}/${e.GITHUB_REPOSITORY}/actions/runs/${e.GITHUB_RUN_ID}` : null,
  version: /version: '([^']+)'/.exec(readFileSync('apps/mobile/app.config.ts', 'utf8'))?.[1], buildNumber: e.BUILD_NUMBER ?? '1',
  expo: json('node_modules/expo/package.json').version, reactNative: json('node_modules/react-native/package.json').version, node: process.version,
  ...(platform === 'ios' ? { xcode: run('xcodebuild -version')?.replace('\n', ', '), device: e.SIMULATOR ?? null } : { device: e.EMULATOR ?? null }),
  builtAt: new Date().toISOString(), files,
}, null, 2) + '\n');
console.log(readFileSync(join(dir, 'build-info.json'), 'utf8'));
