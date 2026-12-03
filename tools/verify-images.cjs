// Checks tools/optimize-images.mjs with Chromium's own image decoder: every original picture in <backup-dir>
// (same relative paths as in the project) must decode to exactly the same bitmap as the optimized file.
// Run: npx electron tools/verify-images.cjs <backup-dir>
const { app, nativeImage } = require('electron');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const BACKUP = path.resolve(process.argv[process.argv.length - 1]);
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);

app.whenReady().then(() => {
  let ok = 0, bad = 0;
  for (const orig of walk(BACKUP)) {
    const rel = path.relative(BACKUP, orig), now = path.join(ROOT, rel);
    const a = nativeImage.createFromBuffer(fs.readFileSync(orig)), b = nativeImage.createFromBuffer(fs.readFileSync(now));
    const sa = a.getSize(), sb = b.getSize();
    if (a.isEmpty() || sa.width !== sb.width || sa.height !== sb.height || !a.toBitmap().equals(b.toBitmap())) { bad++; console.log('DIFFERENT:', rel); }
    else ok++;
  }
  console.log(`${ok} same, ${bad} different`);
  app.exit(bad ? 1 : 0);
});
