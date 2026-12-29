import { test } from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { acquireAndroid, doctor, parsePackagePaths, planCatalog, selectAndroidRoute, validateCatalog } from './bench.mjs';

const route = { kind: 'android', access: 'free', verified: true, packageId: 'org.example.game', url: 'https://play.google.com/store/apps/details?id=org.example.game' };
const game = { id: 'example', title: 'Example', priority: 0, axes: ['idle'], origin: ['benchmark.md'], routes: [route], status: 'unresearched' };
const catalog = { schemaVersion: 1, games: [game] };
const serial = 'test-device';
const devicePaths = [
  '/data/app/~~Example=/org.example.game-Example=/base.apk',
  '/data/app/~~Example=/org.example.game-Example=/split_config.arm64_v8a.apk',
  '/data/app/~~Example=/org.example.game-Example=/split_config.en.apk'
];
const pmOutput = devicePaths.map(p => 'package:' + p).join('\r\n') + '\r\n';
function mockRunner({ failFile, unauthorized = false, changingPaths = false } = {}) {
  const calls = [];
  let pathCalls = 0;
  const runner = (command, args) => {
    calls.push([command, ...args]);
    if (args.join(' ') === 'devices -l') return `List of devices attached\n${serial} ${unauthorized ? 'unauthorized' : 'device'} product:model\n`;
    if (args.join(' ') === 'version') return 'Android Debug Bridge version 1.0.41';
    const [flag, selected, ...rest] = args;
    assert.equal(flag, '-s');
    assert.equal(selected, serial);
    if (rest.join(' ') === 'shell pm path org.example.game') {
      pathCalls++;
      return changingPaths && pathCalls > 1 ? 'package:' + devicePaths[0] : pmOutput;
    }
    if (rest.join(' ') === 'shell dumpsys package org.example.game') return '  versionCode=7 foo\n  versionName=1.2.3\n';
    if (rest.join(' ') === 'shell getprop ro.product.cpu.abilist') return 'arm64-v8a\n';
    if (rest.join(' ') === 'shell getprop ro.build.version.sdk') return '35\n';
    if (rest.join(' ') === 'shell getprop persist.sys.locale') return 'ko-KR\n';
    if (rest[0] === 'pull') {
      const file = path.posix.basename(rest[1]);
      if (file === failFile) throw Error('mock pull denied');
      writeFileSync(rest[2], `fixture:${file}`);
      return '';
    }
    assert.fail(`unexpected command: ${args.join(' ')}`);
  };
  return { calls, runner };
}
async function fixtureDir(t) {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'arcane-bench-test-'));
  t.after(() => fs.rm(temp, { force: true, recursive: true }));
  const repoRoot = path.join(temp, 'repo');
  const cacheDir = path.join(temp, 'external');
  await fs.mkdir(repoRoot);
  return { temp, repoRoot, cacheDir };
}
test('catalog validation and dry plan are deterministic and include unverified fallback', () => {
  assert.deepEqual(validateCatalog(catalog), []);
  const invalid = { schemaVersion: 1, games: [game, { ...game, priority: 'high', routes: [{ ...route, packageId: 'bad id' }] }] };
  assert.equal(validateCatalog(invalid).length, 3);
  const unresolved = { ...game, id: 'later', priority: 3, routes: [{ kind: 'identify', access: 'unknown', verified: false }], status: 'identity-pending' };
  const p = planCatalog({ ...catalog, games: [unresolved, game] });
  assert.equal(p.mode, 'dry-run');
  assert.deepEqual(p.games.map(g => g.id), ['example', 'later']);
  assert.equal(p.games[0].routes[0].readyToAcquire, 'requires-explicit-authorization-and-installed-app');
  assert.deepEqual(p.games[1].routes[0].next, ['verify-route', 'resolve-identity']);
  assert.equal(planCatalog({ ...catalog, games: [unresolved, game] }, 'later').games.length, 1);
  assert.throws(() => planCatalog(catalog, 'missing'), /Unknown benchmark/);
});
test('route selection accepts only verified known package IDs', () => {
  assert.equal(selectAndroidRoute(game), route);
  assert.throws(() => selectAndroidRoute({ ...game, routes: [{ ...route, verified: false }] }), /No verified/);
  assert.throws(() => selectAndroidRoute(game, 'org.unknown.app'), /not an eligible/);
  assert.throws(() => selectAndroidRoute({ ...game, routes: [route, { ...route, packageId: 'org.other.game' }] }), /Ambiguous/);
});
test('split paths parse safely; reject partial, duplicate or arbitrary paths', () => {
  assert.deepEqual(parsePackagePaths(pmOutput).map(x => x.file), devicePaths.map(p => path.posix.basename(p)));
  assert.throws(() => parsePackagePaths('package:/data/app/game/split.apk'), /Base APK/);
  assert.throws(() => parsePackagePaths(pmOutput + 'package:/data/app/other/base.apk\n'), /duplicate/);
  assert.throws(() => parsePackagePaths('package:/data/local/private/base.apk'), /Unexpected device/);
  assert.throws(() => parsePackagePaths('package:/data/app/../base.apk'), /Unexpected device/);
  assert.throws(() => parsePackagePaths(pmOutput + 'error!\n'), /Unexpected pm path/);
});
test('doctor only probes tool versions, never installs or accesses a device', () => {
  const seen = [];
  const result = doctor((executable, args) => {
    seen.push([executable, args]);
    if (executable === 'rea') throw Error('not installed');
    return 'version 1';
  }, 'fake-adb');
  assert.equal(result.rea.available, false);
  assert.equal(result.adb.available, true);
  assert.ok(seen.every(([, args]) => args.length === 1 && args[0].endsWith('version')));
});
test('authorized ADB pull collects every installed split, hashes, and reuses a valid checkpoint', async t => {
  const dirs = await fixtureDir(t);
  const mock = mockRunner();
  const params = { ...dirs, game, serial, authorized: true, runner: mock.runner };
  const result = await acquireAndroid(params);
  assert.equal(result.status, 'acquired');
  assert.equal(result.manifest.coverage, 'installed-apk-paths-only');
  assert.equal(result.manifest.version, '1.2.3');
  assert.equal(result.manifest.versionCode, '7');
  assert.equal(result.manifest.abi, 'arm64-v8a');
  assert.equal(result.manifest.deviceLocale, 'ko-KR');
  assert.equal(result.manifest.artifacts.length, 3);
  assert.equal(mock.calls.filter(call => call.includes('pull')).length, 3);
  for (const artifact of result.manifest.artifacts) {
    const expected = Buffer.from('fixture:' + artifact.file);
    assert.equal(artifact.bytes, expected.length);
    assert.equal(artifact.sha256, createHash('sha256').update(expected).digest('hex'));
    assert.deepEqual(await fs.readFile(path.join(result.cachePath, artifact.file)), expected);
  }
  assert.equal(JSON.parse(await fs.readFile(path.join(result.cachePath, 'manifest.json'), 'utf8')).setSha256, result.manifest.setSha256);
  const cached = await acquireAndroid(params);
  assert.equal(cached.cachePath, result.cachePath);
  assert.equal(cached.status, 'already-cached');
  assert.deepEqual(await fs.readdir(dirs.cacheDir + '/example'), [result.manifest.setSha256]);
});
test('authorization and explicit serial are enforced before device access', async t => {
  const dirs = await fixtureDir(t), mock = mockRunner();
  const common = { ...dirs, game, runner: mock.runner };
  await assert.rejects(acquireAndroid(common), /requires --authorized/);
  await assert.rejects(acquireAndroid({ ...common, authorized: true }), /--serial required/);
  assert.equal(mock.calls.length, 0);
});
test('unauthorized device does not pull and failed split leaves no successful checkpoint', async t => {
  const dirs = await fixtureDir(t);
  const blocked = mockRunner({ unauthorized: true });
  await assert.rejects(acquireAndroid({ ...dirs, game, serial, authorized: true, runner: blocked.runner }), /not connected and authorized/);
  assert.equal(blocked.calls.filter(call => call.includes('pull')).length, 0);
  const mock = mockRunner({ failFile: 'split_config.en.apk' });
  await assert.rejects(acquireAndroid({ ...dirs, game, serial, authorized: true, runner: mock.runner }), /mock pull denied/);
  assert.deepEqual(await fs.readdir(path.join(dirs.cacheDir, 'example')), []);
});
test('package path race and repository-local cache are rejected', async t => {
  const dirs = await fixtureDir(t);
  const mock = mockRunner({ changingPaths: true });
  await assert.rejects(acquireAndroid({ ...dirs, game, serial, authorized: true, runner: mock.runner }), /changed during acquisition/);
  assert.deepEqual(await fs.readdir(path.join(dirs.cacheDir, 'example')), []);
  await assert.rejects(acquireAndroid({ ...dirs, cacheDir: path.join(dirs.repoRoot, 'cache'), game, serial, authorized: true, runner: mock.runner }), /separate from the repository/);
  await fs.symlink(dirs.repoRoot, path.join(dirs.temp, 'repo-alias'));
  await assert.rejects(acquireAndroid({ ...dirs, cacheDir: path.join(dirs.temp, 'repo-alias', 'cache'), game, serial, authorized: true, runner: mock.runner }), /separate from the repository/);
});
test('CLI dry-run works with catalog fixture, no adb dependencies', async t => {
  const dirs = await fixtureDir(t);
  const filename = path.join(dirs.repoRoot, 'catalog.json');
  await fs.writeFile(filename, JSON.stringify(catalog));
  const cli = fileURLToPath(new URL('./bench.mjs', import.meta.url));
  const result = spawnSync(process.execPath, [cli, 'plan', 'example', '--catalog', filename], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).mode, 'dry-run');
  const failed = spawnSync(process.execPath, [cli, 'acquire', 'example', '--catalog', filename], { encoding: 'utf8' });
  assert.equal(failed.status, 1);
  assert.match(failed.stderr, /--authorized/);
});

test('unreleased and unverified routes do not plan a download or play run', () => {
  const pending = { ...game, routes: [{ kind: 'steam', access: 'unreleased', verified: true }, { kind: 'web', access: 'unknown', verified: false }] };
  const [one, two] = planCatalog({ ...catalog, games: [pending] }).games[0].routes;
  assert.deepEqual(one.next, ['collect-public-evidence', 'monitor-release']);
  assert.deepEqual(two.next, ['verify-route']);
  assert.equal(one.readyToAcquire, false);
});
