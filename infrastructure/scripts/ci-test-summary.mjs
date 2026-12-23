// Emits a GitHub Actions notice with the executed test counts from a Vitest JSON report, so results are visible
// in public check-run annotations, and fails if zero tests ran (guards against silently skipped suites).
import { readFileSync } from 'node:fs';
const [file, title = 'Tests'] = process.argv.slice(2);
const r = JSON.parse(readFileSync(file, 'utf8'));
// Vitest JSON (numTotalTests…) or Playwright JSON (stats.expected/unexpected/flaky/skipped).
const c = r.stats
  ? { passed: r.stats.expected + r.stats.flaky, failed: r.stats.unexpected, skipped: r.stats.skipped }
  : { passed: r.numPassedTests, failed: r.numFailedTests, skipped: r.numPendingTests };
const total = c.passed + c.failed + c.skipped;
console.log(`::notice title=${title}::${c.passed}/${total} passed, ${c.failed} failed, ${c.skipped} skipped`);
if (!total || c.failed) process.exit(1);
