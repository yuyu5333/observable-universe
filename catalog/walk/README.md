# Moonwalk field guide

Choose **Landings** from the Milky Way, or use **Land here** at a site on the Moon. On a running copy of COSMOS, append one of these fragments to the address.

| Fragment | Destination |
| --- | --- |
| `#flight=moon` | Fly from the Milky Way to Apollo 11 in 62 seconds |
| `#flight=moon&site=change-4&t=48` | Pause on approach to Von Kármán crater |
| `#flight=moon&site=change-6` | Descend into the Apollo basin on the far side |
| `#flight=moon&site=blue-ghost` | Fly into Mare Crisium |
| `#visit=moonwalk` | Descend at Apollo 11 |
| `#visit=change-4&view=surface&start=ground` | Start on foot beside Chang’e 4 |
| `#visit=yutu-2` | Land at Chang’e 4 with the rover selected |
| `#visit=change-6&view=surface` | Descend at Chang’e 6 |
| `#visit=blue-ghost&view=surface&start=ground` | Walk at Mare Crisium |
| `#visit=earthrise` | Ride above the Moon on a model of Apollo 8’s fourth orbit |
| `#visit=lunar-eclipse&t=23755` | Inspect the bright limb at 08:35:55 UTC on 14 March 2025 |

**M** opens the field map at a landing site. **LROC photo** shows an orbital image. **Relief** shades the elevation field. Select **Wide** to see the full 360 m survey circle. Click a point or focus the map and use the arrow keys to set a pin. Select **Walk to pin** or press Enter on the map. The route avoids modeled equipment. Manual movement or Escape cancels the route.

After a 62-second flight, **Orbit** (the planet icon on small screens) starts a 9.6-second ascent at your current position and heading. Use **Pause**, change the playback rate or choose **Take control** to hover and fly manually. **Return now** skips to the orbital view. Reduced motion skips the ascent. The camera path and light changes are simulated.

## One continuous Moon

