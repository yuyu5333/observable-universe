# Nearby and bright stars

The offline file `star-data.js` contains 24,577 stellar entries adapted from the [HYG Database v4.0](https://github.com/astronexus/HYG-Database/tree/main/hyg/CURRENT) by [David Nash / Astronexus](https://github.com/astronexus). The source and the adapted star catalog are licensed under [Creative Commons Attribution–ShareAlike 4.0 International](https://creativecommons.org/licenses/by-sa/4.0/). See the [version-specific license notice](https://github.com/astronexus/HYG-Database/blob/main/hyg/version-info.md) and [field definitions](https://github.com/astronexus/HYG-Database/blob/main/hyg/README.md). Keep the attribution, license link and description of changes when redistributing this catalog. Share further adaptations of these data under the same or a compatible license.

## Lunar sky

A separate `moon-stars.js` file keeps the 6,922 rows with apparent magnitude at most 6.3 used by the lunar renderer. Each row stores right ascension, declination, the zero-based row number in `star-data.js`, visual magnitude and B−V. The subset shares the attribution and license above. Run `node catalog/stars/build-moon.mjs` after rebuilding the full catalog.

## Selection and limits

The extract excludes the Sun and the source's unknown or dubious distances (zero or at least 100,000 parsecs). It retains stars within 200 light-years of the Sun as well as stars of apparent visual magnitude 7 or brighter. These groups overlap. The sample favors nearby and intrinsically bright stars. Its density cannot be extrapolated to measure stellar populations across the Milky Way. Multiple-star components may share coordinates. Historical parallax estimates may differ from modern measurements.

The script exports `window.STARS`, a flat numeric array sorted by increasing distance. Each group of five numbers contains the following values in order.

1. Right ascension in degrees, converted from hours by multiplying by 15.
2. Declination in degrees. Both angles are equatorial coordinates at epoch and equinox J2000.0, rounded to five decimal places.
3. Heliocentric distance in light-years, converted with 3.261563777 light-years per parsec and rounded to three decimal places.
4. Apparent visual magnitude at the observer's original location.
5. B−V color index. A display default of 0.5 replaces the 935 missing values.

The displayed decimal precision reflects storage choices. It does not express measurement uncertainty.

## Selecting a star

Each string in `window.HYG_SOURCES` corresponds to the same row in `window.STARS`. The pipe-separated fields hold the HYG identifier, Hipparcos number, spectral type and proper name. An optional fifth field of `1` marks missing B−V. Empty strings preserve gaps in the source. The details panel shows missing colors as unavailable.

The nearby field includes 14,184 rows at or within 320 light-years. The camera and display brightness determine which points are visible. A glow around a bright star belongs to the same source. All 24,577 rows remain searchable by HYG identifier. Try `HYG 118720` or `Wolf 359`. The close view uses an enlarged, simulated photosphere. The catalog supplies no surface maps.

## Rebuild

Run `python3 build.py` in this directory with Python 3.8 or later. The standard-library script downloads the [compressed 13.64 MB source](https://raw.githubusercontent.com/astronexus/HYG-Database/main/hyg/CURRENT/hygdata_v40.csv.gz) into memory, verifies its SHA-256 digest and writes `star-data.js` next to the script. To rebuild entirely offline, run `python3 build.py /path/to/hygdata_v40.csv.gz` with a previously downloaded original archive.
