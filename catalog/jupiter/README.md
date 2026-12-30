# Jupiter and the Galilean moons

[Take the flight](https://yuyu5333.github.io/observable-universe/#flight=jupiter) ·
[Compare the Great Red Spot](https://yuyu5333.github.io/observable-universe/#visit=great-red-spot&map=compare) ·
[Watch the transit](https://yuyu5333.github.io/observable-universe/#visit=triple-transit&minute=7588) ·
[Explore Pwyll](https://yuyu5333.github.io/observable-universe/#visit=pwyll&mag=60)

Three sets of observations and calculations share one camera. The cloud map dates to 19 January 2015. The transit reconstructs the geometry of 24 January. The moons carry mosaics made from earlier spacecraft images. The atlas keeps the clouds fixed in Jupiter’s rotating frame. No weather evolution or live telemetry is implied.

## Hubble cloud maps

**Observed.** NASA/ESA Hubble, WFC3/UVIS, [Outer Planet Atmospheres Legacy (OPAL)](https://archive.stsci.edu/hlsp/opal), GO-13937, PI A. Simon, with M. Wong and G. Orton. The Space Telescope Science Institute archives the [OPAL maps at MAST](https://doi.org/10.17909/T9G593). The Association of Universities for Research in Astronomy operates the institute for NASA under contract NAS 5-26555.

[Cycle 22, rotation B](https://archive.stsci.edu/hlsp/opal/opal-jupiter-cycle-22) combines multiple exposures between 15:00 and 23:40 UT on 19 January 2015. See the [Hubble overview](https://science.nasa.gov/asset/hubble/jupiter-global-maps-from-hubbles-opal-program/) and [Simon et al. (2015)](https://assets.science.nasa.gov/content/dam/science/missions/hubble/releases/2015/10/STScI-01EVSR5BK5PGMSJZ8ANXFQ5TTG.pdf). The products include limb corrections and seam interpolation. Residual fringing can be visible at 889 nm.

**Derived.** The build averages complete 2 × 2 pixel blocks from each 3,600 × 1,800 v1 FITS map. It multiplies the mean by the [revised v2 calibration factor](https://archive.stsci.edu/hlsps/opal/cycle22/jupiter/hlsp_opal_hst_wfc3-uvis_jupiter-2015_all_v2_readme.txt) and rounds the dimensionless reflectance factor I/F to the nearest 0.001. Each 0.2° cell retains one number per band. The probe reads those numbers before shading or display adjustments.

| Filter | I/F multiplier | Display | Sample near the Great Red Spot |
| --- | ---: | --- | ---: |
| F631N | 0.00535 | Red | 0.813 |
| F502N | 0.00499 | Green | 0.526 |
| F395N | 0.00475 | Blue | 0.236 |
| FQ889N | 0.00153 | Methane absorption band | 0.167 |

The bookmark uses 22.4° S planetographic latitude and 127.5° W System III longitude. The latitude follows the 2015 study and the longitude centers the red contrast in this mosaic. This is a navigation aid for that epoch. The three-band composite enhances contrast. At [889 nm](https://science.nasa.gov/photojournal/jupiter-clouds-in-depth/) high clouds and haze can appear bright. Brightness alone cannot give a cloud height or a methane concentration.

The PNG is a data container. Four 1,800 × 900 arrays run north to south in table order, with west longitude decreasing from 360° to 0°. Rows 51–848 in each band contain 1,436,400 samples. Beyond ±79.8°, the viewer infers the display colors from nearby mapped latitudes. Both the enhanced color and 889 nm views use this extension, with or without simulated light. The calibrated arrays stay empty there and the probe reports **No coverage**. Each row begins with a predictor of zero. The left half holds the low bytes of signed 16-bit differences from the preceding cell and the right half holds the high bytes. The 112 × 112 flight thumbnail uses the same visible bands, with illustrative lighting.

**Simulated.** The free globe view uses a [9.925-hour rotation and equatorial and polar radii of 71,492 and 66,854 km](https://nssdc.gsfc.nasa.gov/planetary/factsheet/jupiterfact.html). Its starting orientation and sunlight are illustrative. The orbital view has a separate date clock.

## Orbits and shadows

**Derived.** [NASA/JPL Horizons](https://ssd.jpl.nasa.gov/horizons/) supplies six hourly series from 18 January 2015 at 22:00 UT through 5 February at 02:00 UT. The [API](https://ssd-api.jpl.nasa.gov/doc/horizons.html) links below specify the complete queries. The observer table gives Jupiter as seen from Earth’s center, quantities 14, 15, 21 and 32. The other five tables give geometric ICRF position and velocity vectors for the Sun and moons relative to Jupiter, in km and km/s.

The clock shows light arrival at Earth. The builder subtracts the one-way light time to Jupiter and uses cubic Hermite interpolation of position and velocity at emission. It converts planetographic latitudes to planetocentric latitudes with the squared polar-to-equatorial radius ratio. The local basis uses Jupiter’s north pole and the projected direction to the Sun.

Each row of [horizons.js](horizons.js) holds 17 numbers in this order.

1. Unwrapped subsolar System III west longitude, planetocentric solar latitude, signed difference between subsolar and subobserver west longitudes, and planetocentric observer latitude, all in degrees.
2. Jupiter–Sun distance in km.
3. The positions of Io, Europa, Ganymede and Callisto in km, each in the order east at the subsolar meridian, north, equatorial noon.

The 411 rows include an extra hour at each end of the 17-day interval. The viewer interpolates four neighboring rows. [The tests](../../test.mjs) compare independent Horizons vectors at 06:28, 06:49 and 07:10 UT on 24 January. The largest position difference at those checks is under 6 km. This only checks interpolation and rounding at the sampled times.

**Simulated.** The orbit curves span about one revolution. **True sizes** restores the actual radius ratios in the wide view. The transit always uses those ratios. A ray away from the Sun locates each shadow center on the oblate globe. The shadow count includes any centers on the far side. Penumbras use the overlap of the projected satellite and a uniformly bright Sun with a [nominal radius of 695,700 km](https://www.iau.org/static/resolutions/IAU2015_English.pdf#page=7). The residual light and contrast are illustrative.

Compare the [06:28 UT](https://science.nasa.gov/asset/hubble/jupiter-moon-transit-january-24-2015-0628-ut/) and [07:10 UT](https://science.nasa.gov/asset/hubble/jupiter-moon-transit-january-24-2015-0710-ut/) Hubble images. The orthographic view neglects Hubble’s displacement from Earth’s center, differential light travel times across the system and the motion of clouds over five days. Use it for the sequence of events. Exact contact times require a more detailed model.

## Four moons

**Observed.** The USGS Astrogeology Science Center published these global mosaics of NASA Galileo and Voyager imaging. Io uses Galileo violet, green and near-infrared images in false color. The spacecraft images have different resolutions, lighting and viewing angles. The landmarks follow the IAU Gazetteer of Planetary Nomenclature hosted by USGS.

| USGS product | Overview | Original GeoTIFF | Gazetteer | Feature center |
| --- | --- | --- | --- | --- |
| [Io](https://astrogeology.usgs.gov/search/map/io_galileo_ssi_global_color_merge_mosaic_1km) | [io.jpg](https://astrogeology.usgs.gov/ckan/dataset/0fc15885-24ee-4d9d-9666-11de0667c10c/resource/73d4c1f7-8c07-4b28-90ea-f47f7531c5ca/download/full.jpg) | [io.tif](https://planetarymaps.usgs.gov/mosaic/Io_Galileo_SSI_Global_Mosaic_ClrMerge_1km.tif) | [Pele](https://planetarynames.wr.usgs.gov/Feature/4638) | 18.71° S, 255.28° W |
| [Europa](https://astrogeology.usgs.gov/search/map/europa_voyager_galileo_ssi_global_mosaic_500m) | [europa.jpg](https://astrogeology.usgs.gov/ckan/dataset/4080036f-afc5-422e-abe9-1c0c8e4f98ea/resource/3647e7b3-425e-4dcf-951b-cc4a22fb0129/download/europa_voyager_galileossi_global_mosaic_500m_1024.jpg) | [europa.tif](https://planetarymaps.usgs.gov/mosaic/Europa_Voyager_GalileoSSI_global_mosaic_500m.tif) | [Pwyll](https://planetarynames.wr.usgs.gov/Feature/4878) | 25.2° S, 271.4° W |
| [Ganymede](https://astrogeology.usgs.gov/search/map/ganymede_voyager_galileo_ssi_color_global_mosaic_1_4km) | [ganymede.jpg](https://astrogeology.usgs.gov/ckan/dataset/e1422336-3291-4b65-b903-c942d53de073/resource/eb32abd7-fee2-47d1-9f96-9d7d8824cc3a/download/ganymede_voyager_galileossi_global_clrmosaic_1024.jpg) | [ganymede.tif](https://planetarymaps.usgs.gov/mosaic/Ganymede_Voyager_GalileoSSI_Global_ClrMosaic_1435m.tif) | [Galileo Regio](https://planetarynames.wr.usgs.gov/Feature/2076) | 45° N, 127° W |
| [Callisto](https://astrogeology.usgs.gov/search/map/callisto_galileo_voyager_global_mosaic_1km) | [callisto.jpg](https://astrogeology.usgs.gov/ckan/dataset/a80abd68-7ed9-440e-829a-76376779164f/resource/ac628525-cb1c-4742-928b-5a0a60f372cd/download/callisto_voyager_galileossi_global_mosaic_1024.jpg) | [callisto.tif](https://planetarymaps.usgs.gov/mosaic/Callisto_Voyager_GalileoSSI_global_mosaic_1km.tif) | [Valhalla](https://planetarynames.wr.usgs.gov/Feature/6284) | 14.7° N, 56° W |

**Derived.** Each moon has a 1,024 × 512 overview. Only the selected moon needs a larger 3,072 × 1,536 image. Narrow displays reduce its working width to 2,048. Io’s map centers on 0° W. The other three maps start at 360° W. The [polar coverage mask](coverage.js) comes from the GeoTIFF no-data flag. In the outer sixth at either end of each map, a 3,072-wide display pixel is flagged if at least half of its source pixels have zero in every channel. Mixed pixels next to those gaps are included to limit dark fringes. A reduced overview flags cells that overlap these runs. The source mosaics can still contain seams, shadows and areas without fine detail.

**Inferred color.** For both Jupiter and its moons, the renderer projects nearby mapped colors onto a small polar disk and interpolates across gaps at progressively finer resolutions. This keeps the two sides of the longitude seam together. It changes only missing display colors. A label identifies inferred regions as they cross the center of the view. The original mosaics, close-ups and spectral measurements stay unchanged.

Three close-ups use 1,024 × 1,024 windows copied from the source GeoTIFFs without resampling. The projection uses the file’s pixel scale, tie point, reference radius and central meridian. The viewer blends the outer 10% of the window into the global mosaic. Grid spacing describes the projected map. The original spacecraft frames can resolve much less detail.

| Window | First column, row (zero-based) | Grid spacing | Example zoom |
| --- | --- | ---: | ---: |
| Pwyll | 4320, 5770 | 500 m | 16.5× |
| Galileo Regio | 6944, 928 | 1.436 km | 10.5× |
| Valhalla | 12271, 2654 | 1 km | 13.25× |

**Simulated.** Each spherical moon turns its prime meridian toward Jupiter. The model omits libration. **Light** adds a day–night boundary over the illumination already present in the mosaic. [NASA’s satellite tables](https://nssdc.gsfc.nasa.gov/planetary/factsheet/joviansatfact.html) provide the mean radii and orbital elements. For surface distance `d`, mean radius `r` and apparent radius `R` in pixels, the scale bar spans `2 R sin(d / (2 r))` pixels. This is a great-circle distance across two points equally far from the view center.

## Inside Pwyll

**Observed.** On 20 February 1997 the Galileo Solid State Imaging camera photographed [Pwyll during orbit 6](https://science.nasa.gov/photojournal/pj-pwyll-crater-on-europa-2/). The atlas uses the clear-filter USGS sequence mosaic `E6ESCRATER01` from NASA Galileo imagery. The [USGS collection](https://stac.astrogeology.usgs.gov/api/collections/galileo_usgs_photogrammetrically_controlled_mosaics) identifies NASA and USGS as providers and marks these mosaics CC0-1.0. See the [control network and processing notes](https://stac.astrogeology.usgs.gov/docs/data/jupiter/europa/galileo_sequence_mosaics/) and [Bland et al. (2021)](https://doi.org/10.1029/2021EA001935).

**Derived.** The [ISIS label](https://astrogeo-ard.s3-us-west-2.amazonaws.com/jupiter/europa/galileo_voyager/usgs_controlled_mosaics/E6ESCRATER01/E6ESCRATER01_GalileoSSI_Equi.isis.lbl) specifies an equirectangular grid, east-positive longitude, central meridian 180°, zero standard parallel and a radius of 1,560,800 m. The upper left corner is at (−2,605,372, −619,036) m. Each cell is 242 m on the projection. The 1,158 × 450 grid contains 445,060 valid samples. The builder maps values from 0.06 through 0.42 linearly to codes 1–255, clipping the tails and reserving 0 for gaps. This preserves the spatial sampling. The display intensities are unsuitable for quantitative photometry.

The strip fades in as magnification increases from 4.25× to 13.25×. Only its outer 12 valid pixels fade into the wider map at high zoom. The two mosaics have different lighting and geographic control. We preserve their original coordinates, so small offsets are visible. The arcs mark the gazetteer location. They do not measure the rim. Compare [orbit 6](https://yuyu5333.github.io/observable-universe/#visit=pwyll&mag=60) with [the same field without E6](https://yuyu5333.github.io/observable-universe/#visit=pwyll&mag=60&pass=0).

If the observation has not loaded by the final descent, the flight holds above the wider map. Choose **Close-up** when the observation arrives or rewind to Pwyll to retry the descent.

## Rebuild the data

The checked-in assets work offline. To rebuild them, save each linked input under the name shown in one working directory outside the repository. Include all eight image files from the moon table and [E6ESCRATER01_GalileoSSI_Equi.tif](https://astrogeo-ard.s3-us-west-2.amazonaws.com/jupiter/europa/galileo_voyager/usgs_controlled_mosaics/E6ESCRATER01/E6ESCRATER01_GalileoSSI_Equi.tif).

**OPAL FITS**

[b395.fits](https://archive.stsci.edu/hlsps/opal/cycle22/jupiter/hlsp_opal_hst_wfc3-uvis_jupiter-2015b_f395n_v1_globalmap.fits) ·
[b502.fits](https://archive.stsci.edu/hlsps/opal/cycle22/jupiter/hlsp_opal_hst_wfc3-uvis_jupiter-2015b_f502n_v1_globalmap.fits) ·
[b889.fits](https://archive.stsci.edu/hlsps/opal/cycle22/jupiter/hlsp_opal_hst_wfc3-uvis_jupiter-2015b_fq889n_v1_globalmap.fits) ·
[b631.fits](https://archive.stsci.edu/hlsps/opal/cycle22/jupiter/hlsp_opal_hst_wfc3-uvis_jupiter-2015b_f631n_v1_globalmap.fits)

**Horizons JSON**

[observerICRF.json](https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=%27599%27&MAKE_EPHEM=%27YES%27&OBJ_DATA=%27NO%27&START_TIME=%272015-01-18%2022%3A00%27&STOP_TIME=%272015-02-05%2002%3A00%27&STEP_SIZE=%271h%27&TIME_TYPE=%27UT%27&REF_SYSTEM=%27ICRF%27&CSV_FORMAT=%27YES%27&CENTER=%27500%40399%27&EPHEM_TYPE=%27OBSERVER%27&QUANTITIES=%2714%2C15%2C21%2C32%27&EXTRA_PREC=%27YES%27) ·
[sunICRF.json](https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=%2710%27&MAKE_EPHEM=%27YES%27&OBJ_DATA=%27NO%27&START_TIME=%272015-01-18%2022%3A00%27&STOP_TIME=%272015-02-05%2002%3A00%27&STEP_SIZE=%271h%27&TIME_TYPE=%27UT%27&REF_SYSTEM=%27ICRF%27&CSV_FORMAT=%27YES%27&CENTER=%27500%40599%27&EPHEM_TYPE=%27VECTORS%27&REF_PLANE=%27FRAME%27&VEC_CORR=%27NONE%27&OUT_UNITS=%27KM-S%27&VEC_TABLE=%272%27&VEC_LABELS=%27NO%27) ·
[ioICRF.json](https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=%27501%27&MAKE_EPHEM=%27YES%27&OBJ_DATA=%27NO%27&START_TIME=%272015-01-18%2022%3A00%27&STOP_TIME=%272015-02-05%2002%3A00%27&STEP_SIZE=%271h%27&TIME_TYPE=%27UT%27&REF_SYSTEM=%27ICRF%27&CSV_FORMAT=%27YES%27&CENTER=%27500%40599%27&EPHEM_TYPE=%27VECTORS%27&REF_PLANE=%27FRAME%27&VEC_CORR=%27NONE%27&OUT_UNITS=%27KM-S%27&VEC_TABLE=%272%27&VEC_LABELS=%27NO%27) ·
[europaICRF.json](https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=%27502%27&MAKE_EPHEM=%27YES%27&OBJ_DATA=%27NO%27&START_TIME=%272015-01-18%2022%3A00%27&STOP_TIME=%272015-02-05%2002%3A00%27&STEP_SIZE=%271h%27&TIME_TYPE=%27UT%27&REF_SYSTEM=%27ICRF%27&CSV_FORMAT=%27YES%27&CENTER=%27500%40599%27&EPHEM_TYPE=%27VECTORS%27&REF_PLANE=%27FRAME%27&VEC_CORR=%27NONE%27&OUT_UNITS=%27KM-S%27&VEC_TABLE=%272%27&VEC_LABELS=%27NO%27) ·
[ganymedeICRF.json](https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=%27503%27&MAKE_EPHEM=%27YES%27&OBJ_DATA=%27NO%27&START_TIME=%272015-01-18%2022%3A00%27&STOP_TIME=%272015-02-05%2002%3A00%27&STEP_SIZE=%271h%27&TIME_TYPE=%27UT%27&REF_SYSTEM=%27ICRF%27&CSV_FORMAT=%27YES%27&CENTER=%27500%40599%27&EPHEM_TYPE=%27VECTORS%27&REF_PLANE=%27FRAME%27&VEC_CORR=%27NONE%27&OUT_UNITS=%27KM-S%27&VEC_TABLE=%272%27&VEC_LABELS=%27NO%27) ·
[callistoICRF.json](https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=%27504%27&MAKE_EPHEM=%27YES%27&OBJ_DATA=%27NO%27&START_TIME=%272015-01-18%2022%3A00%27&STOP_TIME=%272015-02-05%2002%3A00%27&STEP_SIZE=%271h%27&TIME_TYPE=%27UT%27&REF_SYSTEM=%27ICRF%27&CSV_FORMAT=%27YES%27&CENTER=%27500%40599%27&EPHEM_TYPE=%27VECTORS%27&REF_PLANE=%27FRAME%27&VEC_CORR=%27NONE%27&OUT_UNITS=%27KM-S%27&VEC_TABLE=%272%27&VEC_LABELS=%27NO%27)

From the project root, set `INPUT` to that directory. These commands use Node.js 20 and the macOS `sips` 316 JPEG encoder. The encoder version matters for byte-for-byte matches.

```sh
node catalog/jupiter/build-opal.mjs "$INPUT"
node catalog/jupiter/build-horizons.mjs "$INPUT"
node catalog/jupiter/build-sites.mjs "$INPUT"
node catalog/jupiter/build-europa.mjs "$INPUT"
for name in io europa ganymede callisto
do
  sips --resampleHeightWidth 1536 3072 --setProperty format jpeg \
    --setProperty formatOptions 88 "$INPUT/$name.tif" \
    --out "$INPUT/$name-rebinned.jpg"
done
node catalog/build-maps.mjs jupiter "$INPUT"
node build.mjs --stamp
node test.mjs
node build.mjs
```

The builders check the FITS files, the numerical Horizons rows, the E6 observation and four global GeoTIFFs and the JPEG inputs against pinned SHA-256 digests. The Io GeoTIFF digest is `524dcabd247c889a4e7c2a1bfd9e5fcc545c6a039b2c765da9b741befdfd00bd`. A future ephemeris solution or a different image encoder can change the results. Check any difference against the source before updating the expected digests or the asset names. The JPEG pass drops optional metadata and trailing bytes. Only the derived files ship with the viewer.
