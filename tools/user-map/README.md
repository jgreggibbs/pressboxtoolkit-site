# User map scripts

Update the home page user map (`images/user-map.svg`) from the user list on Drive. Node only, no install.

The source of truth is the Drive page `pbt-user-map.html`: its dots and states carry hover titles with user counts. These scripts rebuild that page from the CSV, then derive the site SVG from it.

| Default input | Where |
|---|---|
| User list | `G:\My Drive\...\0_PressBoxToolkit\pbt-users-manually updated.csv` |
| Map source page | `G:\My Drive\...\0_PressBoxToolkit\pbt-user-map.html` |
| Organization overrides | `G:\My Drive\...\0_PressBoxToolkit\pbt-user-map-overrides.json` |

Any input can be overridden with `--csv`, `--source`, `--overrides`, or `--svg`.

## Steps

1. See what changed:

   ```bash
   node tools/user-map/diff.js
   ```

   It lists new and changed cities, new states, and accounts it can't place.

2. Rebuild the source page. Give coordinates for every NEW city:

   ```bash
   node tools/user-map/generate.js --latlon '{"Albany, GA":[31.5785,-84.1557]}'
   ```

   Existing dots keep their positions. It prints any state whose shade changed.

3. Write the site SVG:

   ```bash
   node tools/user-map/extract.js
   ```

4. If the state count changed, update `Press boxes in N states` in `index.html` and the map line in `llms.txt`. If a new Canadian province appears, add it to the caption under the map and to `llms.txt`.

5. Check the page locally, then ship through a pull request. `main` deploys straight to production.

## Rules

- **Placed:** US rows with a city and state.
- **Overrides:** rows with no city whose organization appears in the overrides file are placed at that city. The file maps `"<organization as in the CSV>": "City, ST"`. It lives on Drive, not here, because this repo is public.
- **Skipped:** non-US rows, rows with no email (blank or summary rows at the end of the sheet), admin accounts, duplicate accounts, and test signups with no city.
- **Dots:** radius is `4.2 × √users`.
- **State shading:** 1 to 2 users, 3 to 5, and 6 or more.
- **Projection:** d3 `geoAlbers` for the lower 48 (parallels 29.5 and 45.5, rotate 96) at scale 1275. It matches the original dots to within half a pixel.
- **Privacy:** keep user names, emails, and organizations out of commits and PRs. Name cities only.
