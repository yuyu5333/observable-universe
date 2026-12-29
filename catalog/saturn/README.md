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

## Rebuild

Place `PS1P01.LBL` and `PS1P01.TAB` in a local input directory. Run these commands from the repository root with Node.js.

```sh
node catalog/saturn/build-profile.mjs path/to/originals
node build.mjs --stamp
node test.mjs
```

The builder checks both original SHA-256 digests, the column names, row lengths, radii, limits and sample counts. The page requests the resulting integer array only when needed. The standalone build contains the same array.
