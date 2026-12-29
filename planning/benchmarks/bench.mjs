#!/usr/bin/env node
// Benchmark acquisition helpers; no game code, renderer work, installation or uploads.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const DEFAULT_CATALOG = path.join(HERE, 'catalog.json');
const ROUTES = new Set(['source', 'web', 'android', 'steam', 'ios', 'console', 'docs', 'identify']);
const ACCESS = new Set(['free', 'paid', 'demo', 'prototype', 'public', 'unknown', 'unreleased']);
const STATUS = new Set(['unresearched', 'partial', 'identity-pending', 'blocked', 'evidence-ready']);
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PACKAGE = /^[A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z][A-Za-z0-9_]*)+$/;
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const nonempty = value => typeof value === 'string' && value.trim().length > 0;
const stringArray = value => Array.isArray(value) && value.every(nonempty);

export function validateCatalog(data) {
  const errors = [];
  if (!isObject(data) || data.schemaVersion !== 1 || !Array.isArray(data.games)) {
    return ['Expected {schemaVersion:1,games:[...]}'];
  }
  if (!data.games.length) errors.push('Catalog must contain at least one game');
  const ids = new Set();
  for (const [i, game] of data.games.entries()) {
    const label = `games[${i}]`;
    if (!isObject(game)) { errors.push(`${label}: expected object`); continue; }
    if (typeof game.id !== 'string' || !ID.test(game.id)) errors.push(`${label}.id: invalid slug`);
    else if (ids.has(game.id)) errors.push(`${label}.id: duplicate ${game.id}`);
    else ids.add(game.id);
    if (!nonempty(game.title)) errors.push(`${label}.title: required`);
    if (!Number.isInteger(game.priority) || game.priority < 0 || game.priority > 3) errors.push(`${label}.priority: integer 0..3 required`);
    for (const key of ['axes', 'origin']) if (!stringArray(game[key]) || !game[key].length) errors.push(`${label}.${key}: nonempty string array required`);
    if (!STATUS.has(game.status)) errors.push(`${label}.status: unknown status`);
    if (!Array.isArray(game.routes) || !game.routes.length) { errors.push(`${label}.routes: nonempty array required`); continue; }
    for (const [j, route] of game.routes.entries()) {
      const r = `${label}.routes[${j}]`;
      if (!isObject(route)) { errors.push(`${r}: expected object`); continue; }
      if (!ROUTES.has(route.kind)) errors.push(`${r}.kind: unknown route`);
      if (!ACCESS.has(route.access)) errors.push(`${r}.access: unknown access`);
      if (typeof route.verified !== 'boolean') errors.push(`${r}.verified: boolean required`);
      if (route.packageId !== undefined && (route.kind !== 'android' || typeof route.packageId !== 'string' || !PACKAGE.test(route.packageId))) errors.push(`${r}.packageId: valid Android package ID required`);
      if (route.url !== undefined) {
        try {
          const url = new URL(route.url);
          if (typeof route.url !== 'string' || !['https:', 'http:'].includes(url.protocol) || url.username || url.password) throw Error();
        } catch { errors.push(`${r}.url: public http(s) URL required`); }
      }
      if (route.notes !== undefined && typeof route.notes !== 'string') errors.push(`${r}.notes: string required`);
    }
  }
  return errors;
}

const ROUTE_ACTION = {
  source: ['verify-license-and-release', 'inspect-permitted-source', 'normalize-evidence'],
  web: ['verify-official-site', 'observe-normal-play', 'normalize-evidence'],
  android: ['official-install-manual', 'observe-normal-play', 'check-permission', 'local-acquire-if-permitted', 'fingerprint', 'inspect-if-permitted', 'normalize-evidence'],
  steam: ['official-access-manual', 'observe-normal-play', 'inspect-if-permitted', 'normalize-evidence'],
  ios: ['official-access-manual', 'observe-normal-play', 'normalize-evidence'],
  console: ['official-access-manual', 'observe-normal-play', 'normalize-evidence'],
  docs: ['collect-public-evidence', 'normalize-evidence'],
  identify: ['resolve-identity']
};

