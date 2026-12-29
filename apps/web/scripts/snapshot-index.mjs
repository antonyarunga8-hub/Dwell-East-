/** Writes documentation/platform-snapshots/evidence/index.md from evidence/index.json, checking every file it lists. */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '../../../documentation/platform-snapshots');
const { date, source, committed, rows } = JSON.parse(readFileSync(join(OUT, 'evidence/index.json'), 'utf8'));
const onDisk = readdirSync(OUT, { recursive: true }).map((f) => String(f).replaceAll('\\', '/')).filter((f) => /\.(jpe?g|png|webp)$/i.test(f));
const listed = new Set(rows.map((r) => r.file));
for (const f of onDisk) if (!listed.has(f)) throw new Error(`Not in the index: ${f}`);
for (const r of rows) {
  if (!existsSync(join(OUT, r.file))) throw new Error(`Missing: ${r.file}`);
  const b = readFileSync(join(OUT, r.file));
  if (b.readUInt16BE(0) !== 0xffd8 || b.readUInt16BE(b.length - 2) !== 0xffd9) throw new Error(`Not a complete JPEG: ${r.file}`);
}
const areas = [...new Set(rows.map((r) => r.area))];
writeFileSync(join(OUT, 'evidence/index.md'), `# Snapshot index

${rows.length} snapshots. The same facts apply to every one, so they are stated once:

| | |
|---|---|
| Captured | ${date} |
| Environment | **Local test build** (\`next build\` and \`next start\` on a Windows PC). Not staging and not production: neither exists yet |
| Source | Commit \`${source.commit.slice(0, 7)}\`${committed ? '' : ' plus work that was not committed when the pictures were taken'}. Web source tree \`${source.web}\`, packages tree \`${source.packages}\` |
| Data | Empty platform: no listings, customers, leads, campaigns or payments. Staff and customer pages use test sign-ins |
| Verification | **Rendered and checked by script:** the page answered 200, finished loading, showed no error and logged none, and contained no test listing. This proves the page displays; what each feature is proven to do is in \`IMPLEMENTATION_REGISTER.md\` |

To confirm that a commit contains exactly this source, compare \`git rev-parse <commit>:apps/web/src\` and \`git rev-parse <commit>:packages\` with the two trees above.

${areas.map((a) => `## ${a}\n| File | Platform | Screen or workflow | Page |\n|---|---|---|---|\n${rows.filter((r) => r.area === a).map((r) => `| [${r.file.split('/').pop()}](../${r.file}) | ${r.platform} | ${r.screen} | \`${r.path}\` |`).join('\n')}`).join('\n\n')}

## Not captured
See the [folder overview](../README.md#what-is-missing-and-why).
`);
console.log(`${rows.length} snapshots indexed`);
