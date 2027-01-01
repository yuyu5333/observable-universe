# Moonwalk field guide

Choose **Moonwalk** from the Milky Way, or use **Land here** at a site on the Moon. On a running copy of COSMOS, append one of these fragments to the address.

| Fragment | Destination |
| --- | --- |
| `#visit=moonwalk` | Descend at Apollo 11 |
| `#visit=change-4&view=surface&start=ground` | Start on foot beside Chang’e 4 |
| `#visit=yutu-2` | Land at Chang’e 4 with the rover selected |
| `#visit=change-6&view=surface` | Descend at Chang’e 6 |

**M** opens the field map at a landing site. **LROC photo** shows an orbital image. **Relief** shades the elevation field. Select **Wide** to see the full 360 m survey circle. Click a point or focus the map and use the arrow keys to set a pin. Select **Walk to pin** or press Enter on the map. The route avoids modeled equipment. Manual movement or Escape cancels the route.

## One continuous Moon

Open **Moon map** with **N**. In flight or beyond the local survey, **M** opens it too. Teal marks your position and amber marks the destination. Select any of the three sites or tap a point on the map. **Fly there** follows the shorter great-circle arc. The map is centered on 90° E to keep all three sites visible together. Apollo 11 and Chang’e 4 are about 3,934 km apart along the surface. Chang’e 4 and Chang’e 6 are about 632 km apart across the 180° meridian.

| Action | Keyboard or screen |
| --- | --- |
| Take off or land here | **G** or the button by **Moon map** |
| Fly and look around | **WASD** or the stick to move, drag or use arrow keys to look |
| Climb or descend | **E / Q** or the double chevrons |
| Adjust speed | **+ / −** or the speed selector. Hold **Shift** to boost |
| Follow a bearing | Choose **Face target**. Walk forward or take off and select **Cruise**. Tap the pointer to align again |
| Pause or resume a guided flight | **Space** or **Pause**. Change playback rate with **1×** |
| Take over | Steer, drag, press **Esc** or choose **Take control** |
| Hold position in manual flight | Release the movement keys. **Space** toggles cruise |

The position on the sphere persists through takeoff, landing and changes of the local terrain frame. The same great-circle calculation transports your heading on foot and in the air. Manual speed is limited near the ground and the camera climbs to provide clearance. A straight cruise aimed at a selected destination stops above it. Speed, altitude profile and unlimited range are exploration controls. They do not model thrust, fuel, orbital mechanics or a flown mission. Yutu 2 remains in its own 360 m survey circle.

The address records your position, direction, zoom, light and optional bearing. A flight link reopens in a hover. Site links can also include a field pin and rover pose. Distance traveled, footprints, tire marks, route progress and photos stay out of the link. **C** renders the current view as a PNG on the device. The landing selector uses stills from the simulation, including a low view from the Chang’e 6 camera rover.

## Observations and derived elevations

