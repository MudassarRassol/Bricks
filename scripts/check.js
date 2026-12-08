const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const TARGET_DIRS = ['server', 'scripts', 'public', 'tests'];
const REQUIRED_HTML = [
  'public/index.html',
  'public/products.html',
  'public/rates.html',
  'public/gallery.html',
  'public/about.html',
  'public/contact.html',
  'public/admin/login.html',
  'public/admin/dashboard.html',
];

function collectJsFiles(dir) {
  const abs = path.join(ROOT, dir);
  if (!fs.existsSync(abs)) return [];
  const results = [];
  for (const entry of fs.readdirSync(abs, { withFileTypes: true })) {
    const rel = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectJsFiles(rel));
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      results.push(rel);
    }
  }
  return results;
}

let checked = 0;
for (const dir of TARGET_DIRS) {
  for (const file of collectJsFiles(dir)) {
    execFileSync(process.execPath, ['--check', path.join(ROOT, file)], { stdio: 'pipe' });
    checked += 1;
  }
}

for (const htmlFile of REQUIRED_HTML) {
  const full = path.join(ROOT, htmlFile);
  if (!fs.existsSync(full)) {
    console.error(`Missing required HTML file: ${htmlFile}`);
    process.exit(1);
  }
}

console.log(`Check passed: ${checked} JavaScript files syntax-checked and ${REQUIRED_HTML.length} HTML pages verified.`);
