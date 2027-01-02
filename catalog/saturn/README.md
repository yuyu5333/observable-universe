# Saturn’s rings through starlight

Open [Saturn at the Cassini Division](https://yuyu5333.github.io/observable-universe/#visit=saturn&ring=119000). Choose **Pole** for a face-on view, tap a ring, then drag the line on the plot. **Zoom plot** expands a 2,000 km interval around the selected sample. The slider moves in steps of 5 km. Turn off **Simulated structures** to inspect the profile alone, as in this [view of the Encke Gap](https://yuyu5333.github.io/observable-universe/#visit=saturn&ring=133570&bandkm=133570&layers=0111).

## From photon counts to optical depth

The Voyager 2 Photopolarimeter Subsystem (PPS) measured starlight from Delta Scorpii emerging through the rings. The [NASA PDS Ring-Moon Systems Node](https://pds-rings.seti.org/voyager/pps/profiles.html) distributes the reduced radial profiles. We use [the 5 km table](https://pds-rings.seti.org/holdings/volumes/VG_28xx/VG_2801/EASYDATA/KM005/PS1P01.TAB) and its [PDS label](https://pds-rings.seti.org/holdings/volumes/VG_28xx/VG_2801/EASYDATA/KM005/PS1P01.LBL).

| Field | Value |
| --- | --- |
| Archive | VG_2801, dataset `VG2-SR/UR/NR-PPS-2/4-OCC-V1.0` |
| Product | `KM005/PS1P01.TAB` |
| Event | Stellar occultation, egress, 26 August 1981 UTC |
| Wavelength | 0.264 μm |
| Radial sampling | 72,000 to 142,500 km from Saturn’s center, every 5 km |
| Rows | 14,101 |

The instrument recorded photon counts. The archive supplies estimates of normal optical depth τ and its 68% limits. We preserve columns 4–6 to their original four decimal places as signed integers scaled by 10,000. Radius follows directly from the row index. Use the original table for photon counts and their uncertainties.

- A value of 99 denotes an opaque sample. The interface displays **Opaque** for the 500 such estimates. A finite lower limit may still be available. An upper limit of 99 is displayed as unbounded.
- The label reserves a lower limit of −9 for unconstrained segments. These are kept separate from finite estimates.
- Noise can yield negative estimates. All 831 negative values remain signed in the readout. The displayed fraction of blocked light is bounded between zero and one.

## What the plot and globe mean

For a perpendicular ray, the plot uses `1 − exp(−max(τ, 0))`. Opaque samples block all light in this display. A bright column gives the mean over its radial span. A fainter extension preserves the peak in that span. The marked radius always reads an original 5 km row. In the enlarged plot, several pixels can represent the same row.

The [ring names and boundaries](https://pds-rings.seti.org/saturn/saturn_rings_table.html) are approximate. A single occultation traces a narrow path. We repeat the profile around the entire disk, omitting azimuthal structure, time evolution and rings outside the sampled interval. The model uses [equatorial and polar radii](https://nssdc.gsfc.nasa.gov/planetary/factsheet/saturnfact.html) of 60,268 and 54,364 km for the oblate planet.

The display averages the profile into 4,096 radial bins at three optical path lengths. It approximates the viewing and illumination angles, draws the planet’s shadow across the rings and projects the ring shadow onto Saturn. The edge-on view treats the ring plane as infinitely thin. Color, cloud bands, brightness, season, orbital position and orientation are simulated. The ultraviolet profile cannot establish the visible colors.

## Fly through the rings

Select **Dive in** from the globe. You can change the target radius during the flight. Compare [the A ring](https://yuyu5333.github.io/observable-universe/#flight=rings&ring=128000&t=52&play=0) with [the Encke Gap](https://yuyu5333.github.io/observable-universe/#flight=rings&ring=133570&t=52&play=0) at the same point on the route. Drag to look around or use the arrow keys. Between 30 and 75 seconds, **Fly free** lets you steer with the on-screen pad or W/A/S/D. Use Q/E to descend or climb, and hold Shift to accelerate. Select **Rejoin flight** to return to the route. Pause to save a link, or press I for a clear view.

### A second occultation

On 16 October 2008, Cassini’s Visual and Infrared Mapping Spectrometer (VIMS) observed Gamma Crucis on ingress during revolution 89. The [1 km table](https://pds-rings.seti.org/holdings/volumes/COVIMS_8xxx/COVIMS_8001/data/VIMS_2008_290_GAMCRU_I_TAU_01KM.TAB) and [label](https://pds-rings.seti.org/holdings/volumes/COVIMS_8xxx/COVIMS_8001/data/VIMS_2008_290_GAMCRU_I_TAU_01KM.LBL) come from the [PDS Ring-Moon Systems Node](https://pds-rings.seti.org/ringocc/), volume COVIMS_8001. The wavelength range was 2.866–2.977 μm.

We keep the 70,501 samples from 72,000 through 142,500 km, the interval shared with the Voyager profile. Columns 4, 5, 6 and 14 preserve the signed estimate of normal optical depth, maximum and minimum detectable depth, and quality flag. We store depths in units of 0.0001. Adding 2,048 to the integer estimate lets the packed array preserve negative values. The detection thresholds refer to the signal and background noise. They have a different meaning from the Voyager 68% limits.

| VIMS note | Samples | Meaning |
| --- | ---: | --- |
| 0 | 62,845 | No flag |
| 1 | 7,277 | Maximum detectable value substituted |
| 2 | 343 | Interpolated |
| 3 | 36 | Both conditions |

The instrument reads the nearest VIMS row and the nearest 5 km Voyager row. At 128,000 km the two estimates are 0.5998 and 0.4802 respectively. These scans followed different paths in different years and passbands. Their difference alone does not measure a change in the rings.

### Reconstructing a passage

The dive uses VIMS for the radial variation of opacity and the relative abundance of visible particles. The renderer averages blocked fractions across each projected pixel. It repeats one scan around Saturn. Particle locations, size distribution, tumbling, frost, sunlight, the star-field orientation and the compressed camera path are simulated. Individual chunks cannot be resolved from this profile. The thin layer is inspired by [Cassini’s ring science](https://science.nasa.gov/mission/cassini/science/rings/).

The orbital speed readout is the circular estimate `√(GM/r)` for ring material. We use Saturn's [JPL DE440 gravity parameter](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/gm_de440.tpc) of 37,931,206.23436167 km³/s². Nearby particles drift using a local approximation to orbital shear. This is a virtual camera and does not reproduce Cassini’s trajectory.

## Rebuild

Place `PS1P01.LBL`, `PS1P01.TAB` and the two original `VIMS_2008_290_GAMCRU_I_TAU_01KM` files in a local input directory. Run these commands from the repository root with Node.js.

```sh
node catalog/saturn/build-profile.mjs path/to/originals
node catalog/saturn/build-vims.mjs path/to/originals
node build.mjs --stamp
node test.mjs
```

The builders check the original SHA-256 digests, column names, radii, limits and sample counts. The site requests VIMS only for the flight. The standalone build contains both profiles.