The [Lunar Reconnaissance Orbiter Camera archive](https://pds.lroc.im-ldi.com/data/LRO-L-LROC-5-RDR-V1.0/LROLRC_2001/DATA/SDP/NAC_DTM/) supplies map-projected narrow-angle camera images and stereo digital terrain models. Credit goes to NASA, Goddard Space Flight Center, Arizona State University and the LROC team. The Chang’e 6 labels also credit Intuitive Machines. The product set is `LRO-L-LROC-5-RDR-V1.0`.

| Site and data record | Latitude, east longitude | Terrain grid | Orthophoto pixel | Image acquisition |
| --- | --- | --- | --- | --- |
| [Apollo 11](https://data.lroc.im-ldi.com/lroc/view_rdr/NAC_DTM_APOLLO11) | 0.67416°, 23.47314° | 2 m | 0.50 m | 2011-01-22 |
| [Chang’e 4](https://data.lroc.im-ldi.com/lroc/view_rdr/NAC_DTM_CHANGE4) | −45.4561°, 177.5885° | 5 m | 1.40 m | 2019-02-01 |
| [Chang’e 6](https://data.lroc.im-ldi.com/lroc/view_rdr/NAC_DTM_CHANGE6) | −41.6385°, 206.0148° | 4 m | 1.10 m | 2024-12-01 |

The [orbital data notes](../moon/README.md#landing-sites) list the sources for the site coordinates. Local axes point east, up and south. North is at the top of the map. Each PDS label gives its own pixel offsets, projection scale, central meridian and standard parallel. The east-west spacing includes a latitude correction. The dates come from the orthophotos’ acquisition times. They can be years after the landing.

Map heights are bilinear samples of the stereo grid relative to a sphere of radius 1,737.4 km. Relative elevation changes use the same grid. Its horizontal spacing does not specify the uncertainty in height. For example, the [LROC team describes Chang’e 4](https://lroc.im-ldi.com/images/1100) separately. The compact files store centimeter increments above a rounded base to limit rounding errors. Physical accuracy remains limited by the survey.

The ground mesh uses 2 m spacing or finer within the Apollo 11 survey circle and 4 m or finer at both Chang’e sites. Finer spacing interpolates the survey. It adds no observations. Beyond the local maps the model blends the stereo crop into coarser [LOLA terrain](../moon/README.md) and includes the drop in height from lunar curvature. The skyline can be approximate while regional data load. Without WebGL, a smaller mesh follows the visitor and samples the same floor underfoot. The software flight view uses a spherical horizon with shaded relief.

Global elevation comes from the unsigned 16-bit [NASA CGI Moon Kit](https://science.nasa.gov/svs/cgi-moon-kit/) grid. It contains 5,760 × 2,880 pixel-centered samples at 16 per degree, about 1.9 km at the equator. Eight lossless PNG tiles store row differences in two byte planes. The globe loads on demand when planning a trip, taking off, opening a distant location or walking beyond 220 m. A failed tile can be retried. Until the global data are available you can still explore the local survey.

Between the surveys, small craters, stones and fine relief are procedural. The app uses a 1,737.4 km reference radius for surface distances. The Moon map combines a shaded elevation grid with the LROC global mosaic. The three location markers identify the landers. Automatic flights stop a few meters from them so the modeled equipment stays in view.

The field map retains the survey heights even where the display mesh simplifies the slope or adds small pits. The ground shader generates fine detail independently so the shadows in the orbital photo stay on the map when the modeled Sun moves. Small simulated stones use a fixed seed per tile to keep their positions stable on a return visit.

## What is simulated

The sky uses [HYG v4 stars](../stars/source.md) down to apparent magnitude 6.3 and a fixed mean J2000 orientation based on [JPL D-32296](https://planetarydata.jpl.nasa.gov/img/data/m3/CH1M3_0002/EXTRAS/LunConstantsModels_2005_jpl_d32296.pdf#page=21). The model omits periodic rotation terms and libration. It enhances stellar brightness for visibility. It does not predict the sky on a particular date.

The lander is at the map origin. Equipment shapes, orientation, secondary positions, trail marks, stones, suits, visitor, descent and lighting are illustrative. Both Chang’e missions were uncrewed. Each rover camera is a reconstruction. Driving speed is accelerated and the path is chosen by the visitor. The landmark pins are navigation aids. No real-time telemetry or surveyed hardware layout is implied. The Sun presets are independent of mission time. A simplified synchronous Moon places Earth above the horizon only at the near-side site. The jump uses a constant [lunar surface gravity](https://nssdc.gsfc.nasa.gov/planetary/factsheet/moonfact.html) of 1.62 m/s².

- **Apollo 11.** The scene shows Eagle with the ascent stage still attached. See [the landing area](https://www.nasa.gov/image-article/apollo-11-footsteps/) and [the crew’s traverse](https://www.nasa.gov/wp-content/uploads/static/history/alsj/a11/a11.gaits.html). **Laser echo** replays the 2.49596311 s round trip measured by McDonald Observatory on 20 August 1969. The value is from [the mission report, section 11.5](https://www.nasa.gov/wp-content/uploads/static/apollo50th/pdf/A11_MissionReport.pdf#page=219). The display uses half the light travel time times 299,792.458 km/s to illustrate the station-to-reflector path. The comparison uses the [mean center-to-center distance](https://science.nasa.gov/moon/facts/) of 384,400 km. The two paths have different endpoints. The pulse indicator marks the modeled halfway time.
- **Chang’e 4.** The ramps, wheels and mast draw on [images of Yutu 2](https://science.nasa.gov/image-article/apod-2019-january-5-yutu-2-on-the-farside/) and [the rover’s interaction with soil](https://www.nature.com/articles/s41467-024-46233-8). The visitor can switch between the rover and their stationary position on foot.
- **Chang’e 6.** The camera angle recalls the [small rover’s portrait of the spacecraft](https://www.cnsa.gov.cn/english/n6465652/n6465653/c10546977/content.html). See [NASA’s orbital view](https://www.nasa.gov/missions/lro/nasas-lro-spots-chinas-change-6-spacecraft-on-lunar-far-side/) and the [mission timeline](https://www.cnsa.gov.cn/english/n6465652/n6465653/c10573102/content.html).

## Rebuild the local crops

Keep the original IMG files outside the public tree. The browser only needs the generated crops. From the archive above, use the three subdirectories and products below. Each file name begins with `NAC_DTM_` and ends with `.IMG`.

| Directory | Terrain suffix | Orthophoto suffix | Photo rows, inclusive byte offsets |
| --- | --- | --- | --- |
| `APOLLO11` | `APOLLO11_E008N0234` | `APOLLO11_M150361817_50CM` | 562728560–588673119 |
| `CHANGE4` | `CHANGE4_E458S1775` | `CHANGE4_M1303619844_140CM` | 45115200–53679599 |
| `CHANGE6` | `CHANGE6_E421S2060` | `CHANGE6_M1487691414_110CM` | 221695824–242970587 |

Use complete terrain files. For each orthophoto, supply either the full file or two ranges from the same file. Save bytes 0–8191 as `<suffix>.label` and the listed rows as `NAC_DTM_<suffix>.rows`. For example, the Apollo files are `APOLLO11_M150361817_50CM.label` and `NAC_DTM_APOLLO11_M150361817_50CM.rows`. The scripts check SHA-256 digests of the terrain files and the selected photograph rows.

Run from the repository root with Node.js and no third-party packages.

```sh
node catalog/walk/build-walk.mjs "$TERRAIN_DIR"
node catalog/walk/build-photos.mjs "$PHOTO_DIR"
node catalog/walk/build-global.mjs "$LOLA_DIR/ldem_16_uint.tif"
node build.mjs --stamp
node test.mjs
```

The terrain builder preserves native samples in squares extending about 512 m each way. The orthophoto builder keeps about 384 m each way. It maps the 0.2nd and 99.8th percentiles of each crop to gray values 17 and 237, clamps the output to 0–255 and saves an 8-bit PNG. The photo builder updates file names, grid registration and dates in the root HTML. The preview JPEGs are separate 468 × 288 captures. Use the starting views at Apollo 11 and Chang’e 4 and press V for the Chang’e 6 camera. Hide the interface with I.