On the [lunar globe](https://yuyu5333.github.io/observable-universe/#visit=moon), rotate to either hemisphere and tap a point to center it. **Descend** or **L** begins a simulated flight to that coordinate. **Land here** skips the flight. If you are already descending, **Touch down** takes you straight to the ground. If reduced motion is enabled, the descent starts on foot. **Orbit** returns over your current location.

The coordinate link accepts latitude and east-positive longitude in degrees. For example, `#visit=moon&at=-43.2958,-11.2153` centers Tycho. Append `&descent=1` to land or `&descent=1&t=8` to open the approach paused eight seconds in. Coordinate precision controls the camera. Elevation accuracy depends on the available survey. Small-scale relief between samples, lighting, and the flight path are simulated. The app loads local relief where available unless data saving is enabled.

Open **Moon map** with **N**. In flight or beyond the local survey, **M** opens it too. Teal marks your position and amber marks the destination. Select any of the four sites or tap a point on the map. **Fly there** follows the shorter great-circle arc. The map is centered on 90° E to keep all four sites visible together. Apollo 11 and Chang’e 4 are about 3,934 km apart along the surface. Chang’e 4 and Chang’e 6 are about 632 km apart across the 180° meridian.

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

The address records your position, direction, zoom, light and optional bearing. A manual flight link reopens in a hover. A paused descent reopens at the saved time. Site links can also include a field pin and rover pose. Distance traveled, footprints, tire marks, route progress and photos stay out of the link. **C** renders the current view as a PNG on the device. The landing selector uses stills from the simulation, including a low view from the Chang’e 6 camera rover.

## Observations and derived elevations

The [Lunar Reconnaissance Orbiter Camera archive](https://pds.lroc.im-ldi.com/data/LRO-L-LROC-5-RDR-V1.0/LROLRC_2001/DATA/SDP/NAC_DTM/) supplies map-projected narrow-angle camera images and stereo digital terrain models. Credit goes to NASA, Goddard Space Flight Center, Arizona State University and the LROC team. The Chang’e 6 labels also credit Intuitive Machines. The product set is `LRO-L-LROC-5-RDR-V1.0`.

| Site and data record | Latitude, east longitude | Terrain grid | Orthophoto pixel | Image acquisition |
| --- | --- | --- | --- | --- |
| [Apollo 11](https://data.lroc.im-ldi.com/lroc/view_rdr/NAC_DTM_APOLLO11) | 0.67416°, 23.47314° | 2 m | 0.50 m | 2011-01-22 |
| [Chang’e 4](https://data.lroc.im-ldi.com/lroc/view_rdr/NAC_DTM_CHANGE4) | −45.4561°, 177.5885° | 5 m | 1.40 m | 2019-02-01 |
| [Chang’e 6](https://data.lroc.im-ldi.com/lroc/view_rdr/NAC_DTM_CHANGE6) | −41.6385°, 206.0148° | 4 m | 1.10 m | 2024-12-01 |
| [Blue Ghost](https://data.lroc.im-ldi.com/lroc/view_rdr/NAC_DTM_CRISHORSE) | 18.5623°, 61.8103° | 4 m | 1.10 m | 2011-02-16 |

The [orbital data notes](../moon/README.md#landing-sites) list the sources for the site coordinates. Local axes point east, up and south. North is at the top of the map. Each PDS label gives its own pixel offsets, projection scale, central meridian and standard parallel. The east-west spacing includes a latitude correction. The dates come from the orthophotos’ acquisition times. They can be years after the landing.

Map heights are bilinear samples of the stereo grid relative to a sphere of radius 1,737.4 km. Relative elevation changes use the same grid. Its horizontal spacing does not specify the uncertainty in height. For example, the [LROC team describes Chang’e 4](https://lroc.im-ldi.com/images/1100) separately. The compact files store centimeter increments above a rounded base to limit rounding errors. Physical accuracy remains limited by the survey.

The ground mesh uses 2 m spacing or finer within the Apollo 11 survey circle and 4 m or finer at both Chang’e sites and Blue Ghost. Finer spacing interpolates the survey. It adds no observations. Beyond the local maps the model blends the stereo crop into coarser [LOLA terrain](../moon/README.md) and includes the drop in height from lunar curvature. The skyline can be approximate while regional data load. Without WebGL, a smaller mesh follows the visitor and samples the same floor underfoot. The software flight view uses a spherical horizon with shaded relief.

Global elevation comes from the unsigned 16-bit [NASA CGI Moon Kit](https://science.nasa.gov/svs/cgi-moon-kit/) grid. It contains 5,760 × 2,880 pixel-centered samples at 16 per degree, about 1.9 km at the equator. The viewer requests 30° regions, each stored as a losslessly compressed 480 × 480 field. It fetches adjacent regions near a seam. Within 2.5° of either pole, one 5,760 × 80 strip covers all longitudes using the same samples as the twelve intersecting sectors. The polar strips are optional and independent of the [80 m polar inset](../lunar-places/README.md). A 720 × 360 overview loads on demand when planning a trip, taking off, opening a distant location or walking beyond 220 m. It stores the mean of each 8 × 8 block rounded to the nearest 4 m. The first flight can use the local survey while the overview arrives, up to 160 m above the surface and 360 m from the lander. Choose **Retry** on the Moon map if the connection fails.

As you fly, the viewer replaces overview samples with exact sector data and 32° LOLA windows around the landers. It blends the edge into the surrounding overview without changing any native sample. The viewer loads at most two global sectors at once. **All sectors** on the Moon map loads all remaining sectors. Pausing finishes the current requests and keeps the results until the page closes. Automatic requests for nearby terrain can still run. The site and horizon tables share a [lossless codec](../moon/README.md).

The overview occupies 518,400 bytes of height data. Only regions containing a detailed survey or its boundary get [320 × 320 pages](../../src/moon/moon-pages.js) in memory. WebGL 2 stores them in an array with a one-cell margin for interpolation. This lets a device with a 4,096-pixel texture limit sample the original 5,760-column field. The full detail view uses all 162 pages.

Between the surveys, small craters, stones and fine relief are procedural. The app uses a 1,737.4 km reference radius for surface distances. The Moon map combines a shaded elevation grid with the LROC global mosaic. The four location markers identify the landers. Automatic flights stop a few meters from them so the modeled equipment stays in view.

The field map retains the survey heights even where the display mesh simplifies the slope or adds small pits. The ground shader generates fine detail independently so the shadows in the orbital photo stay on the map when the modeled Sun moves. Small simulated stones use a fixed seed per tile to keep their positions stable on a return visit.

## What is simulated

The default sky uses [HYG v4 stars](../stars/source.md) down to apparent magnitude 6.3 and a fixed mean J2000 orientation based on [JPL D-32296](https://planetarydata.jpl.nasa.gov/img/data/m3/CH1M3_0002/EXTRAS/LunConstantsModels_2005_jpl_d32296.pdf#page=21). The model omits periodic rotation terms and libration. It enhances stellar brightness for visibility. The [historical replays](../lunar-sky/README.md) override this model with time-dependent directions and a position-dependent eclipse. Use **L** for the sky clock, **K** to play or pause the eclipse while moving, and **Daylight** to return to the three presets.

The lander is at the map origin. Equipment shapes, orientation, secondary positions, trail marks, stones, suits, visitor, descent and lighting are illustrative. Both Chang’e missions were uncrewed. The mast camera is a reconstruction. The optional follow camera orbits the rover on a simulated boom that rises over the terrain. Press **B** to switch cameras at any time while driving. Driving speed is accelerated and the path is chosen by the visitor. The six wheels roll independently in this kinematic model. The four corner wheels pivot, and the simulated tread marks follow the ground. Steering angles, suspension and soil response illustrate movement and do not reproduce mission telemetry. The landmark pins are navigation aids. No real-time telemetry or surveyed hardware layout is implied. The Sun presets are independent of mission time. A simplified synchronous Moon places Earth above the horizon at both near-side sites. The jump uses a constant [lunar surface gravity](https://nssdc.gsfc.nasa.gov/planetary/factsheet/moonfact.html) of 1.62 m/s².

- **Apollo 11.** The scene shows Eagle with the ascent stage still attached. See [the landing area](https://www.nasa.gov/image-article/apollo-11-footsteps/) and [the crew’s traverse](https://www.nasa.gov/wp-content/uploads/static/history/alsj/a11/a11.gaits.html). **Laser echo** replays the 2.49596311 s round trip measured by McDonald Observatory on 20 August 1969. The value is from [the mission report, section 11.5](https://www.nasa.gov/wp-content/uploads/static/apollo50th/pdf/A11_MissionReport.pdf#page=219). The display uses half the light travel time times 299,792.458 km/s to illustrate the station-to-reflector path. The comparison uses the [mean center-to-center distance](https://science.nasa.gov/moon/facts/) of 384,400 km. The two paths have different endpoints. The pulse indicator marks the modeled halfway time.
- **Chang’e 4.** The ramps, segmented arrays, radiator, mast, antenna and wheels are illustrative. Their appearance draws on [the lander and rover photographs published by CNSA](https://www.cnsa.gov.cn/n6758823/n6758838/c10457380/content.html), [the view down the ramps](https://science.nasa.gov/image-article/apod-2019-january-5-yutu-2-on-the-farside/) and [the rover’s interaction with soil](https://www.nature.com/articles/s41467-024-46233-8). The six wheels follow the simulated ground independently. Drag to turn your view from the mast. Use the stick or A and D to steer. Return to your stationary position with **On foot**.
- **Chang’e 6.** The camera angle recalls the [small rover’s portrait of the spacecraft](https://www.cnsa.gov.cn/english/n6465652/n6465653/c10546977/content.html). See [NASA’s orbital view](https://www.nasa.gov/missions/lro/nasas-lro-spots-chinas-change-6-spacecraft-on-lunar-far-side/) and the [mission timeline](https://www.cnsa.gov.cn/english/n6465652/n6465653/c10573102/content.html).
- **Blue Ghost.** The dimensions of 2 m tall and 3.5 m across, four shock-absorbing legs and three solar panels follow [Firefly’s mission description](https://fireflyspace.com/missions/blue-ghost-mission-1/). The instrument placement, foil and orientation are approximate. The survey predates touchdown. The eastern hollow is a local waypoint on a depression visible in the measured height field. At this site **V** switches to the eclipse sky in place. Select **Watch sky** for a magnified view.

## Rebuild the local crops

Keep the original IMG files outside the public tree. The browser only needs the generated crops. From the archive above, use the four subdirectories and products below. Each file name begins with `NAC_DTM_` and ends with `.IMG`.

| Directory | Terrain suffix | Orthophoto suffix | Photo rows, inclusive byte offsets |
| --- | --- | --- | --- |
| `APOLLO11` | `APOLLO11_E008N0234` | `APOLLO11_M150361817_50CM` | 562728560–588673119 |
| `CHANGE4` | `CHANGE4_E458S1775` | `CHANGE4_M1303619844_140CM` | 45115200–53679599 |
| `CHANGE6` | `CHANGE6_E421S2060` | `CHANGE6_M1487691414_110CM` | 221695824–242970587 |
| `CRISHORSE` | `CRISHORSE_E186N0618` | `CRISHORSE_MOSAIC_110CM` | 382322472–401072447 |

Use complete terrain files. For each orthophoto, supply either the full file or two ranges from the same file. Save bytes 0–8191 as `<suffix>.label` and the listed rows as `NAC_DTM_<suffix>.rows`. For example, the Apollo files are `APOLLO11_M150361817_50CM.label` and `NAC_DTM_APOLLO11_M150361817_50CM.rows`. The scripts check SHA-256 digests of the terrain files and the selected photograph rows.

Run from the repository root with Node.js and no third-party packages.

```sh
node catalog/walk/build-walk.mjs "$TERRAIN_DIR"
node catalog/walk/build-photos.mjs "$PHOTO_DIR"
node catalog/walk/build-global.mjs "$LOLA_DIR/ldem_16_uint.tif"
node catalog/walk/build-overview.mjs
node catalog/stars/build-moon.mjs
node build.mjs --stamp
node test.mjs
```

The terrain builder also writes one [approach grid](../lunar-places/README.md#landing-approaches) per landing to `catalog/lunar-places/`. The 768 × 768 crops use the same reference pixel and geographic registration as the walking grids. Apollo 11 keeps every other 2 m pixel in each direction and shifts the center 512 m west to stay inside the surveyed swath. The others keep native spacing. The approach grids store heights in steps of 1/16 m above the rounded landing datum. The viewer blends measured heights and gradients into the regional map, then switches to the walking mesh near the ground.

The terrain builder preserves native samples in squares extending about 512 m each way. The orthophoto builder keeps about 384 m each way. It maps the 0.2nd and 99.8th percentiles of each crop to gray values 17 and 237, clamps the output to 0–255 and saves an 8-bit PNG. The photo builder updates file names, grid registration and dates in the root HTML. The preview JPEGs are separate 468 × 288 captures. Use the starting views at Apollo 11 and Chang’e 4 and press V for the Chang’e 6 camera. For Blue Ghost use `#visit=blue-ghost&view=surface&walk=4.01,-3.19,-2.238,-.143,1.095,0,0`. Hide the interface with I. The first two scripts also accept an optional site ID after the directory, such as `blue-ghost`.
