import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(dir, '../../../../..');
const prior = JSON.parse(readFileSync(path.join(root, 'docs/milestones/M2H/CONTROLLED_RISK_ACCEPTANCE/20261221T073735Z-29f24c2c/resource-after.json'), 'utf8'));
const images = execFileSync('docker', ['image', 'ls', '--format', '{{.ID}}|{{.Repository}}:{{.Tag}}'], { cwd: root, encoding: 'utf8' }).trim().split(/\r?\n/).filter(Boolean).sort();
const pdfSha256 = createHash('sha256').update(readFileSync(path.join(root, 'Ramanam_Menu.pdf'))).digest('hex');
const trackedStatus = execFileSync('git', ['status', '--short', '--untracked-files=no'], { cwd: root, encoding: 'utf8' }).trim();
const result = {
  capturedAt: new Date().toISOString(),
  imageCount: images.length,
  imagesMatchPrior: JSON.stringify(images) === JSON.stringify(prior.extra.dockerImages),
  pdfSha256,
  pdfMatchesPrior: pdfSha256 === prior.extra.pdfSha256,
  trackedClean: trackedStatus === '',
};
writeFileSync(path.join(dir, 'supplemental-result.json'), `${JSON.stringify(result, null, 2)}\n`);
console.log(JSON.stringify(result));
if (!result.imagesMatchPrior || !result.pdfMatchesPrior || !result.trackedClean) process.exitCode = 1;
