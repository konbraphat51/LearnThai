/**
 * CLI: annotate a raw pack JSON with the rule engine and write the final pack plus a validation report.
 * Usage: tsx Src/Cli/AnnotatePack.ts <raw.json> <outDir>
 * @packageDocumentation
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { PackAnnotator, type RawContentPack } from '../Content/PackAnnotator.ts';

const [rawPath, outDir] = process.argv.slice(2);
if (!rawPath || !outDir) {
  console.error('Usage: AnnotatePack <raw.json> <outDir>');
  process.exit(2);
}

const raw = JSON.parse(readFileSync(resolve(rawPath), 'utf8')) as RawContentPack;
const { pack, issues } = new PackAnnotator().annotatePack(raw);
mkdirSync(resolve(outDir), { recursive: true });
writeFileSync(join(resolve(outDir), 'Pack.json'), JSON.stringify(pack));
writeFileSync(join(resolve(outDir), 'ValidationReport.json'), JSON.stringify(issues, null, 2));
console.log(`Annotated ${pack.lexemes.length}/${raw.lexemes.length} lexemes, ${issues.length} issue(s) -> ${outDir}`);
for (const issue of issues) console.log(`  [${issue.kind}] ${issue.lexemeId}: ${issue.detail}`);
