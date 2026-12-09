// Compare the user CSV with the current map: which cities are new or changed, and who can't be placed.
// Usage: node tools/user-map/diff.js [--csv path] [--source path] [--overrides path]
const fs = require('fs');
const lib = require('./lib');

const opt = lib.args(process.argv.slice(2));
const skipped = [];
const cities = lib.countCities(opt.csv, opt.overrides, s => skipped.push(s));
const onMap = Object.fromEntries(lib.readDots(fs.readFileSync(opt.source, 'utf8')).map(d => [d.city, d.users]));

const states = s => new Set(Object.keys(s).map(k => k.slice(-2)));
const before = states(onMap), after = states(cities);

console.log(`Users placed: ${Object.values(cities).reduce((a, b) => a + b, 0)}, cities: ${Object.keys(cities).length}, states: ${after.size} (map has ${before.size})`);
for (const [city, v] of Object.entries(cities).sort()) {
  if (onMap[city] === undefined) console.log(`NEW      ${city} (${v})`);
  else if (onMap[city] !== v) console.log(`CHANGED  ${city} ${onMap[city]} -> ${v}`);
}
for (const city of Object.keys(onMap)) if (!(city in cities)) console.log(`GONE     ${city}`);
for (const st of after) if (!before.has(st)) console.log(`NEW STATE ${lib.NAMES[st] || st}`);

console.log('\nNot placed (no US city/state and no override):');
for (const s of skipped) console.log(`  ${s.email} | ${s.organization} | ${s.address} | ${s.city} ${s.state} | ${s.country}`);
