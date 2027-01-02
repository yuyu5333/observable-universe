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

## What is simulated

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
