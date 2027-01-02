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

## Looking back from Proxima b

The sky uses the same adapted HYG catalog and license credited above. We convert each stellar direction and distance into a Cartesian vector at the Sun, subtract the adopted vector to Proxima and recompute apparent magnitude with the distance modulus. We omit Proxima itself from the background and draw its disk separately. The apparent visual magnitude of the Sun is about +0.38 using [Willmer’s absolute magnitude of +4.81](https://arxiv.org/abs/1804.07788) and an observer distance of about 4.25 light-years. The original selection limits still apply. This fixed-epoch view omits proper motion, travel time, variability and the observer’s small orbital offset.

The planet is a radial-velocity detection. The [NIRPS fit](https://arxiv.org/pdf/2507.21751#page=14) gives an 11.18465-day period, 0.04848 au semimajor axis and a minimum mass of 1.055 Earth masses. With a [PHOENIX radius fit of 0.162 solar radii](https://arxiv.org/abs/2610.33373), the host spans about 1.78° at that distance. The modeled disk uses twice the arcsine of stellar radius divided by orbital distance. See the [NASA exoplanet entry](https://science.nasa.gov/exoplanet-catalog/proxima-centauri-b/) for a separate catalog assessment.

**Scenario.** We assume a circular orbit, synchronous rotation, zero axial tilt, Earth’s radius and Earth’s surface gravity. We place the star over latitude 0°, longitude 0° and rotate the background sky so that the Sun is over 5° S, 158° E. This is one possible snapshot with an arbitrary orbital phase and pole. The map shows modeled illumination, with no surveyed coastlines. Terrain, atmosphere, ice, reflections, aurora and colors are imagined. The existence and properties of a solid surface or an atmosphere are uncertain.

**Illustrated night sky.** Three folded sheets rise roughly 80 to 280 km above the assumed sphere. Their locations, colors, brightness and two-minute motion cycle are artistic choices. The WebGL view uses the same angular light field for the sky, the ice and the helmet. The software view uses simpler sky strokes. Neither representation implies a measured atmosphere, a magnetic field or a detection of aurora on Proxima b.

**From orbit to the ground.** The camera moves along the radius through the selected point. The globe and upper flight share a perspective projection and globe texture. A local terrain mesh takes over near the surface. Features in the orbital texture and individual ridges are illustrative at different scales. On a steep slope the arrival camera looks for an opening without changing the coordinates. The return flight centers the current ground position. The path and time scale are artistic choices.

**Light near the terminator.** The model weights direct ground lighting by the fraction of a uniformly bright stellar disk above the local horizontal. Sky fill and the helmet light remain separate. The visible horizon dips as the observer climbs. A sample of the terrain toward the star approximates ridge shadows near the observer. This simplified light model omits refraction and limb darkening.

**Flare.** [Howard and colleagues](https://arxiv.org/pdf/1804.02001#page=2) report a two-minute measurement about 38 times the quiescent g′ flux on 18 March 2016. The estimated peak was about 68 times the quiescent flux. The optional ten-second response is a smooth visual illustration with compressed brightness. It does not reproduce the measured light curve or predict conditions on the planet.

**Flight from the Milky Way.** The guide uses an illustrated galactic disk before entering the local star field. The camera follows a compressed curve with a small detour past the Sun. For each catalog star, the guide transforms its position into the same coordinates used on the surface. At camera distance `D` from a star with catalog distance `d` and magnitude `m`, its modeled magnitude is `m + 5 log10(D/d)`. We omit the HYG entry for Proxima when drawing the background to avoid duplicating the foreground star. We show the dwarf and planet at their angular sizes once resolved. The glow, aiming rings and unresolved points are visibility aids. The spots, glowing loops and changes in stellar activity are procedural. This is a fixed-epoch view with time compressed for exploration. It does not model propulsion, relativistic effects or travel times.

**Opening sky.** The optional interstellar bundle includes a second extract of the same HYG data under CC BY-SA 4.0. It retains all five original numeric columns for 1,193 rows brighter than or equal to visual magnitude 4.75 or closer than nine light-years to the Sun. The build derives this subset from `star-data.js`. The remaining stars fade in when the full catalog arrives.
