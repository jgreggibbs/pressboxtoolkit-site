// Rebuild the Drive map page (dots, state shading, counts, state list) from the user CSV.
// Existing dots keep their positions. New cities need coordinates:
//   node tools/user-map/generate.js --latlon '{"Albany, GA":[31.5785,-84.1557]}'
// Options: --csv, --source, --overrides (see lib.js for defaults).
const fs = require('fs');
const lib = require('./lib');

const opt = lib.args(process.argv.slice(2));
const latlon = JSON.parse(opt.latlon || '{}');
const cities = lib.countCities(opt.csv, opt.overrides);

const states = {};
for (const [city, v] of Object.entries(cities)) {
  const st = city.slice(-2);
  if (!lib.NAMES[st]) throw new Error(`Unknown state in "${city}"`);
  states[st] = (states[st] || 0) + v;
}
const total = Object.values(cities).reduce((a, b) => a + b, 0);
const max = Math.max(...Object.values(states));
const users = v => `${v} user${v > 1 ? 's' : ''}`;

let html = fs.readFileSync(opt.source, 'utf8');

// Dots: biggest first so small dots draw on top; ties keep their current order, new cities last.
const existing = lib.readDots(html);
const order = new Map(existing.map((d, i) => [d.city, i]));
const pos = Object.fromEntries(existing.map(d => [d.city, [d.x, d.y]]));
const missing = Object.keys(cities).filter(k => !pos[k] && !latlon[k]);
if (missing.length) throw new Error(`Need --latlon for: ${missing.join('; ')}`);
const dots = Object.entries(cities)
  .map(([city, v]) => ({ city, v, p: pos[city] || lib.project(...latlon[city]) }))
  .sort((a, b) => b.v - a.v || (order.get(a.city) ?? 1e4) - (order.get(b.city) ?? 1e4) || a.city.localeCompare(b.city));
html = html.replace(/<g class="dots">.*?<\/g>/, '<g class="dots">' + dots.map(d =>
  `<circle class="dot" cx="${d.p[0].toFixed(1)}" cy="${d.p[1].toFixed(1)}" r="${(4.2 * Math.sqrt(d.v)).toFixed(1)}"><title>${d.city} · ${users(d.v)}</title></circle>`
).join('') + '</g>');

// State shading and hover titles.
const byName = Object.fromEntries(Object.entries(states).map(([s, v]) => [lib.NAMES[s], v]));
const oldShade = {};
let paths = 0;
html = html.replace(/<path class="st" fill="var\(--([a-z0-9-]+)\)"( d="[^"]*"><title>)([^:<]+):[^<]*<\/title>/g, (m, was, mid, name) => {
  paths++;
  oldShade[name] = was;
  const v = byName[name] || 0;
  return `<path class="st" fill="var(--${lib.shade(v)})"${mid}${name}: ${v ? users(v) : 'no users'}</title>`;
});
if (paths !== 51) throw new Error(`Expected 51 state paths, found ${paths}`);

// Page copy and the "States by number of users" list.
const list = Object.entries(byName).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
html = html
  .replace(/\d+ accounts across \d+ states/, `${total} accounts across ${list.length} states`)
  .replace(/<span>0 to \d+<\/span>/, `<span>0 to ${max}</span>`)
  .replace(/<ol>.*<\/ol>/, '<ol>' + list.map(([s, v]) =>
    `<li><span class="s-name">${s}</span><span class="s-bar"><i style="width:${Math.round(v / max * 100)}%"></i></span><span class="s-num">${v}</span></li>`
  ).join('') + '</ol>');

fs.writeFileSync(opt.source, html);
console.log(`Wrote ${opt.source}: ${total} users, ${dots.length} cities, ${list.length} states`);
for (const [s, v] of list) if (oldShade[s] !== lib.shade(v)) console.log(`Shade change: ${s} (${v}) ${oldShade[s]} -> ${lib.shade(v)}`);
