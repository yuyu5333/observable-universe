# Low Earth orbit

Choose **ISS** next to Earth in the Solar System, open **Earth → Satellites** or search by spacecraft name, abbreviation or NORAD catalog number. Each marker and its label follow one object. The four buttons work even when Earth hides an object. The spacecraft share one UTC clock.

The Solar System label is a shortcut attached to Earth. On the ordinary Earth globe, the Day control also previews the ISS position for the corresponding fraction of the 24-hour replay. Each new model day repeats that window. The station position uses the same scale as the globe, with an enlarged marker and a trail of up to three minutes. Selecting it carries the instant and geographic position into the orbit view. The Earth–Moon illustration keeps its own lighting and lunar clock. The ISS preview hides with the labels, on the two map composites and during the lunar month.

## Public elements

[GP data from CelesTrak](https://celestrak.org/NORAD/documentation/gp-data-formats.php) provide the fitted elements. The four unclassified CSV records in [elements.js](elements.js) were obtained on 30 December 2026 at about 06:07 UTC. Numeric fields retain their source precision. The epochs describe when the elements apply. The catalog links below return the latest records and will change.

| Object | Catalog entry | Epoch on 29 December 2026 (UTC) | Spacecraft reference |
| --- | --- | --- | --- |
| International Space Station | [25544 · ISS (ZARYA)](https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=CSV) | 15:14:59.331552 | [NASA](https://www.nasa.gov/international-space-station/space-station-facts-and-figures/) |
| Tiangong | [48274 · CSS (TIANHE)](https://celestrak.org/NORAD/elements/gp.php?CATNR=48274&FORMAT=CSV) | 13:44:39.234048 | [CASC](https://english.spacechina.com/n17212/c3655792/content.html) |
| Hubble Space Telescope | [20580 · HST](https://celestrak.org/NORAD/elements/gp.php?CATNR=20580&FORMAT=CSV) | 19:09:14.936256 | [NASA](https://science.nasa.gov/mission/hubble/observatory/design/) |
| Landsat 9 | [49260 · LANDSAT 9](https://celestrak.org/NORAD/elements/gp.php?CATNR=49260&FORMAT=CSV) | 21:43:33.307104 | [NASA](https://science.nasa.gov/mission/landsat-9/) |

The two stations follow the catalog entries for Zarya and Tianhe. Each module travels with its station. A docking or reboost can change the actual orbit.

The designs also draw on NASA’s references for the [seven-window Cupola](https://www.nasa.gov/international-space-station/cupola/), [Hubble structure](https://science.nasa.gov/resource/hubble-space-telescope-3d-model/) and [Landsat 9 hardware](https://assets.science.nasa.gov/content/dam/science/missions/landsat/2019/02/Case_Studies_Book2018_Landsat_Final_12x9web.pdf#page=4). The atlas builds its own geometry locally.

## Time and controls

- The offline replay covers 29 December 2026 at 12:00 UTC through 30 December at 12:00 UTC. It opens at 22:44:30 UTC on 29 December so all four objects are in view. A bare `#visit=satellites` starts moving at 180× unless the system requests reduced motion. Add `&play=0` to start paused.
- Use `#visit=iss`, `#visit=tiangong`, `#visit=hubble` or `#visit=landsat-9` to follow a vehicle. Append a UTC time such as `&utc=2026-12-30T07:50:07Z` to open a paused view. **Sunrise** selects the next modeled shadow exit in the replay, wrapping to the first at the end.
- Open **Map** or append `&track=1` to see ground tracks for the previous revolution. The plate carrée projection uses the spacecraft’s latitude and longitude at each sample time and splits paths at ±180°. Selecting a dot follows its spacecraft. The map shares the main view’s **Reference lines** and **Simulated structures** settings.
- **Now** uses the device clock at 1×. It first checks the bundled elements and any local cache. If an update is due, it requests only those four public catalog numbers over HTTPS, in order, with credentials and referrer omitted. No location permission, account, API key or background polling is involved.
- The browser stores the last attempt and the four public records locally when storage is available. The minimum interval is two hours, including after a failure. A failed request stops the batch. Each row must match the expected identity, pass numerical checks and have an epoch between 48 hours before and two hours after the requested time. The dated replay stays available on failure. See [CelesTrak’s usage policy](https://celestrak.org/usage-policy.php).
- **Replay** restores the time, speed and play state from before **Now**. A saved estimate contains the UTC time and compact version tags for the four element sets. If those records are unavailable locally, the view reports that the saved elements are unavailable and opens the bundled replay. Opening a link never requests new elements.

## Calculation and limits

[satellite.js 6.0.2](https://github.com/shashwatak/satellite-js) supplies SGP4 with its WGS‑72 constants. [The bundled browser build](satellite.min.js) includes the MIT license. The replay uses elapsed minutes from the fractional UTC epoch of each record. The state vectors are in TEME. For the globe, the atlas maps the axes to (X, Z, −Y), rotates Earth by Greenwich mean sidereal time and approximates UT1 with UTC. It omits polar motion.

Altitude and the point below the spacecraft use the WGS‑84 ellipsoid. Speed is the magnitude of the inertial velocity. Mean period in minutes is 1,440 divided by revolutions per day. Each line in the wide view traces the preceding mean period in space, with 25-second samples and exact endpoints. Earth rotates beneath it. The line is distinct from a track drawn on a map.

The 3D view uses a spherical Earth with a mean radius of 6,371 km and the same distance scale for the spacecraft centers. The close view enlarges the spacecraft. The meshes are original illustrations based on the references above. The equipment, visiting vehicles, attitude, solar array orientation and shadows are approximate. Dragging rotates the model for inspection. The [Earth imagery and clouds](../earth/README.md) come from other years.

The WebGL close-up adds fine texture only where the fixed forecast already has cloud cover. The texture is procedural, anchored to Earth and independent of the orbit calculations. Turning off **Simulated structures** removes all modeled clouds, lighting and spacecraft meshes while keeping the orbit markers.

The sunlight model uses a low-precision solar direction and a cylindrical Earth shadow with a softened edge. Sunrise estimates omit refraction and the oblate limb. These positions and times are educational predictions. Maneuvers, atmospheric drag and element age limit their agreement with observations.

## Numerical checks

`node test.mjs` checks reference positions, speeds and subpoints from the Python [sgp4](https://pypi.org/project/sgp4/) 2.25 implementation, plus the clock, shadow crossings, trails, picking, camera transitions, model geometry and update failure paths. The tests use local fixtures. Agreement between propagators checks the implementation only. It does not measure the distance from the actual spacecraft.
