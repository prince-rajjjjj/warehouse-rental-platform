// Restructures the Angular frontend into core / shared / features folders,
// moves files with "git mv" (history is kept), rewrites every import,
// adds tsconfig path aliases, and then checks that every import still resolves.
//
// Run from the frontend folder (the one that contains angular.json):
//   node restructure.mjs --dry-run     show what would happen, change nothing
//   node restructure.mjs               do it

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const DRY = process.argv.includes('--dry-run');
const ROOT = process.cwd();
const SRC = path.join(ROOT, 'src');
const APP = path.join(SRC, 'app');

if (!fs.existsSync(path.join(ROOT, 'angular.json')) || !fs.existsSync(APP)) {
  console.error('Run this from the frontend folder (the one that contains angular.json).');
  process.exit(1);
}

// old path -> new path (both relative to src/app)
const MOVES = {
  // app-wide plumbing
  'core/auth.service.ts': 'core/auth/auth.service.ts',
  'core/auth.interceptor.ts': 'core/auth/auth.interceptor.ts',
  'core/guards.ts': 'core/auth/guards.ts',
  'core/http-error.ts': 'core/http/http-error.ts',

  // shared by many features
  'core/models.ts': 'shared/models/index.ts',
  'core/date-utils.ts': 'shared/utils/date-utils.ts',
  'core/date-adapter.ts': 'shared/date/date-adapter.ts',
  'core/date-mask.directive.ts': 'shared/date/date-mask.directive.ts',
  'core/image-url.pipe.ts': 'shared/pipes/image-url.pipe.ts',
  'pages/photo-gallery.ts': 'shared/components/photo-gallery/photo-gallery.ts',

  // features
  'pages/login.ts': 'features/auth/login/login.ts',
  'pages/register.ts': 'features/auth/register/register.ts',

  'core/warehouse.service.ts': 'features/warehouses/warehouse.service.ts',
  'pages/search.ts': 'features/warehouses/search/search.ts',
  'pages/warehouse-details.ts': 'features/warehouses/warehouse-details/warehouse-details.ts',

  'core/owner-warehouse.service.ts': 'features/owner/owner-warehouse.service.ts',
  'pages/owner-dashboard.ts': 'features/owner/owner-dashboard/owner-dashboard.ts',
  'pages/warehouse-form.ts': 'features/owner/warehouse-form/warehouse-form.ts',

  'core/booking.service.ts': 'features/bookings/booking.service.ts',
  'core/payment.service.ts': 'features/bookings/payment.service.ts',
  'pages/booking-panel.ts': 'features/bookings/booking-panel/booking-panel.ts',
  'pages/my-bookings.ts': 'features/bookings/my-bookings/my-bookings.ts',

  'core/admin.service.ts': 'features/admin/admin.service.ts',
  'pages/admin-warehouses.ts': 'features/admin/admin-warehouses/admin-warehouses.ts',
};

const ALIASES = [
  ['@core/', path.join(APP, 'core')],
  ['@shared/', path.join(APP, 'shared')],
  ['@features/', path.join(APP, 'features')],
  ['@env/', path.join(SRC, 'environments')],
];

const norm = (p) => p.split(path.sep).join('/');
const rel = (p) => norm(path.relative(ROOT, p));

const moveMap = new Map(
  Object.entries(MOVES).map(([from, to]) => [path.join(APP, from), path.join(APP, to)]),
);
const newLocation = (oldAbs) => moveMap.get(oldAbs) ?? oldAbs;

function listTs(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listTs(full));
    else if (entry.name.endsWith('.ts')) out.push(full);
  }
  return out;
}

function resolveFile(base) {
  const candidates = [base, base + '.ts', path.join(base, 'index.ts')];
  return candidates.find((c) => fs.existsSync(c) && fs.statSync(c).isFile()) ?? null;
}

// Builds the import text for a target file: an alias when it lives in a known folder.
function toSpecifier(targetNew, fromNew) {
  const noExt = targetNew.replace(/\.ts$/, '').replace(/[\\/]index$/, '');
  for (const [prefix, dir] of ALIASES) {
    const r = path.relative(dir, noExt);
    if (r && !r.startsWith('..') && !path.isAbsolute(r)) return prefix + norm(r);
  }
  let r = norm(path.relative(path.dirname(fromNew), noExt));
  if (!r.startsWith('.')) r = './' + r;
  return r;
}

