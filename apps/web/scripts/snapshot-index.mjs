/** Writes documentation/platform-snapshots/evidence/index.md from evidence/index.json, checking every file it lists. */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '../../../documentation/platform-snapshots');
const { rows } = JSON.parse(readFileSync(join(OUT, 'evidence/index.json'), 'utf8'));
const onDisk = readdirSync(OUT, { recursive: true }).map((f) => String(f).replaceAll('\\', '/')).filter((f) => /\.(jpe?g|png|webp)$/i.test(f));
const listed = new Set(rows.map((r) => r.file));
for (const f of onDisk) if (!listed.has(f)) throw new Error(`Not in the index: ${f}`);
for (const r of rows) {
  if (!existsSync(join(OUT, r.file))) throw new Error(`Missing: ${r.file}`);
  const b = readFileSync(join(OUT, r.file));
  if (b.readUInt16BE(0) !== 0xffd8 || b.readUInt16BE(b.length - 2) !== 0xffd9) throw new Error(`Not a complete JPEG: ${r.file}`);
}
const areas = [...new Set(rows.map((r) => r.area))];
const build = (r) => `${r.source.web.slice(0, 7)} / ${r.source.packages.slice(0, 7)}`;
const line = (r) => `| [${r.file.split('/').pop()}](../${r.file}) | ${r.platform} | ${r.screen} (\`${r.path}\`) | ${build(r)} | \`${r.source.commit.slice(0, 7)}\`${r.committed ? '' : ' + changes'} | ${r.date} | ${r.data} | Rendered and checked |`;
writeFileSync(join(OUT, 'evidence/index.md'), `# Snapshot index

${rows.length} snapshots, all from the web platform. There are none from Android or iOS: neither app has run on a phone or simulator yet.

- **Environment, for every one:** a local test build (\`next build\` and \`next start\` on a Windows PC). Not staging and not production: neither exists yet.
- **Build:** the first characters of the web source tree and the packages tree. To check a commit, compare \`git rev-parse <commit>:apps/web/src\` and \`git rev-parse <commit>:packages\`.
- **Commit:** "+ changes" means the picture shows work that was not committed yet when it was taken.
- **Data:** "Empty test build" means no listings, customers, leads or payments. "Written plan, loaded as drafts" means the 90-day plan was loaded and nothing else. Staff and customer pages use test sign-ins.
- **Rendered and checked:** the page answered 200, finished loading, showed no error, logged none and contained no test listing. This proves the page displays. What each feature is proven to do is in \`IMPLEMENTATION_REGISTER.md\`.

${areas.map((a) => `## ${a}\n| File | Platform | Screen (page) | Build | Commit | Date | Data | Status |\n|---|---|---|---|---|---|---|---|\n${rows.filter((r) => r.area === a).map(line).join('\n')}`).join('\n\n')}

## Not captured
See the [folder overview](../README.md#what-is-missing-and-why).
`);
console.log(`${rows.length} snapshots indexed`);
