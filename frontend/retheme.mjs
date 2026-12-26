// Replaces the old hard-coded colours in component styles with GodownHub theme variables.
//
// Run from the frontend folder (the one that contains angular.json):
//   node retheme.mjs --dry-run     show what would change, change nothing
//   node retheme.mjs               do it
//
// It only touches .ts files under src/app, and only the exact colours listed below.

import fs from 'node:fs';
import path from 'node:path';

const DRY = process.argv.includes('--dry-run');
const ROOT = process.cwd();
const APP = path.join(ROOT, 'src', 'app');

if (!fs.existsSync(path.join(ROOT, 'angular.json')) || !fs.existsSync(APP)) {
  console.error('Run this from the frontend folder (the one that contains angular.json).');
  process.exit(1);
}

// old colour -> theme variable (the variables are defined in src/styles.scss)
const MAP = {
  '#78909c': 'var(--gh-text-muted)', // muted text
  '#546e7a': 'var(--gh-text-muted)',
  '#b3261e': 'var(--gh-error)', // error text
  '#fff3cd': 'var(--gh-warn-bg)', // pending / waiting badges
  '#7a5b00': 'var(--gh-warn-text)',
  '#d4edda': 'var(--gh-ok-bg)', // approved / confirmed badges
  '#1d5b2e': 'var(--gh-ok-text)',
  '#f8d7da': 'var(--gh-bad-bg)', // rejected badges
  '#8a1c24': 'var(--gh-bad-text)',
  '#e3f2fd': 'var(--gh-info-bg)', // info tag
  '#0d47a1': 'var(--gh-info-text)',
  '#eceff1': 'var(--gh-neutral-bg)', // placeholders, closed badges
  '#e0e0e0': 'var(--gh-border-soft)', // borders, default badge
  '#cfd8dc': 'var(--gh-star-off)', // empty star
  '#f9a825': 'var(--gh-star-on)', // filled star
};

// longest keys first, and never match a colour that is just the start of a longer one
const PATTERN = new RegExp(
  '(' +
    Object.keys(MAP)
      .sort((a, b) => b.length - a.length)
      .join('|') +
    ')(?![0-9a-fA-F])',
  'gi',
);
const ANY_HEX = /#[0-9a-fA-F]{3,8}(?![0-9a-fA-F])/g;

function listTs(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listTs(full));
    else if (entry.name.endsWith('.ts')) out.push(full);
  }
  return out;
}

const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/');
let total = 0;
const leftovers = new Map(); // colour -> files that still use it

for (const file of listTs(APP)) {
  const original = fs.readFileSync(file, 'utf8');
  let count = 0;
  const updated = original.replace(PATTERN, (match) => {
    count++;
    return MAP[match.toLowerCase()];
  });

  if (count > 0) {
    total += count;
    console.log(`${String(count).padStart(3)}  ${rel(file)}`);
    if (!DRY) fs.writeFileSync(file, updated, 'utf8');
  }

  for (const m of updated.matchAll(ANY_HEX)) {
    const colour = m[0].toLowerCase();
    if (!leftovers.has(colour)) leftovers.set(colour, new Set());
    leftovers.get(colour).add(rel(file));
  }
}

console.log(`\n${DRY ? 'Would replace' : 'Replaced'} ${total} colours.`);

if (leftovers.size > 0) {
  console.log('\nColours still written directly in components (left as they are):');
  for (const [colour, files] of leftovers) {
    console.log(`  ${colour}  in ${[...files].join(', ')}`);
  }
}
if (DRY) console.log('\nLooks fine? Run it again without --dry-run.');