// Matches:  from './x'   import './x'   import('./x')
const RELATIVE_IMPORT = /(\bfrom\s+|\bimport\s+|\bimport\s*\(\s*)(['"])(\.{1,2}\/[^'"\n]+)\2/g;
const ANY_IMPORT = /(\bfrom\s+|\bimport\s+|\bimport\s*\(\s*)(['"])([^'"\n]+)\2/g;

function rewrite(content, oldFileAbs) {
  const newFileAbs = newLocation(oldFileAbs);
  let changes = 0;
  const text = content.replace(RELATIVE_IMPORT, (full, lead, quote, spec) => {
    const targetOld = resolveFile(path.resolve(path.dirname(oldFileAbs), spec));
    if (!targetOld) return full; // unknown target: leave it, the final check will report it
    const targetNew = newLocation(targetOld);
    if (targetNew === targetOld && newFileAbs === oldFileAbs) return full; // nothing moved
    changes++;
    return `${lead}${quote}${toSpecifier(targetNew, newFileAbs)}${quote}`;
  });
  return { text, changes };
}

function move(from, to) {
  try {
    execFileSync('git', ['mv', from, to], { stdio: 'ignore' });
  } catch {
    fs.renameSync(from, to); // not tracked by git: plain move
  }
}

// ---------- 1. Check the plan ----------
const allFiles = listTs(SRC);
const missing = [...moveMap.keys()].filter((p) => !fs.existsSync(p));
const mapped = new Set(moveMap.keys());
const unmapped = allFiles.filter(
  (f) => /[\\/]app[\\/](core|pages)[\\/]/.test(f) && !mapped.has(f),
);

console.log(DRY ? '\nDRY RUN: nothing will be changed.\n' : '\nRestructuring...\n');
if (missing.length) {
  console.log('Not found (skipped):');
  missing.forEach((p) => console.log('  - ' + rel(p)));
  console.log('');
}
if (unmapped.length) {
  console.log('Files in core/ or pages/ with no new location (left where they are):');
  unmapped.forEach((p) => console.log('  - ' + rel(p)));
  console.log('');
}

// ---------- 2. Work out the new file contents (before anything moves) ----------
const results = allFiles.map((file) => {
  const original = fs.readFileSync(file, 'utf8');
  const { text, changes } = rewrite(original, file);
  return { file, original, text, changes };
});

console.log('Moves:');
for (const [from, to] of moveMap) {
  if (fs.existsSync(from)) console.log(`  ${rel(from)}\n    -> ${rel(to)}`);
}
const rewritten = results.filter((r) => r.changes > 0);
console.log(`\nImports to update: ${rewritten.reduce((n, r) => n + r.changes, 0)} in ${rewritten.length} files`);

if (DRY) {
  console.log('\nLooks fine? Run it again without --dry-run.');
  process.exit(0);
}

// ---------- 3. Move the files, then write the updated contents ----------
for (const [from, to] of moveMap) {
  if (!fs.existsSync(from)) continue;
  fs.mkdirSync(path.dirname(to), { recursive: true });
  move(from, to);
}
for (const r of results) {
  if (r.text !== r.original) fs.writeFileSync(newLocation(r.file), r.text, 'utf8');
}

// remove the old pages/ folder if it is now empty
const pagesDir = path.join(APP, 'pages');
if (fs.existsSync(pagesDir) && fs.readdirSync(pagesDir).length === 0) fs.rmdirSync(pagesDir);

// ---------- 4. tsconfig path aliases ----------
const tsconfigPath = path.join(ROOT, 'tsconfig.json');
const pathsBlock = `    "paths": {
      "@core/*": ["./src/app/core/*"],
      "@shared/*": ["./src/app/shared/*"],
      "@features/*": ["./src/app/features/*"],
      "@env/*": ["./src/environments/*"]
    },`;
let tsconfig = fs.readFileSync(tsconfigPath, 'utf8');
if (tsconfig.includes('"@core/*"')) {
  console.log('\ntsconfig.json already has the path aliases.');
} else if (/"paths"\s*:/.test(tsconfig)) {
  console.log('\nYour tsconfig.json already has a "paths" section. Add these lines to it yourself:');
  console.log(pathsBlock.replace(/^    "paths": \{\n|\n    \},$/g, ''));
} else {
  tsconfig = tsconfig.replace(/("compilerOptions"\s*:\s*\{)/, `$1\n${pathsBlock}`);
  fs.writeFileSync(tsconfigPath, tsconfig, 'utf8');
  console.log('\nAdded the path aliases (@core, @shared, @features, @env) to tsconfig.json.');
}

// ---------- 5. Check that every import resolves ----------
console.log('\nChecking every import...');
let bad = 0;
for (const file of listTs(SRC)) {
  const text = fs.readFileSync(file, 'utf8');
  for (const m of text.matchAll(ANY_IMPORT)) {
    const spec = m[3];
    let target = null;
    if (spec.startsWith('.')) {
      target = resolveFile(path.resolve(path.dirname(file), spec));
    } else {
      const alias = ALIASES.find(([prefix]) => spec.startsWith(prefix));
      if (!alias) continue; // a library such as @angular/core
      target = resolveFile(path.join(alias[1], spec.slice(alias[0].length)));
    }
    if (!target) {
      console.log(`  UNRESOLVED  ${rel(file)}  ->  ${spec}`);
      bad++;
    }
  }
}
console.log(bad === 0 ? '  All imports resolve.' : `  ${bad} import(s) could not be resolved.`);
console.log('\nNext: run  ng build  and check the app in the browser.');
process.exit(bad === 0 ? 0 : 1);
