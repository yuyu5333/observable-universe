# Ride comet 67P

Choose **Journeys → Ride a comet** on the Milky Way screen. In [Follow](https://yuyu5333.github.io/observable-universe/#flight=comet), drag to orbit the nucleus. Tap a patch of ground to fly over it. [Ride](https://yuyu5333.github.io/observable-universe/#flight=comet&view=ride&t=35&play=0) attaches the camera to the same piece of terrain throughout the return. [Orbit](https://yuyu5333.github.io/observable-universe/#flight=comet&view=orbit&t=47&play=0) lets you select a date by tapping the path. Pause to save time, viewpoint and orientation in a link.

## The nucleus

The Rosetta OSIRIS team reconstructed the shape of 67P/Churyumov–Gerasimenko from images. We retain all 49,748 triangular plates and all 24,877 vertices of the reduced SHAP5 product. One vertex, number 4815 in the source, is isolated. We preserve it without adding geometry. The coordinates are in kilometers in the original body frame. The reduced shape encloses approximately 18.745 km³.

- R. Gaskell, L. Jorda, C. Capanna, S. Hviid and P. Gutierrez (2017), SPC SHAP5 Cartesian plate model for comet 67P/C-G, 50K plates. Product `CG_SPC_SHAP5_050K_CART` in [NASA PDS and ESA PSA, RO-C-MULTI-5-67P-SHAPE-V2.0](https://pds.nasa.gov/ds-view/pds/viewDataset.jsp?dsid=RO-C-MULTI-5-67P-SHAPE-V2.0).
- [NAIF archive OBJ](https://naif.jpl.nasa.gov/pub/naif/ROSETTA/kernels/dsk/ROS_CG_K050_OSPCLPS_N_V2.OBJ), [companion shape kernel](https://naif.jpl.nasa.gov/pub/naif/ROSETTA/kernels/dsk/ROS_CG_K050_OSPCLPS_N_V2.BDS) and [archive notes](https://naif.jpl.nasa.gov/pub/naif/ROSETTA/kernels/dsk/aareadme.txt). The kernel comments identify the PDS source and the CHEOPS reference system.

The builder traverses adjacent faces and stores coordinate residuals in steps of 1/32 m. This controls packing error. The physical resolution is much coarser. Decoding restores all the original triangle connections and vertex winding, verified against the downloaded OBJ. The camera perches above a selected facet and aims toward the local skyline. Routes test the mesh for obstructions, with a detour outside the body when a straight line would intersect rock.

## The return of 2015

[This JPL Horizons request](https://ssd.jpl.nasa.gov/api/horizons.api?format=text&COMMAND=%2790000703%3B%27&OBJ_DATA=YES&MAKE_EPHEM=YES&EPHEM_TYPE=VECTORS&CENTER=%27500%4010%27&START_TIME=%272012-04-01%27&STOP_TIME=%272018-12-31%27&STEP_SIZE=%271%20d%27&VEC_TABLE=2&REF_PLANE=ECLIPTIC&OUT_UNITS=AU-D&VEC_CORR=NONE&CSV_FORMAT=YES) supplies daily geometric positions and velocities in the mean ecliptic frame of J2000, relative to the Sun. The source is solution `K284/1`, record 90000703, with DE441 for the Sun. The snapshot contains 2,466 states at midnight TDB from 1 April 2012 through 31 December 2018.

The displayed journey spans the daily aphelion samples on 22 May 2012 and 5 October 2018. At the 13 August 2015 sample the heliocentric distance was about 1.24326 AU and the speed 34.218 km/s. The [Rosetta event dates](https://rosetta.esa.int/) mark arrival on 6 August 2014, Philae’s landing on 12 November 2014, and the end of the mission on 30 September 2016. The timeline follows the comet beyond the mission period.

The browser uses cubic Hermite interpolation with positions and velocities every three days, plus the final sample. The maximum differences from the daily input are 2.15 km in position and 0.025 m/s in velocity. These checks quantify interpolation error at the sample times. Horizons orbit uncertainty is separate. The clock accelerates far from the Sun. The Sun’s approximate latitude uses a fixed [spin pole](https://science.gsfc.nasa.gov/sed/content/uploadFiles/publication_files/Davidsson2020.pdf) of right ascension 69.54° and declination 64.11° in J2000.

## What is simulated during the return

- Rotation follows a deliberately slow phase for viewing. Solar longitude, local time, light, color, shadows, small rocks and relief below the mesh resolution are illustrative. The camera is fictional. None of the selectable perches claims a spacecraft or lander position.
- [Rosetta’s water measurements](https://blogs.esa.int/rosetta/2016/09/27/rosetta-measures-production-of-water-at-comet-over-two-years/) showed a maximum around three weeks after perihelion. [Hansen et al. (2016)](https://academic.oup.com/mnras/article/462/Suppl_1/S491/2672995) reported steeper changes outbound. Our relative visual envelope uses heliocentric distance shifted by 21 days, with powers of −5.3 inbound and −7.1 outbound. We extend that envelope outside the mission interval. It does not predict an absolute gas production rate.
- Simulated dust emerges from selected facets. The [ion tail points away from the Sun and the dust fan bends](https://science.nasa.gov/learn/basics-of-space-flight/chapter1-3/) with a component opposing orbital motion. Length, color, density and plume locations are visual choices. The orbit view enlarges the comet, Sun and tail. Its dashed circle marks 1 AU in the ecliptic. Guide rings are spaced by 1 AU. The bright stars use HYG and the dim field is procedural.
- The WebGL2 renderer uses a solar shadow pass and depth-tested particles. The software renderer uses the same SHAP5 mesh, geometry picking, trajectory and depth ordering with simpler lighting and fewer particles.

## Rebuild

Download the linked OBJ under its archive name and save the linked Horizons text response as `comet-horizons.txt` in a local directory. Run from the repository root.

```sh
node catalog/comet/build.mjs path/to/originals
node build.mjs --stamp
node test/voyages.mjs
node test.mjs
```

The builder checks both source digests and the browser decoder. Horizons can revise a solution, so a different orbit digest requires review. The online atlas fetches the local snapshot only when this journey is requested. No runtime request to Horizons or the image archive is needed.

## Philae

[Follow the lander](https://yuyu5333.github.io/observable-universe/#flight=comet&view=philae) or select **Philae** from the comet controls. **Chase** follows a simulated three-legged lander. **Aboard** puts a stabilized camera 1.85 m above its display center, with a terrain clearance adjustment. [Map](https://yuyu5333.github.io/observable-universe/#flight=comet&view=philae&cam=map&t=59&play=0) shows the projected trajectory over the foreground terrain. Select a label or point on the line to pause there. **Next contact** steps through the encounters. Choose **Follow**, **Ride** or **Orbit** to resume the comet’s journey on the mission date.

### Which clock is running?

The replay compresses 8 h 56 min 17 s on 12 November 2014 into 96 s. The rate slows near each encounter. The clock reads UTC to the nearest second. Speeds use the rotating comet frame. Both the initial descent and the bounces use archived trajectory reconstructions interpreted in the same frame.

| UTC | Event represented | Evidence |
| --- | --- | --- |
| 08:35:00 | Separation from Rosetta | Start of the descent solution |
| 15:34:04 | [Agilkia](https://yuyu5333.github.io/observable-universe/#flight=comet&view=philae&t=40&play=0) | The two solutions give 1.010 m/s on approach and 0.330 m/s on departure |
| 16:20:01 | Grazing encounter | End of the first rebound arc |
| 17:25:27 | Main encounter at the second touchdown site | The archived solution compresses a sequence of contacts |
| 17:31:17 | [Abydos](https://yuyu5333.github.io/observable-universe/#flight=comet&view=philae&t=95&play=0) | End of the last arc. The display identifies 0.065 m/s as the arrival speed |

The [ESA trajectory notes](https://naif.jpl.nasa.gov/pub/naif/ROSETTA/kernels/spk/aareadme.txt) describe the 2019 7Dwarfs reconstruction. Three arcs were propagated individually subject to constraints from the mission. [Later ROMAP analysis](https://www.esa.int/articles/about-us/directorates/science/rosetta/philae-s-second-touchdown-site-discovered-at-skull-top-ridge) dated the beginning of the second touchdown sequence to 17:23:48 UTC. From that moment up to the main encounter, the display warns that the earlier impacts are unresolved. The reconstruction does not provide the individual motions against each rock.

### Reading the display

- **Position.** The data panel reports unadjusted X, Y and Z in the rotating `67P/C-G_CK` frame, relative to the comet center. Calculations use geometric states without light time. The trajectory table holds 169 descent knots and 130 rebound knots. Cubic Hermite interpolation uses position and velocity. Two one-second intervals have 0.05 s sampling with extra knots at the encounter times. The geometric direction to the Sun and the rotation from the comet into the ecliptic frame come from SPICE.
- **Registration.** The two solutions disagree by 9.2 m at Agilkia. Over the last 120 s of approach, the drawn path eases toward the rebound position. Near each contact, a separate adjustment along the local patch’s +X direction lets the model touch the ground. The first, rim, second and final encounter fits move the drawing approximately 3.1, 0.1, 4.0 and 2.3 m respectively at their markers. The data panel reports the combined displacement for the selected instant. These visual corrections leave the archive coordinates and speeds intact.
- **Orientation.** The lander uses the `ROS_LANDER` axes. The release target and a CNES first-contact estimate come from the preliminary descent attitude kernel. During five intervals we sample the ROMAP and CONSERT reconstruction every 30 s relative to the Rosetta spacecraft and transform it to the comet frame. The archive describes about 10° accuracy for this product. The final orientation uses the surface mission kernel. Between supported intervals the model turns illustratively, with a separate stabilized camera. The model geometry follows the [DLR lander description](https://elib.dlr.de/103154/1/2013_IAC_Philae_test_on_LAMA_Paper.pdf) and the [frame diagrams](https://naif.jpl.nasa.gov/pub/naif/ROSETTA/kernels/fk/ROS_V38.TF). Instrument placement, colors, hardware details and any motion during the bounce are approximations.
- **Terrain.** The landing corridor resamples F. Scholten’s [DLR SPG SHAP4S four-million-plate model](https://naif.jpl.nasa.gov/pub/naif/ROSETTA/kernels/dsk/ROS_CG_M004_OSPGDLR_N_V1.BDS), `CG_SPG_SHAP4S_4M`, NASA PDS and ESA PSA, 2016. We subdivide 660 SHAP5 faces, split neighboring edges, then shift 21,497 vertices along rays from a local center. SHAP4S supplies the relief out to 62 m from the line connecting the sites. A smooth blend returns to SHAP5 by 146 m. This yields a closed mesh with 91,986 plates. Each ray retains one intersection, so overhangs, small cliffs and the exact final shelter can differ from the real site. Textures, small debris, illumination response and shadows are simulated.
- **Loading.** The extra terrain, trajectory, attitude samples and lander code share one optional compressed bundle. A direct link fetches it with the comet. Regular comet views fetch it only after selecting Philae. The desktop and phone layouts use the same reconstruction. A software projection with a simpler model shares the depth buffer with the terrain when WebGL2 is unavailable.

A comparison against CSPICE at 32,177 one-second samples offset by 427 ms, with an additional 2,000 millisecond samples across the two fast turns, gave maximum differences below 2.4 mm in position and 0.07 mm/s in velocity. These differences measure encoding and interpolation alone. The underlying reconstructions, shape and exact contact history have larger uncertainties.

### Rebuild the landing

The [Rosetta operational metakernel](https://naif.jpl.nasa.gov/pub/naif/ROSETTA/kernels/mk/ROS_OPS.TM) identifies the kernel families. Place these exact products in a single local input directory. Keep the original archives outside the website.

| Archive directory | Required files |
| --- | --- |
| [lsk](https://naif.jpl.nasa.gov/pub/naif/ROSETTA/kernels/lsk/) | `NAIF0011.TLS` |
| [sclk](https://naif.jpl.nasa.gov/pub/naif/ROSETTA/kernels/sclk/) | `ROS_160929_STEP.TSC`, `LANDER_170904_STEP.TSC` |
| [fk](https://naif.jpl.nasa.gov/pub/naif/ROSETTA/kernels/fk/) | `RSSD0002.TF`, `ROS_V38.TF` |
| [spk](https://naif.jpl.nasa.gov/pub/naif/ROSETTA/kernels/spk/) | `CORB_DV_257_03___T19_00345.BSP`, `LORB_SUN_J2000_SDL_V1_1.BSP`, `LORB_C_G_FIXED_RBD_7_V2_0.BSP` |
| [ck/former_versions](https://naif.jpl.nasa.gov/pub/naif/ROSETTA/kernels/ck/former_versions/) | `CATT_DV_145_02_______00216.BC`, `RATT_DV_145_01_01_T6_00216.BC` |
| [ck](https://naif.jpl.nasa.gov/pub/naif/ROSETTA/kernels/ck/) | `LATT_EME2LDR_SDL_V1_0.BC`, `LATT_ROS2LDR_SDL_ROMAP_V1_0.BC`, `LATT_CFF2LDR_FSS_V2_0.BC` |
| [dsk](https://naif.jpl.nasa.gov/pub/naif/ROSETTA/kernels/dsk/) | `ROS_CG_M004_OSPGDLR_N_V1.BDS` |

Use Node 20 and a Python environment with SpiceyPy 6.0.0, CSPICE N0067 and NumPy 2.0.2. Run from the repository root with the regular SHAP5 bundle in place.

```sh
python catalog/comet/philae.py path/to/kernels
python catalog/comet/agilkia.py path/to/kernels/ROS_CG_M004_OSPGDLR_N_V1.BDS
node build.mjs --stamp
node test/voyages.mjs
node test.mjs
```
