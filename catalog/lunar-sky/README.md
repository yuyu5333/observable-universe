# Lunar sky replays

Both events run offline. The model keeps the camera, terrain, Sun, Earth and clock in the same lunar coordinate system. The replay controls let you pause at an instant, change perspective, then explore on foot or in free flight.

| Address fragment | View |
| --- | --- |
| `#visit=earthrise` | Follow the Apollo 8 pass |
| `#visit=earthrise&t=306` | Compare the model with the original color frame |
| `#visit=lunar-eclipse&t=23755` | The first bright rays at Mare Crisium |
| `#visit=lunar-eclipse&t=13943&compare=1` | The Moon seen from Earth during the eclipse |
| `#visit=lunar-eclipse&t=13943&observer=-19.688399,-31.074527` | A different lunar observer at the same time |

The value of `t` is the number of seconds since the first sample of the event. Coordinates use latitude followed by east-positive longitude in degrees. A shared frame opens paused. Use **Space** to play, **R** to track Earth again after dragging and **V** to switch perspectives. **C** captures the current model locally as a PNG. The photograph itself opens separately.

## Earthrise on 24 December 1968

NASA’s [reconstruction of Earthrise](https://science.nasa.gov/svs/earthrise/) gives the color exposure at 16:39:06 UTC, near 11.2° S, 113.8° E and 110 km above the lunar reference sphere. The modeled orbit is a short retrograde arc anchored there. Its 119-minute period and 12° inclination follow the [Apollo 8 mission report](https://ntrs.nasa.gov/api/citations/19690027604/downloads/19690027604.pdf#page=5). The spherical track advances at constant angular speed with an approximate correction for lunar rotation. The camera follows Earth independently of the spacecraft roll. Both the track and the first visible sliver over the mountains are estimates.

[Bill Anders’s photograph AS08-14-2383](https://science.nasa.gov/resource/apollo-8s-iconic-earthrise/) is credited to NASA. The repository includes the [1920 px NASA file](https://images-assets.nasa.gov/image/as08-14-2383/as08-14-2383~large.jpg) unchanged. The moving view samples its Earth disk, centered at approximately (1086.5, 1029.5) with a radius of 146 px, and compensates for about 5.4° of image roll. The same image supplies the terrestrial appearance throughout the short pass. Mountains in the foreground occlude the disk according to the camera position. The photograph is available in full under **1968 photo**.

- The [SLDEM2015](https://pgda.gsfc.nasa.gov/products/54) surface combines Lunar Reconnaissance Orbiter laser altimetry with SELENE Terrain Camera data. Credit goes to the LOLA and SELENE teams and Barker et al. The strip covers 84–112° E and 5–17° S. Each output sample averages a 2 × 2 group from the 256 samples/degree product and rounds to meters. This yields a 3584 × 1536 field at about 237 m north to south. The packed PNG stores two byte planes of signed differences.
- The [LROC WAC Hapke product](https://data.lroc.im-ldi.com/lroc/view_rdr/WAC_HAPKE) provides 566 nm reflectance at 76 samples/degree over the same area. Credit goes to NASA, GSFC, Arizona State University and the LROC team. Values are quantized using a factor of 2550. The renderer uses the relative brightness of the terrain with simulated directional light and grain.
- Outside the strip, the viewer blends into [global LOLA terrain](../moon/README.md). When taking over the flight, the regional layer fades between 37 km and 12 km altitude and as the spacecraft leaves the area.

## Total lunar eclipse on 14 March 2025

The default surface camera is placed at [Blue Ghost’s LROC coordinates](https://www.lroc.im-ldi.com/images/1407), 18.5623° N and 61.8103° E, approximately 3650 m below the reference sphere. It sits about two meters above the ground. **Explore here** steps clear of the lander. The local [field map](../walk/README.md) uses a pre-landing stereo survey. The viewpoint and hardware layout are illustrative. See [Firefly’s observations](https://fireflyspace.com/news/blue-ghost-mission-1-live-updates/) for the mission photographs.

For each instant the model subtracts the observer’s three-dimensional position from the directions and ranges of Earth and Sun in the Moon-fixed frame. Apparent radii use the measured angular diameter of Earth and an adopted solar radius of 695,700 km. The covered fraction comes from overlapping circular disks. The time controls compute external and internal contacts separately for each observer.

**From Earth** uses a north-up projection of the [NASA LROC color mosaic](../moon/README.md) with a computed shadow. Tap the visible hemisphere to choose a different observer. The simulation calculates the shadow across the lunar surface in flight as well. A point on the Moon can be inside the umbra while the lunar disk still looks only partly eclipsed from Earth.

The spherical model omits Earth’s flattening and the atmosphere’s effective enlargement of the umbra. Compare the whole-disk timing with [NASA’s observing guide](https://science.nasa.gov/solar-system/moon/what-you-need-to-know-about-the-march-2025-total-lunar-eclipse/). Automated tests allow a few minutes of difference. The red arc, scattered light, color of the shadow, lens flare, star visibility and camera response are visual approximations. Use the model for exploration, not precision observation planning.

The [HYG v4 star catalog](../stars/source.md) supplies J2000 directions. The lunar pole and Earth direction from Horizons orient the field. Bright planets use their own ephemerides. The sky omits stellar proper motion and uses enhanced brightness.

## Reproduce the local data

The viewer and regular build use only bundled files. Keep the original scientific data in a directory outside the repository.

### Ephemerides

Use the [JPL Horizons API](https://ssd-api.jpl.nasa.gov/doc/horizons.html) with `format=json`. Supply the quoted string parameters described below. Consult the [observer table definitions](https://ssd.jpl.nasa.gov/horizons/manual.html) for units and conventions.

| Parameter | Value |
| --- | --- |
| EPHEM_TYPE | OBSERVER |
| CSV_FORMAT | YES |
| RANGE_UNITS | KM |
| ANG_FORMAT | DEG |
| EXTRA_PREC | YES |
| OBJ_DATA | NO |

| File prefix | START_TIME in UTC | STOP_TIME in UTC | Globe STEP_SIZE | Sky STEP_SIZE |
| --- | --- | --- | --- | --- |
| as8 | 1968-12-24 16:34:00 | 1968-12-24 16:43:00 | 18 | 3 |
| eclipse | 2025-03-14 02:00:00 | 2025-03-14 11:00:00 | 270 | 54 |

The integer step sizes specify the number of intervals. Save each JSON response as `<prefix>-<suffix>.json`. For example, `as8-moon.json` contains 19 globe samples 30 seconds apart. Separate sky files sample the pole and apparent planet positions.

| Suffix | COMMAND | CENTER | QUANTITIES | Step |
| --- | --- | --- | --- | --- |
| moon | 301 | 500@399 | 1,10,13,14,15,17,19,20,23,24 | Globe |
| earth | 399 | 500@301 | 1,10,13,14,15,17,19,20,23,24 | Globe |
| 301 | 301 | 500@399 | 1,32 | Sky |
| 10 | 10 | 500@301 | 1,20 | Sky |
| One file for each planet ID | 199, 299, 499, 599, 699, 799 or 899 | 500@301 | 1,9,13,20 | Sky |

The generated `positions.js` contains two arrays per event. Angles are degrees except angular diameters, which are arcseconds. Ranges are kilometers.

- `rows` holds the selenographic sub-Earth and subsolar longitude/latitude pairs, Earth range and angular diameter, Sun range, terrestrial sub-observer and subsolar longitude/latitude pairs, the illuminated percentage of Earth and its ICRF right ascension and declination.
- `sky` starts with the right ascension and declination of the lunar north pole and the Sun. Each planet then contributes right ascension, declination, apparent magnitude, angular diameter and range, in the ID order above. Longitudes and right ascensions interpolate across the wrap.

### Regional terrain

Use inclusive HTTP byte ranges. The build scripts check the combined input hashes. The elevation source is [SLDEM2015_256_60S_0S_000_120_FLOAT.IMG](https://imbrium.mit.edu/DATA/SLDEM2015/TILES/FLOAT_IMG/SLDEM2015_256_60S_0S_000_120_FLOAT.IMG). Find the two reflectance images in the [LROC WAC archive](https://pds.lroc.im-ldi.com/data/LRO-L-LROC-5-RDR-V1.0/LROLRC_2001/DATA/MDR/WAC_HAPKE/).

| Local file | Source | Bytes |
| --- | --- | --- |
| `rise-5.rows` | SLDEM2015 | 157286400–283115519 |
| `rise-9.rows` | SLDEM2015 | 283115520–408944639 |
| `rise-13.rows` | SLDEM2015 | 408944640–534773759 |
| `WAC-0450.rows` | WAC_HAPKE_566NM_E350S0450.IMG | 10424160–35376479 |
| `WAC-1350.rows` | WAC_HAPKE_566NM_E350S1350.IMG | 10424160–35376479 |

Run from the project root. `build-local.mjs` reads the 72 global LOLA regions to extract two exact windows covering the Apollo 8 orbit and the Blue Ghost region. Other observers request just the regions covering the ground around them. Unrestricted flight starts with the [global overview](../walk/README.md) and refines the terrain nearby.

Earthrise starts with a compact field made from 4 × 4 block averages of the detailed sources. It contains 32 elevation samples and 19 albedo samples per degree near the horizon, with four LOLA samples per degree along the orbit. Select **HD** to request the original fields at 128, 76 and 16 samples per degree. The player upgrades automatically on larger screens unless the browser signals a preference to save data. A link with `&hd=1` requests the detailed fields on any screen.

```sh
node catalog/lunar-sky/build-positions.mjs "$DATA_DIR"
node catalog/lunar-sky/build-horizon.mjs "$DATA_DIR"
node catalog/lunar-sky/build-albedo.mjs "$DATA_DIR"
node catalog/lunar-sky/build-local.mjs
node catalog/lunar-sky/build-preview.mjs
node build.mjs --stamp
node test.mjs
```

If a regenerated image digest changes, review its dimensions and registration, then update the corresponding `data-map` path in `index.html` before rebuilding.
