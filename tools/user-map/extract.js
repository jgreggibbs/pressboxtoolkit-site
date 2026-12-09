// Turn the Drive map page into images/user-map.svg: drop hover titles, bake in the site colors.
// Same rules as the original extraction in docs/superpowers/plans/2026-09-04-user-map-section.md.
// Usage: node tools/user-map/extract.js [--source path] [--svg path]
const fs = require('fs');
const lib = require('./lib');

const opt = lib.args(process.argv.slice(2));
const svg = fs.readFileSync(opt.source, 'utf8').match(/<svg.*<\/svg>/)[0]
  .replace(/<title>[^<]*<\/title>/g, '')
  .replace(/ role="img" aria-label="[^"]*"/, '')
  // State fills, chosen to read against the site panel rgba(18,23,40,.94).
  .replace(/fill="var\(--land\)"/g, 'fill="#1c2236"')
  .replace(/fill="var\(--land-1\)"/g, 'fill="#3d2f27"')
  .replace(/fill="var\(--land-2\)"/g, 'fill="#63391f"')
  .replace(/fill="var\(--land-3\)"/g, 'fill="#9a4b17"')
  .replace(/class="st"/g, 'stroke="#3a4058" stroke-width="0.9" stroke-linejoin="round"')
  .replace(/class="dot"/g, 'fill="#F26A1B" stroke="#121728" stroke-width="1.3"');
fs.writeFileSync(opt.svg, svg + '\n');
console.log(`Wrote ${opt.svg}`);
