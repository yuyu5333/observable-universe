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

**Orbital descent.** The camera starts at the scale and orientation of the selected globe layer. The orthographic map gradually gives way to a perspective view as the camera moves toward the selected coordinates. **Orbital light** holds the simulated solar direction fixed relative to Mars. The sky, shadows, dust, night colors and time-compressed approach are illustrative. The clock represents a chosen lighting scenario and has no UTC correspondence. The optional Jezero flight ends beside the sol 13 rover position. It does not reconstruct the spacecraft’s entry trajectory.

The lossless PNG transports numerical data. Each row starts with an absolute height followed by signed differences along longitude. The upper half of the PNG stores the low bytes and the lower half stores the high bytes. The readout uses the reconstructed signed grid. The GPU texture also encodes bounded finite differences for shading. It never supplies the numerical readout.

## Rebuild

Place the linked files `mars_viking_mdim21_clrmosaic_global_1024.jpg` and `megt90n000eb.img` in a local input directory. From the repository root, run the following commands with Node.js.

```sh
node catalog/build-maps.mjs mars path/to/originals
node catalog/mars/build-mola.mjs path/to/originals
node test.mjs
```

The builders verify the SHA-256 digests of the original files. The mosaic keeps the original JPEG image samples. The terrain builder writes a single-channel PNG with no optional metadata. The atlas checks the dimensions, grid values, registration and several known locations.

## Walk the Perseverance traverse

Choose **Landings → Jezero**. Press **M** to see the route. Select a point on the line, choose a sol on the slider, or jump to one of four sample dates. The map shows the selected stop with a ring, the visitor in white and the recorded route up to that sol in teal. A sol is one Martian solar day.

### Mission records

