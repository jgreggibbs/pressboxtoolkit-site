// Shared helpers for the user map scripts. Node only, no dependencies.
const fs = require('fs');
const path = require('path');

const DRIVE = 'G:/My Drive/Gibbs Technology Group Apps/0_PressBoxToolkit';
exports.DEFAULTS = {
  csv: path.join(DRIVE, 'pbt-users-manually updated.csv'),
  source: path.join(DRIVE, 'pbt-user-map.html'),
  // { "<organization exactly as in the CSV>": "City, ST" } for rows with no city.
  // Kept on Drive, not in this public repo, because it names users' organizations.
  overrides: path.join(DRIVE, 'pbt-user-map-overrides.json'),
  svg: path.join(__dirname, '..', '..', 'images', 'user-map.svg'),
};

exports.NAMES = {AL:'Alabama',AK:'Alaska',AZ:'Arizona',AR:'Arkansas',CA:'California',CO:'Colorado',CT:'Connecticut',DE:'Delaware',DC:'District of Columbia',FL:'Florida',GA:'Georgia',HI:'Hawaii',ID:'Idaho',IL:'Illinois',IN:'Indiana',IA:'Iowa',KS:'Kansas',KY:'Kentucky',LA:'Louisiana',ME:'Maine',MD:'Maryland',MA:'Massachusetts',MI:'Michigan',MN:'Minnesota',MS:'Mississippi',MO:'Missouri',MT:'Montana',NE:'Nebraska',NV:'Nevada',NH:'New Hampshire',NJ:'New Jersey',NM:'New Mexico',NY:'New York',NC:'North Carolina',ND:'North Dakota',OH:'Ohio',OK:'Oklahoma',OR:'Oregon',PA:'Pennsylvania',RI:'Rhode Island',SC:'South Carolina',SD:'South Dakota',TN:'Tennessee',TX:'Texas',UT:'Utah',VT:'Vermont',VA:'Virginia',WA:'Washington',WV:'West Virginia',WI:'Wisconsin',WY:'Wyoming'};

// "--name value" pairs; anything missing falls back to DEFAULTS.
exports.args = function (argv) {
  const out = { ...exports.DEFAULTS };
  for (let i = 0; i < argv.length; i += 2) {
    if (!argv[i].startsWith('--') || argv[i + 1] === undefined) throw new Error('usage: --name value pairs');
    out[argv[i].slice(2)] = argv[i + 1];
  }
  return out;
};

function parseCsv(text) {
  text = text.replace(/^\uFEFF/, '');
  const rows = [];
  let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false; }
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows;
}

const titleCase = s => s.toLowerCase().replace(/(^|[\s'.-])\w/g, m => m.toUpperCase()).replace(/^O'f/, "O'F");

// Count users per "City, ST". Rows without an email (blank or summary rows) are ignored.
// US rows need a city and state, unless their organization is in the overrides file.
// onSkip(row) is called for every account that can't be placed.
exports.countCities = function (csvPath, overridesPath, onSkip) {
  const overrides = fs.existsSync(overridesPath) ? JSON.parse(fs.readFileSync(overridesPath, 'utf8')) : {};
  const rows = parseCsv(fs.readFileSync(csvPath, 'utf8'));
  const header = rows[0], col = name => header.indexOf(name);
  const get = (r, name) => (r[col(name)] || '').trim();
  const cities = {};
  for (const r of rows.slice(1)) {
    if (!get(r, 'email')) continue;
    const city = get(r, 'city'), state = get(r, 'state').toUpperCase(), country = get(r, 'country');
    const key = city && state && country === 'US' ? `${titleCase(city)}, ${state}` : overrides[get(r, 'organization')];
    if (key) cities[key] = (cities[key] || 0) + 1;
    else if (onSkip) onSkip({
      email: get(r, 'email'), organization: get(r, 'organization'), address: get(r, 'streetAddress'),
      city, state, country,
    });
  }
  return cities;
};

// Dots already on the map, in drawing order: [{ city, x, y, users }].
exports.readDots = function (html) {
  return [...html.matchAll(/<circle class="dot" cx="([\d.]+)" cy="([\d.]+)" r="[\d.]+"><title>([^<]*?) · (\d+) users?<\/title><\/circle>/g)]
    .map(m => ({ city: m[3], x: +m[1], y: +m[2], users: +m[4] }));
};

// d3.geoAlbers lower 48 (parallels 29.5/45.5, rotate 96), fit to the original dots: scale 1275.
const R = Math.PI / 180, sy0 = Math.sin(29.5 * R), n = (sy0 + Math.sin(45.5 * R)) / 2;
const c = 1 + sy0 * (2 * n - sy0), r0 = Math.sqrt(c) / n;
exports.project = function (lat, lon) {
  const x = (lon + 96) * R, r = Math.sqrt(c - 2 * n * Math.sin(lat * R)) / n;
  return [582.32 + 1275 * r * Math.sin(x * n), 1121.73 - 1275 * (r0 - r * Math.cos(x * n))];
};

// State shade: 1–2 users, 3–5, 6 or more.
exports.shade = v => !v ? 'land' : v <= 2 ? 'land-1' : v <= 5 ? 'land-2' : 'land-3';