export function planCatalog(catalog, id) {
  const selected = catalog.games.filter(game => !id || game.id === id);
  if (!selected.length) throw Error(`Unknown benchmark: ${id}`);
  return {
    mode: 'dry-run',
    games: [...selected].sort((a, b) => a.priority - b.priority || a.id.localeCompare(b.id)).map(game => ({
      id: game.id, title: game.title, priority: game.priority, status: game.status,
      routes: game.routes.map(route => ({
        ...route,
        next: route.access === 'unreleased' ? ['collect-public-evidence', 'monitor-release'] : !route.verified ? (route.kind === 'identify' ? ['verify-route', 'resolve-identity'] : ['verify-route']) : ROUTE_ACTION[route.kind],
        readyToAcquire: route.kind === 'android' && route.verified && Boolean(route.packageId) && route.access !== 'unreleased' ? 'requires-explicit-authorization-and-installed-app' : false
      }))
    }))
  };
}

function run(command, args, timeout = 15_000) {
  const result = spawnSync(command, args, { encoding: 'utf8', timeout, maxBuffer: 4 * 1024 * 1024, windowsHide: true });
  if (result.error) throw Error(`${path.basename(command)} ${args[0] || ''}: ${result.error.code || result.error.message}`);
  if (result.status !== 0) throw Error(`${path.basename(command)} ${args[0] || ''}: exit ${result.status ?? result.signal ?? 'unknown'}`);
  return result.stdout || result.stderr || '';
}

export function doctor(runner = run, adb = process.env.REA_ADB_PATH || 'adb') {
  const probe = (command, args) => {
    try {
      const output = runner(command, args, 10_000);
      return { available: true, version: output.trim().split(/\r?\n/).slice(0, 2).join(' ') || 'not reported' };
    } catch (error) { return { available: false, reason: error.message }; }
  };
  return {
    mode: 'local-probe-only; no install or device access',
    node: process.version,
    adb: probe(adb, ['version']),
    java: probe('java', ['-version']),
    javac: probe('javac', ['-version']),
    apksigner: probe('apksigner', ['version']),
    rea: probe('rea', ['--version']),
    reaJadxProviderConfigured: Boolean(process.env.REA_JADX_MCP_JAR),
    note: 'A locally configured REA MCP may exist without a rea executable. Verify provider readiness to use it; REA is not a requirement for validate, plan or ADB acquisition.'
  };
}

export function selectAndroidRoute(game, packageId) {
  const eligible = (game.routes || []).filter(r => r.kind === 'android' && r.verified && typeof r.packageId === 'string' && PACKAGE.test(r.packageId) && r.access !== 'unreleased');
  const packages = [...new Set(eligible.map(r => r.packageId))];
  if (!packages.length) throw Error('No verified Android package ID in catalog');
  if (packageId && !packages.includes(packageId)) throw Error('Requested package is not an eligible catalog route');
  if (!packageId && packages.length !== 1) throw Error('Ambiguous Android package IDs: specify --package');
  return eligible.find(r => r.packageId === (packageId || packages[0]));
}

export function parsePackagePaths(output) {
  const lines = output.split(/\r?\n/).filter(line => line.trim());
  if (!lines.length) throw Error('No installed APK paths reported');
  const paths = [], names = new Set();
  for (const line of lines) {
    if (!line.startsWith('package:')) throw Error('Unexpected pm path output; refusing partial paths');
    const devicePath = line.slice('package:'.length);
    // Restrict this operation to APKs installed in conventional app partitions.
    if (!/^\/(?:data\/app\/|mnt\/expand\/[A-Za-z0-9-]+\/app\/)[A-Za-z0-9_~=.\-/]+\.apk$/.test(devicePath) || devicePath.split('/').some(p => p === '.' || p === '..')) {
      throw Error('Unexpected device APK path; refusing transfer');
    }
    const file = path.posix.basename(devicePath);
    if (!/^[A-Za-z0-9_.-]+\.apk$/.test(file) || names.has(file)) throw Error('Invalid or duplicate APK filename');
    names.add(file);
    paths.push({ devicePath, file });
  }
  if (!names.has('base.apk')) throw Error('Base APK not identified; refusing to label a split set complete');
  return paths.sort((a, b) => a.file < b.file ? -1 : a.file > b.file ? 1 : 0);
}

