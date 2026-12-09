// Puts the tester's verdicts back after /test wrote a new results.json, on each case whose run
// outcome is still the one the verdict was given on. /test saves the old file first:
//
//   cp test-cases/<KEY>/results.json test-cases/<KEY>/.results.before.json
//   ... write the new results.json ...
//   node scripts/keep-verdicts.mjs <KEY>
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { keepVerdicts } from './results.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const key = process.argv[2]?.toUpperCase();
if (!/^[A-Z][A-Z0-9]+-\d+$/.test(key ?? '')) { console.log('Usage: node scripts/keep-verdicts.mjs <STORY-KEY>'); process.exit(1); }

const dir = join(ROOT, 'test-cases', key);
const readJson = (path) => { try { return JSON.parse(readFileSync(path, 'utf8')); } catch { return null; } };
const before = readJson(join(dir, '.results.before.json'));
const results = readJson(join(dir, 'results.json'));
const plan = readJson(join(dir, 'cases.json'));
if (!before || !results || !plan) { console.log(`Needs .results.before.json, results.json and cases.json in test-cases/${key}`); process.exit(1); }

const { kept, dropped } = keepVerdicts(before, results, plan);
writeFileSync(join(dir, 'results.json'), JSON.stringify(results, null, 2) + '\n');
rmSync(join(dir, '.results.before.json'));
console.log(`Verdicts kept: ${kept.join(', ') || 'none'}. No longer applying (the outcome changed): ${dropped.join(', ') || 'none'}.`);
