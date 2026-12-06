import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pdfjsPkgDir = path.join(rootDir, 'node_modules', 'pdfjs-dist');
const targetDir = path.join(rootDir, 'public', 'assets', 'pdfjs');
const stampFile = path.join(targetDir, '.version');

if (!fs.existsSync(pdfjsPkgDir)) {
  console.error('sync-pdfjs-assets: node_modules/pdfjs-dist not found. Run npm install first.');
  process.exit(1);
}

const pkgJson = JSON.parse(fs.readFileSync(path.join(pdfjsPkgDir, 'package.json'), 'utf8'));
const expectedVersion = String(pkgJson.version ?? 'unknown');

const workerTarget = path.join(targetDir, 'pdf.worker.min.mjs');
const cmapsTarget = path.join(targetDir, 'cmaps');
const fontsTarget = path.join(targetDir, 'standard_fonts');

const alreadySynced =
  fs.existsSync(stampFile) &&
  fs.readFileSync(stampFile, 'utf8').trim() === expectedVersion &&
  fs.existsSync(workerTarget) &&
  fs.existsSync(cmapsTarget) &&
  fs.existsSync(fontsTarget);

if (alreadySynced) {
  console.log(`pdfjs-dist assets already synced (v${expectedVersion}).`);
  process.exit(0);
}

fs.rmSync(targetDir, { recursive: true, force: true });
fs.mkdirSync(targetDir, { recursive: true });

fs.copyFileSync(path.join(pdfjsPkgDir, 'build', 'pdf.worker.min.mjs'), workerTarget);
fs.cpSync(path.join(pdfjsPkgDir, 'cmaps'), cmapsTarget, { recursive: true });
fs.cpSync(path.join(pdfjsPkgDir, 'standard_fonts'), fontsTarget, { recursive: true });
fs.writeFileSync(stampFile, `${expectedVersion}\n`, 'utf8');

console.log(`Synced pdfjs-dist v${expectedVersion} assets to public/assets/pdfjs/.`);
