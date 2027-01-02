# Lunar atlas

The 9,089 named points come from the [IAU / USGS Gazetteer of Planetary Nomenclature](https://planetarynames.wr.usgs.gov/Page/MOON/target). The static extract includes only records marked **Adopted by IAU**. Each selection links to the original entry by its feature ID. The Gazetteer [GIS downloads](https://planetarynames.wr.usgs.gov/GIS_Downloads) provide the source center points. Names can change between releases.

The data table contains the feature ID, adopted name, feature code, latitude, east longitude and diameter in kilometers. Longitudes use the range from −180° to 180°. A missing or zero diameter becomes null. The displayed decimal places give the atlas coordinates. They do not imply landing accuracy. Some broad features have irregular outlines, and a named landing site can be hundreds of meters from the modeled vehicle. The English search aliases help locate a few Latin names.

## Flight and terrain

The global chart uses an equirectangular projection centered at 90° E. Zooming opens an azimuthal equidistant chart. Ranges and headings follow great circles on a sphere with radius 1,737.4 km. The elevation section traces the great circle through the target tangent to east at its center. Move over the profile to sample it. An ≈ mark indicates an interpolated value from the [overview](../walk/README.md). All readings exclude procedural rocks and small craters.

**Circle feature** moves a camera around a small circle at a fixed surface distance from the target. The altitude follows a reference sphere with a minimum ground clearance. The camera path, speed and sunlight are simulated. Small features can be narrower than the terrain spacing. The name marks the registered center even when the relief cannot resolve the feature. Select **Land at target** to descend, or **Take control** to fly freely.

## Rebuild

Extract `MOON_nomenclature_center_pts.dbf` from the [Moon center points archive](https://asc-planetarynames-data.s3.us-west-2.amazonaws.com/MOON_nomenclature_center_pts.zip). The DBF used here has SHA-256 `d0cfd290e6a86c5f42bf6eb1e25f86eace562611da16eebf04de03323587b639`. Keep the source file outside the project.

```sh
node catalog/lunar-places/build-places.mjs "$DATA_DIR/MOON_nomenclature_center_pts.dbf"
node build.mjs --stamp
node test.mjs
```

If the source has changed, review additions, retired entries and coordinate changes before updating the reference counts and checks.

## Local relief

Choose a result marked **HD** and press the **HD** button in the planner or in flight. Each region downloads separately. Turning the layer off and on compares the same location without downloading it again. **Retry HD** only retries that region. The separate **All sectors** button fills the 16-samples-per-degree global field. It does not select an HD region.

| Area | Elevation source | Horizontal spacing | Optional download |
| --- | --- | --- | --- |
| Tycho | [SLDEM2015](https://pgda.gsfc.nasa.gov/products/54) | 256 samples per degree | 990,176 bytes |
| Copernicus | [SLDEM2015](https://pgda.gsfc.nasa.gov/products/54) | 256 samples per degree | 804,495 bytes |
| South pole, including Shackleton | [Adjusted LOLA polar DEM](https://pgda.gsfc.nasa.gov/products/90) | 80 m projected cells | 896,375 bytes |

The two rectangular crops combine LOLA altimetry with Kaguya Terrain Camera stereo data. The latitude increment spans about 118 m. Longitude spacing contracts with latitude. The polar crop spans 122.88 km in a south polar stereographic projection. It uses the center 1,536 × 1,536 cells of the 7,600 × 7,600 raster. The positive vertical map axis points toward the prime meridian. The viewer rounds elevations to integer meters relative to the 1,737.4 km sphere. Sampling intervals and storage increments do not indicate positional or vertical accuracy.

Tycho and Copernicus also include a reduced [LROC WAC 566 nm reflectance product](https://data.lroc.im-ldi.com/lroc/view_rdr/WAC_HAPKE). Each 1/38° cell averages the contributing source pixels by area. The builder encodes reflectance multiplied by 2,040 and rounded to a byte. It stores row differences after the packed elevations. The pole has no regional reflectance layer.

The relief meets the underlying map across 72 cells at each edge. Hillshade contrast on the chart fades toward the perimeter without changing elevation readings. The flyover models the shadows of nearby ridges by scanning a reduced height grid in a tangent plane with a curvature correction. Shadow edges, camera exposure, surface texture and the Sun position are simulated. A dark patch in one view does not establish permanent shadow. Terrain outside the crop and small obstacles can affect actual visibility.

## Rebuild the relief

Save the following **inclusive** byte ranges under their listed file names in a folder outside the project. The sources are the [southern SLDEM tile](https://imbrium.mit.edu/DATA/SLDEM2015/TILES/FLOAT_IMG/SLDEM2015_256_60S_0S_240_360_FLOAT.IMG), the [northern SLDEM tile](https://imbrium.mit.edu/DATA/SLDEM2015/TILES/FLOAT_IMG/SLDEM2015_256_0N_60N_240_360_FLOAT.IMG), the [southern WAC product](https://pds.lroc.im-ldi.com/data/LRO-L-LROC-5-RDR-V1.0/LROLRC_2001/DATA/MDR/WAC_HAPKE/WAC_HAPKE_566NM_E350S3150.IMG), the [northern WAC product](https://pds.lroc.im-ldi.com/data/LRO-L-LROC-5-RDR-V1.0/LROLRC_2001/DATA/MDR/WAC_HAPKE/WAC_HAPKE_566NM_E350N3150.IMG) and the [polar BigTIFF](https://pgda.gsfc.nasa.gov/data/LOLA_20mpp/LDEM_80S_80MPP_ADJ.TIF).

| Input | Source | First byte | Last byte |
| --- | --- | ---: | ---: |
| `tycho-0.rows` | Southern SLDEM | 1266155520 | 1360527359 |
| `tycho-3.rows` | Southern SLDEM | 1360527360 | 1454899199 |
| `copernicus-0.rows` | Northern SLDEM | 1490288640 | 1584660479 |
| `copernicus-3.rows` | Northern SLDEM | 1584660480 | 1679032319 |
| `tycho-wac.rows` | Southern WAC | 85281120 | 94638239 |
| `copernicus-wac.rows` | Northern WAC | 120903840 | 130288319 |
| `polar-head.bin` | Polar BigTIFF | 0 | 65535 |
| `polar-5.tiles` | Polar BigTIFF | 101389654 | 104666538 |
| `polar-6.tiles` | Polar BigTIFF | 111078019 | 114342472 |
| `polar-7.tiles` | Polar BigTIFF | 120649654 | 124066105 |
| `polar-8.tiles` | Polar BigTIFF | 130369930 | 133731965 |
| `polar-9.tiles` | Polar BigTIFF | 139801797 | 142975419 |

Each SLDEM chunk contains 768 rows of little-endian float elevations in kilometers. The WAC ranges account for the different label lengths. The first TIFF directory lists the offsets and sizes of the full-resolution tiles in tags 324 and 325. Each polar strip spans tile columns 5–9 in its row. The builder checks the source hashes, projection grid dimensions and decoded range before writing the assets.

```sh
node catalog/lunar-places/build-relief.mjs "$DATA_DIR"
node build.mjs --stamp
node test.mjs
```

If updating a source, also review the file names and byte counts in `index.html`, the projection and image sizes in `src/moon/moon-insets.js` and the reference checks in `test.mjs`.

## Landing approaches

The four **62 s** flights cross the Earth–Moon system and end on foot. Altitude is measured above the modeled terrain. The trajectory, rate of travel and changing sunlight are illustrative. The geographic targets, height samples and lander models use different sources.

| Destination | SLDEM2015 crop, west and north edges | Regional bytes | NAC grid spacing | Approach bytes |
| --- | --- | ---: | ---: | ---: |
| Apollo 11 | 22.625° E, 1.25° N | 525,595 | 4 m | 166,112 |
| Chang’e 4 | 176.625° E, 44.5° S | 481,933 | 5 m | 150,524 |
| Chang’e 6 | 155° W, 40.875° S | 509,725 | 4 m | 150,770 |
| Blue Ghost | 61.125° E, 19.75° N | 545,270 | 4 m | 137,848 |

Each regional grid holds 1,024 × 1,024 native samples from [SLDEM2015](https://pgda.gsfc.nasa.gov/products/54) at 512 samples per degree. This combines LRO laser altimetry with Kaguya stereo measurements. The north–south interval is about 59 m and the east–west interval varies with latitude. Heights use 0.5 m increments relative to a 1,737.4 km reference radius. Storage precision and grid spacing describe the data format, not survey accuracy.

The viewer requests these two small files on approach to the selected site, unless the browser reports Data Saver. Direct surface visits use only the ordinary walking grids. A map or flight can also load a region with **HD**. When the wide stereo grid is absent, the guided flight can still use the local walking survey for the final few hundred meters. The regional elevation profile and the surface field map retain their respective scales. The approach grids affect flight rendering.

### Reproduce the heights

Use the little-endian floating-point files in the [NASA PDS SLDEM2015 archive](https://pds-geosciences.wustl.edu/lro/lro-l-lola-3-rdr-v1/lrolol_1xxx/data/sldem2015/tiles/float_img/). Each row contains 23,040 four-byte elevations in kilometers. The builder verifies SHA-256 before extracting the crop. Save full source files using the lowercase names below, or keep only the listed inclusive byte ranges under the short names. The Apollo 11 grid joins the last 640 northern rows to the first 384 southern rows. The other grids lie inside a single tile.

| Input | Original file | First byte | Last byte |
| --- | --- | ---: | ---: |
| `apollo-n.rows` | `sldem2015_512_00n_30n_000_045_float.img` | 1356595200 | 1415577599 |
| `apollo-s.rows` | `sldem2015_512_30s_00s_000_045_float.img` | 0 | 35389439 |
| `ce4.rows` | `sldem2015_512_60s_30s_135_180_float.img` | 684195840 | 778567679 |
| `ce6.rows` | `sldem2015_512_60s_30s_180_225_float.img` | 513146880 | 607518719 |
| `bg.rows` | `sldem2015_512_00n_30n_045_090_float.img` | 483655680 | 578027519 |

Run `node catalog/lunar-places/build-landings.mjs "$DATA_DIR"` to regenerate the regional grids. The [Moonwalk builder](../walk/README.md#rebuild-the-local-crops) produces the four NAC approach grids from the original LROC stereo products. Only the small, content-addressed files belong in the public viewer.
