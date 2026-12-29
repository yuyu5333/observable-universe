# Reading the Martian surface

Open [Mars](https://yuyu5333.github.io/observable-universe/#visit=mars) and switch layers without moving the camera. Tap a point to rotate it to the crosshair, or drag the globe beneath the crosshair. The readout comes from the topography grid even when the color mosaic is visible.

## Observations

**Viking.** The [USGS Astrogeology Science Center](https://astrogeology.usgs.gov/search/map/mars_viking_colorized_global_mosaic_232m) distributes a public-domain global mosaic based on Viking Orbiter images. NASA Ames applied artistic color to the Mars Digital Image Model 2.1. The atlas uses the published [1,024 × 512 overview](https://astrogeology.usgs.gov/ckan/dataset/7131d503-cdc9-45a5-8f83-5126c0fd397e/resource/6afad901-1caa-48a7-8b62-3911da0004c2/download/mars_viking_mdim21_clrmosaic_global_1024.jpg). Its effective sampling is about 21 km per pixel at the equator. The much finer resolution quoted for the full product does not apply to this overview. Longitude zero runs down the middle.

**Laser altimetry.** The [Mars Global Surveyor MOLA team](https://pds-geosciences.wustl.edu/missions/mgs/megdr.html) produced gridded elevations from Mars Orbiter Laser Altimeter measurements. The NASA Planetary Data System Geosciences Node distributes [MEGT90N000EB.IMG](https://pds-geosciences.wustl.edu/mgs/urn-nasa-pds-mgs_mola_topography_derived/meg016/megt90n000eb.img) and the [product label](https://pds-geosciences.wustl.edu/mgs/urn-nasa-pds-mgs_mola_topography_derived/meg016/megt90n000eb.lbl). This is version 2.0 of the map in dataset `MGS-M-MOLA-5-MEGDR-L3-V1.0`. The label defines elevation in meters relative to the Martian areoid, an equipotential reference surface. The native 5,760 × 2,880 grid starts at 0° east, runs eastward and proceeds from north to south.

## Derived quantities

The published product bins measurements and interpolates across gaps. The atlas averages each 2 × 2 group of 1/16° cells, rounds to whole meters and keeps 2,880 × 1,440 values. The resulting ⅛° spacing corresponds to about 7.4 km at the equator. East–west spacing shrinks toward the poles. Grid elevations range from −8,135 to +21,159 m. The precision of the stored integers does not imply meter-scale accuracy or spatial resolution.

The crosshair reads the cell containing the selected planetocentric latitude and east longitude. The three initial markers use geographic centers from the IAU / USGS Gazetteer of Planetary Nomenclature. Each value below describes one grid cell. A summit, rim or basin floor may lie elsewhere.

| Feature | Latitude | Longitude | Grid elevation |
| --- | ---: | ---: | ---: |
| [Olympus Mons](https://planetarynames.wr.usgs.gov/Feature/4453) | 18.40° N | 226.00° E | +20,245 m |
| [Valles Marineris](https://planetarynames.wr.usgs.gov/Feature/6288) | 13.74° S | 300.80° E | −4,266 m |
| [Hellas Planitia](https://planetarynames.wr.usgs.gov/Feature/2432) | 42.66° S | 70.00° E | −6,711 m |

## Display choices

**Elevation** interpolates the color scale in kilometers and adds hill shading when **Simulated structures** is on. Disable that layer for flat colors. **Relief** combines the mosaic with exaggerated slopes, model sunlight and atmospheric haze. The globe remains spherical. The model advances one [Martian solar day](https://science.nasa.gov/mars/facts/) in 24 seconds. Season, initial phase, illumination and orbital position are illustrative. **Viking** displays the colorized overview without additional lighting.

The lossless PNG transports numerical data. Each row starts with an absolute height followed by signed differences along longitude. The upper half of the PNG stores the low bytes and the lower half stores the high bytes. The readout uses the reconstructed signed grid. The GPU texture also encodes bounded finite differences for shading. It never supplies the numerical readout.

## Rebuild

Place the linked files `mars_viking_mdim21_clrmosaic_global_1024.jpg` and `megt90n000eb.img` in a local input directory. From the repository root, run the following commands with Node.js.

```sh
node catalog/build-maps.mjs mars path/to/originals
node catalog/mars/build-mola.mjs path/to/originals
node test.mjs
```

The builders verify the SHA-256 digests of the original files. The mosaic keeps the original JPEG image samples. The terrain builder writes a single-channel PNG with no optional metadata. The atlas checks the dimensions, grid values, registration and several known locations.
