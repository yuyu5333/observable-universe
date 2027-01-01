# Lunar surface and orbit

The Moon uses three data products from the [CGI Moon Kit](https://science.nasa.gov/svs/cgi-moon-kit/) by NASA’s Scientific Visualization Studio. Credit goes to NASA Goddard, Ernie Wright (USRA), Noah Petro (NASA/GSFC), the LROC team at Arizona State University and the Lunar Orbiter Laser Altimeter team.

| Original | Source product | In the atlas |
| --- | --- | --- |
| [lroc_color_2k.jpg](https://assets.science.nasa.gov/content/dam/science/cds/svs/a000000/a004700/a004720/lroc_color_2k.jpg) | 2025 color mosaic, 2048 × 1024 | Equirectangular surface color |
| [ldem_3_8bit.jpg](https://assets.science.nasa.gov/content/dam/science/cds/svs/a000000/a004700/a004720/ldem_3_8bit.jpg) | 1024 × 512 display preview of the LOLA elevation grid | Relief shading from adjacent brightness differences |
| [ldem_16_uint.tif](https://assets.science.nasa.gov/content/dam/science/cds/svs/a000000/a004700/a004720/ldem_16_uint.tif) | 5760 × 2880 unsigned 16-bit grid at 16 samples per degree | Local relief and nearest-cell height around four landing sites |

All three maps center on zero longitude. NASA combined three LROC bands and adjusted the colors for display. Polar coverage includes lower-resolution albedo data from the laser altimeter. The atlas exaggerates the elevation gradients for visibility. This rendering does not measure crater depths.

The [mean Earth–Moon distance](https://science.nasa.gov/moon/facts/) is 384,400 km. The [sidereal orbital period](https://science.nasa.gov/wp-content/uploads/2024/01/62217main-moon-lithograph.pdf#page=2) is about 27.32 days and the [inclination to the ecliptic](https://ntrs.nasa.gov/api/citations/20080013552/downloads/20080013552.pdf#page=17) is about 5.1°. The orbit here is circular, with a chosen starting angle and a fixed direction to the Sun. Its clock shows elapsed model time. One rotation per orbit keeps the same hemisphere facing Earth. The model omits libration, precession and calendar ephemerides. Orbital spacing and the bodies are enlarged separately. The globe, illumination and shadows are rendered locally.

## Landing sites

| Landing | Latitude | East longitude | Nearest LOLA cell | Coordinate source |
| --- | ---: | ---: | ---: | --- |
| Apollo 11 | +0.67416° | +23.47314° | −1,915 m | [NASA landing sites](https://nssdc.gsfc.nasa.gov/planetary/lunar/lunar_sites.html) |
| Chang’e 4 | −45.4561° | +177.5885° | −5,931 m | [NASA lunar objects](https://nssdc.gsfc.nasa.gov/planetary/lunar/lunar_artifact_impacts.html) |
| Chang’e 6 | −41.6385° | −153.9852° | −5,255 m | [NASA Lunar Surface Data Book, p. 12](https://ntrs.nasa.gov/api/citations/20250002845/downloads/M2M-30044%20Lunar%20Surface%20Data%20Book%20Baseline_Final.pdf#page=12) |
| Blue Ghost | +18.5623° | +61.8103° | −3,649.5 m | [LROC landing site](https://www.lroc.im-ldi.com/images/1407) |

The marker follows the landing coordinates as the Moon turns. The illuminated starting angle helps reveal the local terrain. The spacecraft are smaller than a pixel. One north–south cell spans about 1.9 km. East–west spacing shrinks with the cosine of latitude. Heights describe the nearest grid cell relative to a sphere of radius 1,737.4 km. The globe uses a spherical silhouette and shades the terrain from local slopes.

Each 512 × 512 crop spans 32° in both coordinates. The JavaScript table stores its top-left column and row in the global grid and a Base64 payload of losslessly compressed 16-bit samples in row order. Both the local LOLA and LROC grids use a reversible two-dimensional difference predictor. [The encoder](pack.mjs) uses Rice codes for 64-sample blocks with a literal escape. [The decoder](../../src/moon/moon-packing.js) restores the original sample bits before any height conversion. Longitude wraps through 180° at Chang’e 4. The center cell has indices (256, 256), counting from zero. Subtract 20,000 from each unsigned value and divide by two for meters above the reference sphere. The online viewer loads each crop on demand and blends its shaded edges into the global preview.

## Reproduce the assets

The page carries a 256 × 128 brightness grid so the Moon shows surface detail while the full LROC mosaic loads. Each value represents the mean display luma of an 8 × 8 block, rounded to one of 16 levels between 110 and 245. The 16 KiB packed field uses the same projection as the full mosaic. The viewer applies the same simulated lighting, adds LOLA relief as soon as it is available, and replaces the preview with the color mosaic on arrival. Each failed file gets two automatic retries. After a longer outage, reconnecting or selecting the Moon again retries only missing files.

The checked-in grid needs no extra dependency to run or build the atlas. To regenerate it after changing the source, make the JPEG decoder `sharp` 0.34.5 available to Node and run `node catalog/moon/build-overview.mjs`. The script updates the inline field in `index.html`. It leaves the source JPEG unchanged.

Download the two original JPEGs above into a directory outside the public files. From the repository root run `node catalog/build-maps.mjs moon DIRECTORY`. The script checks both original SHA-256 digests, removes optional metadata and preserves the compressed scan data. The resulting filenames contain their first twelve digest characters. The normal page loads the maps on demand. The offline build embeds both files.

Download the original unsigned TIFF into the same directory. Run `node catalog/moon/build-relief.mjs DIRECTORY/ldem_16_uint.tif` to verify its SHA-256 digest and grid layout and extract the four windows without resampling. Run `node build.mjs --stamp` and `node test.mjs` after rebuilding. The offline build embeds all four tables.

## Earth above the Moon

For the small Earth in a lunar sky, the renderer reads five 180 × 90 display grids from a single lossless file. The [Earth sources](../earth/README.md) are the same as for the globe. The three daytime channels average 30 × 30 NASA Blue Marble pixels. The night layer averages 20 × 20 Black Marble red-channel pixels. The cloud layer uses a trapezoidal average of GFS opacity over each 2° cell. Its longitude starts at Greenwich. Lighting and the appearance of the disk are simulated. Magnifying the disk requests the original layers.

Run `node catalog/moon/build-earth.mjs` with the optional JPEG decoder described above. The script checks the three source digests and writes a new content-addressed field. Update the `lunar-earth` entry in `index.html` if the reviewed file changes.
