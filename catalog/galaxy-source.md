# Nearby galaxies in 2MRS

The 43,390 points in `galaxy-data.js` come from [Huchra, Macri, Masters et al. (2012), *The 2MASS Redshift Survey—Description and Data Release*, ApJS 199, 26](https://arxiv.org/abs/1108.0669), Table 3, via [NASA HEASARC, TWOMASSRSC](https://heasarc.gsfc.nasa.gov/W3Browse/all/twomassrsc.html). This layer has no synthetic points.

## Interpretation

- Read `window.GALAXIES` in consecutive triples of right ascension (J2000 degrees), declination (J2000 degrees) and estimated distance (million light-years), nearest first.
- Of 44,599 entries, 43,533 have measured redshifts. We use barycentric radial velocities strictly above 500 km/s and redshifts below 0.1. The lower cut excludes the slowest and approaching objects, for which local motions can dominate.
- We adopt the first-order Hubble relation with H₀ = 70 km/s/Mpc and 3.26156 million light-years per Mpc. The resulting radial coordinates span 23.5 to 1,389.5 million light-years. Rounding to 0.1 million light-years and 0.0001° is for compact display. It does not measure physical accuracy.
- Peculiar velocities and the observer's motion shift the inferred distances, especially nearby, and can stretch clusters along the line of sight. No flow model or higher-order cosmological correction was applied. A named landmark with an independent distance can therefore appear offset from its survey point.
- The infrared brightness limit favors luminous galaxies at greater distances. The survey covers about 91% of the sky, omitting a band near the Milky Way. Neither the gap nor the declining density at large distances should be read as a physical edge or void.

## Selecting a galaxy

Each string in `window.TWOMASS_SOURCES` matches one triple in `window.GALAXIES`. The pipe-separated fields give the coordinate suffix after `2MASS J`, barycentric radial velocity in km/s, morphology code, projected axis ratio, base-10 logarithm of the K20 semimajor axis in arcseconds and an optional short alias. The export normalizes selected Messier, NGC, IC and UGC names. Search accepts `2MASS J08015322+5044135` and `NGC 2500` for the same row. Saved identifiers encode the declination sign with `p` or `m`.

The survey layer contains all 43,390 points. Depth and brightness cuts determine which ones are visible for selection. The model estimates the semimajor radius from the angular size and the redshift distance. A broad morphology class and the projected axis ratio guide the illustration. The position angle, inclination, internal light distribution and colors are simulated. Unclassified galaxies receive a diffuse envelope. These data do not resolve individual stars or planetary systems.

## Data credits

The High Energy Astrophysics Science Archive Research Center (HEASARC) at NASA Goddard's Astrophysics Science Division provided the catalog under its [free-use policy](https://heasarc.gsfc.nasa.gov/docs/heasarc/data_policy.html). This visualization uses [2MASS](https://irsa.ipac.caltech.edu/Missions/2mass.html) products from the University of Massachusetts and IPAC at Caltech, funded by NASA and the US National Science Foundation. For research use, consult the archive field `ref_radial_velocity` and Table 4 of the paper for original measurement credits. See the linked archive and mission pages for their requested publication acknowledgments.

## Rebuild

Run `python3 build-galaxies.py` from this directory to fetch the [3.4 MB source archive](https://heasarc.gsfc.nasa.gov/FTP/heasarc/dbase/tdat_files/heasarc_twomassrsc.tdat.gz) and regenerate the local JavaScript. Alternatively, pass the path to that compressed file as the sole argument. The script verifies the September 30, 2020 snapshot against its SHA-256 digest, validates the row counts and requires only the Python standard library. The viewer works offline without this step.
