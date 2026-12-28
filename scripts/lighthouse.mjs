/**
 * Runs Lighthouse on the published site and fails if a result is worse than its limit.
 * Use: node scripts/lighthouse.mjs https://arvindsinghrawat.github.io/Portfolio/
 */
import { execFileSync } from 'node:child_process';
import { appendFileSync, mkdirSync, readFileSync } from 'node:fs';

const LIGHTHOUSE = 'lighthouse@13.9.1';
const PAGES = ['', 'blog/'];
const DEVICES = { mobile: [], desktop: ['--preset=desktop'] };
/** Speed varies between runs, so the middle one of three counts. */
const RUNS = 3;
/** The mobile test slows the processor, and scores vary more on GitHub's shared machines. */
const LOWEST_PERFORMANCE = { mobile: 90, desktop: 95 };
const LOWEST = { accessibility: 100, 'best-practices': 100, seo: 100 };
const MOST_LAYOUT_SHIFT = 0.05;
const REPORTS = 'reports/lighthouse';

const address = process.argv[2];
if (!address) throw new Error('Give the address of the site');
// A new address for each run, so that GitHub's cache cannot answer with the previous version.
const version = process.env.GITHUB_SHA ?? String(Date.now());
const middle = (numbers) => numbers.sort((a, b) => a - b)[Math.floor(numbers.length / 2)];

function measure(page, device, run) {
  const path = `${REPORTS}/${page.replace('/', '') || 'home'}-${device}-${run}`;
  const url = new URL(page, address);
  url.searchParams.set('version', version);
  execFileSync(
    'npx',
    ['--yes', LIGHTHOUSE, url.href, ...DEVICES[device], '--quiet', '--output=json', '--output=html',
      `--output-path=${path}`, '--chrome-flags=--headless --no-sandbox'],
    { stdio: 'inherit' },
  );
  const report = JSON.parse(readFileSync(`${path}.report.json`, 'utf8'));
  if (report.runtimeError) throw new Error(`${url.href}: ${report.runtimeError.message}`);
  return report;
}

mkdirSync(REPORTS, { recursive: true });
const rows = [];
const problems = [];
for (const page of PAGES) {
  for (const device of Object.keys(DEVICES)) {
    const name = `${page || 'home'} on ${device}`;
    const reports = Array.from({ length: RUNS }, (_, run) => measure(page, device, run + 1));
    const scores = Object.entries({ performance: LOWEST_PERFORMANCE[device], ...LOWEST }).map(([category, lowest]) => {
      const score = Math.round(middle(reports.map((report) => report.categories[category].score)) * 100);
      if (score < lowest) problems.push(`${name}: ${category} is ${score}, and the limit is ${lowest}`);
      return score;
    });
    const shift = middle(reports.map((report) => report.audits['cumulative-layout-shift'].numericValue));
    if (shift > MOST_LAYOUT_SHIFT) {
      problems.push(`${name}: layout shift is ${shift.toFixed(3)}, and the limit is ${MOST_LAYOUT_SHIFT}`);
    }
    rows.push([name, ...scores, shift.toFixed(3)]);
  }
}

const table = [['Page', 'performance', ...Object.keys(LOWEST), 'layout shift'], Array(6).fill('---'), ...rows]
  .map((row) => `| ${row.join(' | ')} |`)
  .join('\n');
const summary = `## Lighthouse\n\n${table}\n\n${problems.map((problem) => `- ${problem}`).join('\n') || 'Every result is within its limit.'}\n`;
console.log(summary);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
if (problems.length > 0) process.exitCode = 1;
