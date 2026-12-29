# Earth by day and night

The terrestrial close-up combines maps from different years. The **Surface** and **Night lights** controls separate the two satellite composites. Neither the combined globe nor its clock represents current conditions.

## Satellite composites

| Layer | Global grid | Source and credit |
| --- | --- | --- |
| Surface | 5,400 × 2,700, July 2004 | [Blue Marble: Next Generation with Topography](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography/) by Reto Stöckli, NASA Earth Observatory / Goddard. [Source JPEG](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-topography/july/world.topo.200407.3x5400x2700.jpg) |
| Night lights | 3,600 × 1,800, 2016 | [Black Marble, 2016 grayscale](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/) by Joshua Stevens, NASA Earth Observatory, using Suomi NPP VIIRS data from Miguel Román, NASA Goddard. [Source JPEG](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144897/BlackMarble_2016_01deg_gray.jpg) |

Both use north-up, east-positive geographic coordinates with the antimeridian at the edges. The bundled JPEGs keep the original compressed image samples. Optional metadata is removed. See [NASA’s media guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/).

The daytime mosaic already includes relief shading. The atlas adds ocean tint, an approximate reflection mask from the color channels and a blue atmospheric rim. Night lights are shown in warm false color with enhanced contrast. Brightness on screen is qualitative. The display adds a small glow around clusters of lights. A signal need not be a city.

## Model clouds

The [NOAA Global Forecast System](https://registry.opendata.aws/noaa-gfs-bdp-pds/) at 00:00 UTC on 15 July 2024 provides two three-hour **forecast** fields valid at 03:00 UTC. This is a single historical forecast. The cloud pattern stays fixed to the rotating Earth. The rendering is an adaptation of NOAA data and does not imply agency endorsement.

The [archive inventory](https://noaa-gfs-bdp-pds.s3.amazonaws.com/gfs.20240715/00/atmos/gfs.t00z.pgrb2.0p25.f003.idx) identifies [instantaneous fields](https://www.nco.ncep.noaa.gov/pmb/products/gfs/gfs.t00z.pgrb2.0p25.f003.shtml) on a 1,440 × 721 grid with a quarter-degree spacing. Column zero is Greenwich. The first and last rows are the poles. Use the native grid to avoid a half-cell registration error when sampling the two NASA mosaics.

| Record | Quantity | Byte range (inclusive) |
| --- | --- | --- |
| 627 | CWAT, column cloud water in kg/m² | 439598054–440590640 |
| 636 | TCDC, total cloud cover in percent | 446044773–446860266 |

The builder unpacks [GRIB2 template 5.3](https://www.nco.ncep.noaa.gov/pmb/docs/grib2/grib2_doc/grib2_temp5-3.shtml) and restores second differences. For cover fraction `f` and water `w`, the illustrative opacity is `f × sqrt(w / (w + 0.19 f))` for positive water and zero otherwise. The coefficient 0.19 kg/m² is a display choice. It lets thin clouds transmit more light than thick ones at the same coverage. The one-channel PNG stores this quantity rounded to the nearest 1/255. The shader adds approximate light and cloud shadows, with an exaggerated separation from the surface. No measured cloud heights are implied.

## Motion and lighting

[Earth’s axial tilt](https://science.nasa.gov/earth/facts/) is approximately 23.4°. Since the Sun is stationary in this local frame, the model makes one eastward turn per 24-hour solar day. Day mode runs a day in 30 seconds. Orbit mode runs one 27.32-day lunar orbit in 24 seconds. Both share a clock. The zero meridian at the start, the seasonal orientation, lighting, lunar orbit and sizes are illustrative. The phase in a link is a fraction of a lunar orbit, with full laps retained for Earth’s rotation.

## Rebuild the data

Use an empty directory for the four inputs outside the public files. The checksums in the builders pin the exact upstream files. No network requests are required at runtime beyond the atlas’s own static files.

```sh
curl -fSLO 'https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-topography/july/world.topo.200407.3x5400x2700.jpg'
curl -fSLO 'https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144897/BlackMarble_2016_01deg_gray.jpg'
archive='https://noaa-gfs-bdp-pds.s3.amazonaws.com/gfs.20240715/00/atmos/gfs.t00z.pgrb2.0p25.f003'
curl -fsS --range 439598054-440590640 --max-filesize 992587 "$archive" -o cwat.grb2
curl -fsS --range 446044773-446860266 --max-filesize 815494 "$archive" -o tcdc.grb2
```

From the repository root, use Node.js 20.15 or newer and replace `DIRECTORY` with the directory containing those four files.

```sh
node catalog/build-maps.mjs earth DIRECTORY
node catalog/earth/build-cover.mjs DIRECTORY
node test.mjs
node build.mjs
```

The numeric grid hash covers the uncompressed samples including a zero PNG filter byte per row. A different compression library may produce a different PNG filename while preserving this hash.