async function canonicalPotential(target) {
  try { return await fs.realpath(target); }
  catch (error) {
    if (error.code !== 'ENOENT') throw error;
    const parent = path.dirname(target);
    if (parent === target) throw error;
    return path.join(await canonicalPotential(parent), path.basename(target));
  }
}
function within(parent, candidate) {
  const relative = path.relative(parent, candidate);
  return relative === '' || (!relative.startsWith('..' + path.sep) && relative !== '..' && !path.isAbsolute(relative));
}
async function externalCache(candidate, repoRoot) {
  const canonicalRepo = await canonicalPotential(path.resolve(repoRoot));
  const canonical = await canonicalPotential(path.resolve(candidate));
  if (within(canonicalRepo, canonical) || within(canonical, canonicalRepo)) throw Error('BENCH_CACHE_DIR must be separate from the repository (not ancestor or descendant)');
  await fs.mkdir(canonical, { recursive: true, mode: 0o700 });
  return canonical;
}
async function digestFile(filename) {
  const stat = await fs.lstat(filename);
  if (!stat.isFile() || stat.size === 0) throw Error('APK pull did not produce a nonempty regular file');
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(filename)) hash.update(chunk);
  return { bytes: stat.size, sha256: hash.digest('hex') };
}
async function assertRegularDirectory(value) {
  const stat = await fs.lstat(value);
  if (!stat.isDirectory() || stat.isSymbolicLink()) throw Error('Unsafe cache directory');
}
const isoNow = () => new Date().toISOString();