The [NASA Mars 2020 location map](https://science.nasa.gov/mission/mars-2020-perseverance/location-map/) supplies two GeoJSON files. This fixed extract ends on sol 1000. It does not follow the current rover.

- The [waypoint file](https://mars.nasa.gov/mmgis-maps/M20/Layers/json/M20_waypoints.json) provides 267 final stops in the extract. We keep sol, longitude, latitude, areoid elevation, yaw and accumulated distance. The first retained stop is on sol 13. The total at sol 1000 is 22,888.77 m. The floor under the camera is sampled separately from elevation grids.
- The [traverse file](https://mars.nasa.gov/mmgis-maps/M20/Layers/json/M20_traverse.json) provides 271 polylines. The converter keeps each line separate to preserve gaps, simplifies the projected path with a 0.25 m tolerance, then rounds the projected east and south offsets to 0.1 m. The displayed drive distance comes from the waypoint record.

### Terrain on the ground

The [USGS Mars 2020 HiRISE terrain mosaic](https://doi.org/10.5066/P9REJ9JN) by Fergason and colleagues is a stereo-derived surface for terrain-relative navigation. The atlas reads the [1 m GeoTIFF](https://planetarymaps.usgs.gov/mosaic/mars2020_trn/HiRISE/JEZ_hirise_soc_006_DTM_MOLAtopography_DeltaGeoid_1m_Eqc_latTs0_lon0_blend40.tif) on the Mars 2000 sphere of radius 3,396,190 m. The equirectangular projection has a standard parallel and central meridian of zero. For longitude λ and latitude φ in radians, the east and south pixel coordinates are `3396190 λ − 4577366` and `1106618 − 3396190 φ`. Samples lie at pixel centers.

| Coverage | Stored grid | Use |
| --- | --- | --- |
| Along both mission paths | 19 overlapping 1,024 × 1,024 windows at 1 m projected spacing | Walking and local views |
| Jezero surroundings | 1,152 × 512 cells averaged from valid 16 × 16 blocks | Basin and route map |
| Jezero, Olympus, Marineris and Hellas | 128 pixels per degree from the [MOLA MEGDR archive](https://pds-geosciences.wustl.edu/missions/mgs/megdr.html) | About 463 m north to south |
| Surrounding districts | 32 pixels per degree from MEG032 | About 1.85 km north to south around all four landing regions |
| Global | 8 pixels per degree | 32 windows plus two polar caps, or the complete elevation layer when available |
| Overview | 1 pixel per degree | Averages of 8 × 8 global cells for trip planning and distant relief |

The converter reads rows 8192 through 16383 of the GeoTIFF. It stores elevations relative to −2,400 m in 5 cm increments. Missing blocks keep a separate sentinel. This is an encoding choice. Survey accuracy depends on the input imagery, registration and interpolation. The web renderer blends overlap margins and interpolates between cell centers. When a fine grid is missing it uses the best available coarser surface. At the boundary the label names the dominant grid. A summit can differ substantially from the average height in its surrounding 1° cell.

[Arrival files](build-approach.mjs) contain the exact basin and regional MOLA samples used by the first terrain mesh and a 128 m square of the registered brightness field. The normal sol 13 arrival also includes the one-meter samples needed around the visitor. The same grid supports an immediate touchdown during the guided descent. The flight starts with the Viking mosaic and the one-degree MOLA overview. It fetches the full landing windows during the approach. Walking away from the rover or taking off also requests the full grids.

Ingenuity’s first flight, the Phobos transit and Three Forks each load a corresponding set of surrounding samples alongside the full one-meter window. The Three Forks file covers the ten different starting points. If the camera outruns those downloads, a sparser grid can fill the view. The elevation readout uses only available survey cells at the stated spacing. The offline build uses the complete fields from the start.

The high-altitude view projects the Viking mosaic onto a sphere. The shader shades MOLA slopes at the available grid spacings, blending the edges of each coverage area. The atmospheric rim uses the spherical horizon. The high-altitude disk does not displace the silhouette by terrain height. The 3D ground mesh takes over during descent. Both passes use the same geographic viewpoint and camera axes. The flight heading follows a great circle. The altitude profile, duration and apparent speed are artistic choices.

**Simulation.** The light presets are independent of the recorded sol. The blue sunset is inspired by [Martian scattering](https://science.nasa.gov/solar-system/planets/mars/what-does-a-sunrise-sunset-look-like-on-mars/). Surface colors, loose rocks, small-scale relief, flying, visitors and the [rover pose and camera views](../models/README.md) are illustrative. The instrument reading excludes procedural detail.

### Terrain brightness

The [USGS HiRISE orthorectified mosaic](https://astrogeology.usgs.gov/search/map/Mars/Mars2020/JEZ_hirise_soc_006_orthoMosaic_25cm_Eqc_latTs0_lon0_first) is a public-domain Mars 2020 navigation product. NASA, JPL, the University of Arizona and USGS produced the source observations and maps. The original [25 cm GeoTIFF](https://planetarymaps.usgs.gov/mosaic/mars2020_trn/HiRISE/JEZ_hirise_soc_006_orthoMosaic_25cm_Eqc_latTs0_lon0_first.tif) shares the terrain grid origin. The builder reads original rows 35,840–60,415 and columns 20,992–61,951, counting from zero. It verifies the input bytes before exporting any tiles.

One stored sample averages the valid digital numbers in each 4 × 4 block, rounded to the nearest integer. Zero denotes missing data. The nineteen 1 m fields match the terrain windows. An 8 m overview averages these rounded samples in 8 × 8 blocks. The flight chart is north-up and corrects the horizontal scale at its middle latitude. During exploration the GPU samples nearby fields and fades them out beyond coverage. They load after arrival. Failure leaves the terrain and navigation intact.

For the two opening locations, the arrival file also includes a 128 × 128 sample patch copied from the local one-meter field. The shader blends the wider field in over 0.58 seconds unless the viewer requests reduced motion.

Brightness includes the lighting of the orbital images. It is used to vary the simulated soil material. Surface color, fine grain and local sunlight remain illustrative. The elevation readouts always use the terrain grids.

## Perseverance Navcam on sol 13

The left navigation camera recorded the foreground on 4 March 2021 at site 3, drive 28, pose 4. Credit goes to NASA/JPL-Caltech. This view covers part of the panorama at that stop. Most of the distant horizon has no matching stereo positions.

| PDS4 label | Contents |
| --- | --- |
| [RZS, revision 03](https://planetarydata.jpl.nasa.gov/img/data/mars2020/mars2020_navcam_ops_mosaic/data/sol/00013/ids/rdr/mosaic/N_LRGB_0013_RZS_0030028_CYL_L_AUTOGENJ03.xml) | Three bands of scaled spectral radiance |
| [IDX, revision 03](https://planetarydata.jpl.nasa.gov/img/data/mars2020/mars2020_navcam_ops_mosaic/data/sol/00013/ids/rdr/mosaic/N_LRGB_0013_IDX_0030028_CYL_L_AUTOGENJ03.xml) | Source frame index per output pixel |
| [XYZ, revision 01](https://planetarydata.jpl.nasa.gov/img/data/mars2020/mars2020_navcam_ops_mosaic/data/sol/00013/ids/rdr/mosaic/N_LRGB_0013_XYZ_0030028_CYL_L_AUTOGENJ01.xml) | Filtered stereo coordinates in the site frame, in meters |

**Registration.** The three cylindrical products have 4,345 samples across and 1,226 lines. The first sample points at 57.2975° clockwise from north. Level falls on line 159.469 with one-based numbering. Both axes use 12.9066 pixels per degree. Source indices 1 and 2 match the stereo inputs with acquisition identifiers `NLF_0013_0668101876_305` and `NLF_0013_0668101832_912`. The converter checks all 1,637,281 nonzero XYZ triples against these source indices. The site and local level frames here have zero translation and an identity rotation.

**Photo.** The view uses the upper left 2,816 × 1,024 samples where these two inputs supply the image. The display applies `255 × (1 − exp(−(DN / 1430)^1.24))` to each channel. It stores `(R + 2G + B) / 4` as brightness plus the average red and blue differences from green for each 4 × 4 block. The first view averages brightness in 2 × 2 blocks. A full brightness plane follows unless data saving is enabled. Missing samples stay outside the display footprint. These display colors depend on the transfer curve.

**Stereo.** Starting at column 0 and row 120 in zero-based coordinates, a 928 × 288 grid retains every third sample in each direction. Valid samples require color and a range of 1.8 to 16 m. The result contains 167,429 points. A blank cell does not imply level ground. The packed file stores north, east and down as signed millimeters. Rendering converts these axes to east, up and south. Storage precision does not describe stereo accuracy.

**Ruler.** A single pick gives range from the mosaic projection origin at (−1.05183, 0.264098, −1.87699) m in north, east, down. The second gives the Euclidean distance between two actual stereo positions. In the photo each pick uses one retained pixel. In the cloud it snaps to a nearby projected sample. Height uses the negative down component. The color scale saturates below 0 cm and above 20 cm relative to the site datum. The ruler uses the full coordinates. The example gives about 0.59 m separation and a rise of about 5 cm. Distances are estimates. Range, image texture, frame seams, sparse sampling and the selected pixel can all affect a reading.

**Simulation.** Compare keeps the same field of view and bearing in the Jezero terrain. It places the projection origin relative to the rover marker on the terrain model. The registration is approximate. Small rocks, light and sky on the simulated side are illustrative. All ruler values come from the stereo array.

**Rebuild.** Download the three matching `.IMG` files from the [sol 13 archive](https://planetarydata.jpl.nasa.gov/img/data/mars2020/mars2020_navcam_ops_mosaic/data/sol/00013/ids/rdr/mosaic/) into a separate directory. Keep their original names. From the repository root, run the following commands. The converter checks byte counts and SHA-256 hashes before generating the three fields.

```sh
node catalog/mars/build-navcam.mjs /path/to/sol-13
node build.mjs --stamp
node test.mjs
```

## Phobos flyby

The [flight to Mars](../../README.md#explore-phobos-on-the-way-to-mars) passes Phobos before descending into Jezero. Open the inspector to compare three layers at a fixed viewing angle. A click traces a ray into the radial grid and centers the first crossing. Coordinates are planetocentric. Distance is measured from the center of Phobos.

### Shape and brightness

- **Radius.** The [DLR shape model archived by JPL NAIF](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/dsk/satellites/phobos_2014_09_22.cmt) by Willner, Shi and Oberst supplies 137,439 vertices and 274,874 triangular plates in the `IAU_PHOBOS` frame. The transit uses the same [plate reader](phobos-shape.mjs). We intersect radial rays with the plates at half-degree intervals and store radii in whole meters on a 720 × 361 grid. The color scale spans 8 to 14 km. The radius includes the large-scale shape of the moon. A difference between two radii alone cannot establish crater depth.
- **HRSC.** The [Mars Express High Resolution Stereo Camera collection](https://ode.rsl.wustl.edu/mars/pagehelp/Content/Missions_Instruments/MEX/HRSC/PHOBOS.htm) includes a global nadir mosaic from ESA, DLR and the HRSC team at Freie Universität Berlin. The [collection DOI](https://doi.org/10.5270/esa-sin3ov8) identifies the source. The image label gives `MEX-MSA-HRSC-5-REFDR-PHOBOS-MAPS-V1.0`. Each quarter-degree cell averages positive digital numbers from a 4 × 4 block of the 5,760 × 2,880 image. Of the 1,036,800 cells, 28,914 have no positive sample. The HRSC view marks those gaps in blue. Brightness includes shadows and changes in illumination across the mosaic.
- **Sunlit.** Local brightness contrast from the mosaic adds detail under simulated sunlight. Where brightness data are missing, only the underlying shape contributes relief. The WebGL renderer casts shadows from the terrain. The software renderer uses a coarser mesh and local shading. This treatment cannot recover true surface color or calibrated reflectance.

The radius grid includes both poles and wraps at 180°. The mosaic uses a zero-degree central meridian and west longitude decreases to the right. The default view aims near [Stickney](https://planetarynames.wr.usgs.gov/Feature/5707), a crater [about 9 km across](https://science.nasa.gov/resource/mars-moon-phobos/). Its catalog coordinates, 1° N and 49° W, are planetographic. We use those angles as an approximate viewing direction in the planetocentric frame.

### Flight model

[JPL’s MAR099 mean elements](https://ssd.jpl.nasa.gov/sats/elem/) give a semimajor axis of 9,375 km and a period of 0.3187 days. The flyby uses that distance in an idealized circular equatorial orbit with synchronous rotation. The moon is held over 56.2° E during the sequence. The phase, lighting, time compression and flight path are illustrative. For a dated observation with an ephemeris, see the [transit on sol 397](#phobos-transit).

The camera starts in the atlas, enters the local Mars frame at 22.4 seconds and approaches the leading side of Phobos. At 37.65 seconds it is 33 km from the center. At 45.5 seconds it joins the Jezero descent. The inspector pauses this route while you rotate the model. Manual flight keeps the observer at least 18 km from the center of Phobos. The landing destination is Mars.

### Rebuild the flyby

Place the [NAIF shape kernel](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/dsk/satellites/phobos_2014_09_22.bds) and [PDS mosaic](https://pds-geosciences.wustl.edu/mex/mex-msa-hrsc-5-refdr-phobos-maps-v1/mexhrs_5001/data/mosaic/hrsc_mos_nd5_equ_00n_000w.img) together in the input directory. Use the lowercase filenames in the links. From the repository root, run the following command.

```sh
node catalog/mars/build-flyby.mjs "$DATA"
```

The converter checks both input hashes. At the source vertices and plate centroids, the radial differences from the bilinear grid have a root mean square of about 1.36 m, a 99th percentile of 5.05 m and a maximum of about 84 m. These figures describe resampling error relative to the source mesh. They do not estimate the accuracy of the underlying observations.

## Phobos transit

On 2 April 2022, sol 397 of the mission, Perseverance recorded [Phobos passing in front of the Sun](https://science.nasa.gov/resource/perseverance-rover-sees-solar-eclipse-on-mars/). The two images in **Compare** have different origins. The amber image is a geometric reconstruction. The grayscale image comes from a camera on Mars.

**Spacecraft observations.** The [PDS archive for sol 397](https://planetarydata.jpl.nasa.gov/img/data/mars2020/mars2020_mastcamz_ops_raw/data/sol/00397/ids/edr/zcam/) contains 160 normal ECV frames from the left solar filter in sequence `ZCAM01517`. The first is `ZL7_0397_0702168496_179ECV_N0180000ZCAM01517_1100LMJ02.IMG`. The last clock field is `0702168543_066`. Image credit goes to NASA, JPL-Caltech, ASU and MSSS.

[The converter](build-mastcam.mjs) takes one 128 × 128 detector window from each frame. The center follows the solar disk in even pixel steps, preserving the Bayer pattern. The [packed grid](mastcam-397-6354fafa2fe5.png) retains the original counts with no interpolation. On the hosted site only **Compare** requests this grid. In the viewer, subtract 40 from each count, divide by 79, 54, 54 or 36 according to the Bayer position and apply a 3 × 3 binomial filter. The fixed display stretch shows sunspots and changes at the limb. These are relative intensities. No photometric calibration is implied.

**Observer.** Rover motion counter site 18, drive 0 places the morning sequence at the last waypoint on sol 396, before the sol 397 drive. The [mission waypoint file](https://mars.nasa.gov/mmgis-maps/M20/Layers/json/M20_waypoints.json) puts that stop at 18.46737053° N, 77.44595222° E with a planetocentric radius of 3,391,944.815 m. We add 2 m for the camera height. During the walk the local sky uses this same observer within 75 m of the rover.

**Orbit and shape.** The solar and satellite directions come from [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/), using DE441 and mar099, at one-second intervals from 10:54:24 to 10:55:13 UTC. The browser interpolates three rows at 0, 24 and 49 s. The build checks the interpolation against every retained row. The projected boundary comes from the [DLR shape model](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/dsk/satellites/phobos_2014_09_22.cmt) by Willner and colleagues (2014). The [converter](build-phobos.mjs) retains 272 three-dimensional points in the rotating Phobos frame. The maximum radial difference from the full mesh at five test times is 0.139 arcsecond. This measures compression error only.

The curve is the area of the projected polygon inside the Sun, divided by the apparent solar disk area. It peaks around 22.3%. The computed overlap lasts about 35.3 s. The [JPL release](https://www.jpl.nasa.gov/news/nasas-perseverance-rover-captures-video-of-solar-eclipse-on-mars/) describes a little over 40 s. The reconstruction retains the computed contacts. Atmospheric effects, the solar texture, the dimming of the landscape and camera motions are illustrative.

**Time alignment.** The 160 [camera clock fields](https://an.rsl.wustl.edu/help/Content/About%20the%20data/Data%20products/M20/M20%20Filenames.htm) span 46.887 s. For video the archive derives these fields from the sequence timing. Successive UTC labels in the raw files can differ by as little as 4 ms and then by nearly a second. For playback we use the relative clock fields, keeping their spacing.

To align the phases, count the detector samples with normalized intensity at least 0.25. Use the average of the first 13 counts as the unobstructed reference area. Fit one offset over ±4 s in 0.01 s steps. The minimum root mean square difference in covered fraction is about 0.0055, with frame 1 at 1.88 s in the model. This fitted offset is an estimate. It does not correct the mission clock or independently validate the orbit. Display the nearest frame and hold the first or last outside the recorded interval. The UTC label always refers to the model.

**Rebuild.** Put the [NAIF binary kernel](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/dsk/satellites/phobos_2014_09_22.bds) and the two [Horizons API](https://ssd-api.jpl.nasa.gov/doc/horizons.html) text responses in one directory. Request Sun and Phobos separately with the parameters below. Save the responses as `observer-10-180.txt` and `observer-401-180.txt`. Put the original ECV files in a subdirectory named `raw`.

```text
COMMAND='10' or '401'
ANG_FORMAT='DEG'  OBJ_DATA='NO'  MAKE_EPHEM='YES'  EPHEM_TYPE='OBSERVER'
CENTER='coord@499'  COORD_TYPE='CYLINDRICAL'
SITE_COORD='-77.44595222,3217.27581302,1074.44848119'
START_TIME='2022-04-02 10:53:00'  STOP_TIME='2022-04-02 10:56:00'  STEP_SIZE='180'
QUANTITIES='2,4,13,14,17,20,32,45'  RANGE_UNITS='KM'
EXTRA_PREC='YES'  CSV_FORMAT='YES'  TIME_DIGITS='FRACSEC'
```

Run these commands at the repository root. The converters verify checksums of the kernel, retained ephemeris rows and the original camera files. A change of solutions or archive version requires review.

```sh
node catalog/mars/build-phobos.mjs "$DATA"
node catalog/mars/build-mastcam.mjs "$DATA/raw"
node build.mjs --stamp
node test.mjs
```

## Three Forks sample depot

The field walk places all ten sealed assemblies on the same HiRISE surface. The rover uses its final stop on sol 693. The walking path is the visitor’s own. No human has walked this route on Mars.

**Mission records.** The [Three Forks PDS bundle](https://doi.org/10.17189/wmc5-cw60) lists the order, names, drop sols, serial numbers, rover coordinates and bearings in [the sample metadata](https://pds-geosciences.wustl.edu/m2020/urn-nasa-pds-mars2020_sample_depot_three_forks/miscellaneous/sample_metadata/). The [user guide, section 5.9](https://pds-geosciences.wustl.edu/m2020/urn-nasa-pds-mars2020_sample_depot_three_forks/document/User_Guide.pdf#page=13) measures bearing clockwise from north, from the seal to the handling glove. The listed coordinates describe Perseverance at each release. Tube serial numbers, the public sample sequence and the order of deposits are three different identifiers. The [NASA sample catalog](https://science.nasa.gov/mission/mars-2020-perseverance/mars-rock-samples/) supplies the collection features, sample types, heights and seal dates. For example, Mageik was sealed on sol 619 and dropped on sol 655.

**Estimated positions.** We identified each bright assembly in a [post-drop Navcam RZS grid](https://pds-geosciences.wustl.edu/m2020/urn-nasa-pds-mars2020_sample_depot_three_forks/data/ortho_mosaics/). The image labels have zero geographic bounds. We treated each 5,600 × 5,600 grid as north-up and centered on the rover fix for the drive in the image name. Those fixes come from [PLACES best interpolated localizations](https://pds-geosciences.wustl.edu/m2020/urn-nasa-pds-mars2020_rover_places/data_localizations/). The scale is about 2.5 mm per pixel, on a sphere of radius 3,396,190 m with a standard parallel of 18.4663°. The converter checks the bright pixels’ long axis against the PDS bearing, with residuals below 6°. The estimated tubes lie 0.68 to 0.87 m from the rover’s corresponding release fixes. Neither pixel spacing nor this consistency check establishes the absolute accuracy. The last two estimated sites are about 20 m apart. The walk keeps that separation.

**Model and image.** The [combined tube and glove length](https://science.nasa.gov/blog/the-role-of-a-rover-a-lander-and-helicopters-in-the-unique-shape-of-the-first-sample-depot-on-mars/) is 18.6 cm. The [sample tube diagram](https://science.nasa.gov/resource/anatomy-of-a-sample-tube/) informed the colors and fittings. The geometry, serial placement, relief below the terrain resolution, light, inspection lens and walker are illustrative. The local [WATSON montage](pia25738-d617e743a566.jpg) is the original [PIA25738 JPEG](https://science.nasa.gov/photojournal/watsons-photomontage-of-mars-sample-depot/), courtesy NASA/JPL-Caltech/MSSS. It opens on demand. The narrow photo beside a sample displays its column in the published sequence. This educational visualization is independent of the mission.

**Rebuild.** Place `sample_tube_locations.csv`, `sample_tube_identifiers.csv`, `best_interp.csv` and the ten RZS `.img` files in a separate input directory. Run `node catalog/mars/build-depot.mjs INPUT_DIRECTORY`. The script reads the selected bright regions, validates them and writes [the compact data](depot.js). It checks the snapshot digest before writing. Refresh the served bundles with `node build.mjs --stamp`.

## Ingenuity

**Records.** The NASA/JPL-Caltech [waypoints](https://mars.nasa.gov/mmgis-maps/M20/Layers/json/m20_heli_waypoints.json) give the airfields, dates, durations, peak heights and maximum horizontal speeds. The [flight paths](https://mars.nasa.gov/mmgis-maps/M20/Layers/json/m20_heli_flight_path.json) give 60,602 ordered horizontal samples across 72 flights. The converter rounds positions relative to each departure to 0.0000001° and stores successive integer differences. The maximum encoding displacement is below 4.2 mm. Navigation uncertainty is separate and can be much larger.

**Matching the records.** The path file swaps the flight and sol labels for flights 12 and 13. For each route we check that the end clock equals the next waypoint’s start clock, the map length agrees with the waypoint distance, and both endpoints agree within 1 mm of coordinate rounding. We use the numbering and dates of the waypoint table. The [NASA flight log](https://science.nasa.gov/wp-content/uploads/2024/06/ingenuity-helicopter-flight-log.pdf) independently places flights 12 and 13 on sols 174 and 193. Its reported distances can differ from sums along the map, especially for vertical flights. The replay keeps the waypoint durations, including fractional seconds.

**Replay.** The map retains the measured positions. For animation, the player smooths position noise, preserves the endpoints and spreads the recorded flight time across the path. Long gaps receive more time. Repeated samples permit hovering. The [first flight](https://www.jpl.nasa.gov/images/pia24521-perseverances-mastcam-z-video-of-ingenuitys-first-full-flight/) rises to 3 m and hovers for about 30 seconds. For later flights the height curve is a simple climb, cruise and descent to the new local ground. The peak comes from the flight record. Timing within the route, instantaneous speeds, interpolated heading, bank, lighting, shadows and camera views are simulated. The operator can change the speed or pause the replay and return to the same time through a link.

**Exploration.** Perseverance appears at the last recorded final stop on or before the selected sol. This gives a nearby reference, with no attempt to synchronize the rover’s camera. The [helicopter model](../models/README.md#ingenuity) shows the original build until the final landing. Its broken blades are a schematic interpretation. Posing a visitor beside it is fictional.

### Rebuild the ground view

Keep the complete input files outside the repository. Use the two GeoTIFFs and the four GeoJSON files linked above. Preserve their filenames. The wider terrain comes from [MEG032](https://pds-geosciences.wustl.edu/mgs/urn-nasa-pds-mgs_mola_topography_derived/meg032/megt90n000fb.xml), file `megt90n000fb.img`. The four MEG128 topography products are `megt44n000hb.img`, `megt44n180hb.img`, `megt00n270hb.img` and `megt00n000hb.img`. Run the global terrain builder first if its output is missing.

```sh
node catalog/mars/build-traverse.mjs path/to/originals
node catalog/mars/build-jezero.mjs path/to/originals/JEZ_hirise_soc_006_DTM_MOLAtopography_DeltaGeoid_1m_Eqc_latTs0_lon0_blend40.tif
node catalog/mars/build-ortho.mjs path/to/originals/JEZ_hirise_soc_006_orthoMosaic_25cm_Eqc_latTs0_lon0_first.tif
node catalog/mars/build-ingenuity.mjs path/to/originals
node catalog/mars/build-regions.mjs path/to/originals
node catalog/mars/build-flight.mjs
node catalog/mars/build-approach.mjs
node build.mjs --stamp
node test.mjs
```

The extraction scripts check the input rows or the derived record against fixed hashes. NASA can revise past positions in the growing mission files. Review any difference before replacing a hash. Tests compare every cell of the global windows to the original 8-pixel-per-degree layer and check coordinate registration across the rover stops, map edges, polar caps and longitude zero.