export async function acquireAndroid({
  game, serial, authorized = false, packageId,
  cacheDir = process.env.BENCH_CACHE_DIR || path.join(process.env.XDG_CACHE_HOME || path.join(os.homedir(), '.cache'), 'arcane-vivarium-benchmarks'),
  repoRoot = ROOT, runner = run, adb = process.env.REA_ADB_PATH || 'adb'
}) {
  if (!authorized) throw Error('Acquisition requires --authorized (user-installed app, permission and applicable terms checked)');
  if (typeof serial !== 'string' || !/^[A-Za-z0-9_:.\[\]-]+$/.test(serial) || serial.startsWith('-')) throw Error('Explicit valid --serial required');
  if (!game || typeof game.id !== 'string' || !ID.test(game.id)) throw Error('Known catalog game required');
  const route = selectAndroidRoute(game, packageId);
  const cache = await externalCache(cacheDir, repoRoot);
  const devices = runner(adb, ['devices', '-l']);
  if (!devices.split(/\r?\n/).some(line => {
    const [device, state] = line.trim().split(/\s+/);
    return device === serial && state === 'device';
  })) throw Error('Selected ADB serial is not connected and authorized');
  const device = (args, timeout) => runner(adb, ['-s', serial, ...args], timeout);
  const paths = parsePackagePaths(device(['shell', 'pm', 'path', route.packageId]));
  let version = null, versionCode = null, abi = null, sdk = null, deviceLocale = null, adbVersion = null;
  try {
    const packageInfo = device(['shell', 'dumpsys', 'package', route.packageId]);
    version = packageInfo.match(/^\s*versionName=([^\r\n]+)/m)?.[1].trim() || null;
    versionCode = packageInfo.match(/^\s*versionCode=(\d+)/m)?.[1] || null;
  } catch { /* Package metadata is optional; do not pull private app data. */ }
  try { abi = device(['shell', 'getprop', 'ro.product.cpu.abilist']).trim() || null; } catch {}
  try { sdk = device(['shell', 'getprop', 'ro.build.version.sdk']).trim() || null; } catch {}
  try { deviceLocale = device(['shell', 'getprop', 'persist.sys.locale']).trim() || null; } catch {}
  try { adbVersion = runner(adb, ['version']).trim().split(/\r?\n/).slice(0, 2).join(' ') || null; } catch {}
  const gameCache = path.join(cache, game.id);
  await fs.mkdir(gameCache, { recursive: true, mode: 0o700 });
  await assertRegularDirectory(gameCache);
  const temp = await fs.mkdtemp(path.join(gameCache, '.acquiring-'));
  let promoted = false;
  try {
    const artifacts = [];
    for (const { file, devicePath } of paths) {
      const dest = path.join(temp, file);
      device(['pull', devicePath, dest], 10 * 60_000);
      artifacts.push({ file, ...await digestFile(dest) });
    }
    // Detect a changing install (e.g. mid-transfer automatic update).
    const again = parsePackagePaths(device(['shell', 'pm', 'path', route.packageId]));
    if (JSON.stringify(again) !== JSON.stringify(paths)) throw Error('Package paths changed during acquisition; retry when installation is stable');
    const setSha256 = createHash('sha256').update(JSON.stringify(artifacts)).digest('hex');
    const dest = path.join(gameCache, setSha256);
    const manifest = {
      schemaVersion: 1, gameId: game.id, packageId: route.packageId, source: route.url || null,
      acquiredAt: isoNow(), version, versionCode, abi, sdk, deviceLocale, adbVersion, setSha256,
      coverage: 'installed-apk-paths-only', artifacts,
      limitations: ['Not proof of publisher signature or a complete App Bundle.', 'Fast-follow/on-demand asset packs and server-side logic not collected.', 'Static analysis of a base APK alone is not analysis of all installed splits.']
    };
    await fs.writeFile(path.join(temp, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', { mode: 0o600, flag: 'wx' });
    try {
      await fs.rename(temp, dest);
      promoted = true;
      return { status: 'acquired', cachePath: dest, manifest };
    } catch (error) {
      if (!['EEXIST', 'ENOTEMPTY'].includes(error.code)) throw error;
      await assertRegularDirectory(dest);
      const previous = JSON.parse(await fs.readFile(path.join(dest, 'manifest.json'), 'utf8'));
      if (previous.packageId !== route.packageId || previous.setSha256 !== setSha256) throw Error('Conflicting existing cached acquisition');
      for (const artifact of artifacts) {
        const existing = await digestFile(path.join(dest, artifact.file));
        if (existing.sha256 !== artifact.sha256 || existing.bytes !== artifact.bytes) throw Error('Cached bytes no longer match expected digest');
      }
      return { status: 'already-cached', cachePath: dest, manifest: previous };
    }
  } finally {
    if (!promoted) await fs.rm(temp, { recursive: true, force: true });
  }
}

function parseArgs(argv) {
  const command = argv.shift();
  const opts = {}, positional = [];
  while (argv.length) {
    const key = argv.shift();
    if (key === '--authorized') { opts.authorized = true; continue; }
    if (['--catalog', '--serial', '--package', '--id'].includes(key)) {
      const value = argv.shift();
      if (!value || value.startsWith('--')) throw Error(`Missing value for ${key}`);
      if (opts[key.slice(2)] !== undefined) throw Error(`Duplicate option: ${key}`);
      opts[key.slice(2)] = value;
      continue;
    }
    if (key.startsWith('-')) throw Error(`Unknown option: ${key}`);
    positional.push(key);
  }
  return { command, opts, positional };
}
export async function main(argv = process.argv.slice(2)) {
  if (!argv.length || ['help', '--help', '-h'].includes(argv[0])) {
    console.log(`Usage:
  node planning/benchmarks/bench.mjs validate [--catalog FILE]
  node planning/benchmarks/bench.mjs plan [ID] [--catalog FILE]
  node planning/benchmarks/bench.mjs doctor
  BENCH_CACHE_DIR=/outside/repo node planning/benchmarks/bench.mjs acquire ID --authorized --serial SERIAL [--package PACKAGE] [--catalog FILE]

Acquire only a user-authorized, normally readable, already-installed package with a verified catalog ID.
No install/login/root/purchase, no private app data, no uploads. Plan is dry-run.`);
    return;
  }
  const { command, opts, positional } = parseArgs([...argv]);
  const allowed = {
    validate: ['catalog'], doctor: [], plan: ['catalog', 'id'], acquire: ['catalog', 'serial', 'authorized', 'package', 'id']
  };
  if (!Object.hasOwn(allowed, command)) throw Error(`Unknown command: ${command}`);
  if (Object.keys(opts).some(key => !allowed[command].includes(key))) throw Error(`Invalid option for ${command}`);
  if (positional.length > (['plan', 'acquire'].includes(command) ? 1 : 0) || (opts.id && positional.length)) throw Error('Unexpected positional argument');
  const id = opts.id || positional[0];
  const out = value => console.log(JSON.stringify(value, null, 2));
  if (command === 'doctor') { out(doctor()); return; }
  const catalog = JSON.parse(await fs.readFile(opts.catalog || DEFAULT_CATALOG, 'utf8'));
  const errors = validateCatalog(catalog);
  if (errors.length) throw Error(`Invalid benchmark catalog:\n${errors.join('\n')}`);
  if (command === 'validate') { out({ valid: true, games: catalog.games.length, routes: catalog.games.reduce((n, g) => n + g.routes.length, 0) }); return; }
  if (command === 'plan') { out(planCatalog(catalog, id)); return; }
  const game = catalog.games.find(g => g.id === id);
  if (!game) throw Error('Known game ID required');
  out(await acquireAndroid({ game, serial: opts.serial, authorized: opts.authorized, packageId: opts.package }));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
