# Landmark catalog and distance estimates

The map highlights 48 objects and regions, from Proxima Centauri to some of the earliest galaxies. A marker shows one representative position for an extended object such as a nebula or galaxy cluster. Searching for a related planet, structure or sky field can also bring up its parent entry.

## Reading the coordinates

- `ra` and `dec` are approximate J2000 equatorial coordinates in degrees. Multiply right ascension in hours by 15 to get degrees. The map omits proper motion, annual parallax and observer motion. At stellar distances, the Sun and Earth share an origin.
- `ly` gives the estimated distance from Earth in light-years. Nearby objects use published catalog values or individual distance measurements. Local motions can skew redshift estimates for nearby galaxies and clusters. Different measurements may disagree.
- The 12 entries with a redshift `z`, starting with the Shapley Supercluster, use **present-day radial comoving distance**. The flat ΛCDM model follows the [Planck 2018 cosmological parameters](https://arxiv.org/abs/1807.06209) with H₀ = 67.4 km/s/Mpc, Ωₘ = 0.315, an approximate radiation density Ωᵣ = 0.000092 and ΩΛ = 1 − Ωₘ − Ωᵣ. It neglects peculiar velocities, gravitational redshift and changes in the behavior of neutrinos over time.
- To reproduce those distances, integrate `(c / H₀) / √[Ωᵣ(1+z)⁴ + Ωₘ(1+z)³ + ΩΛ]` from zero to the observed redshift. Convert at 3,261,564 light-years per Mpc and round to three significant figures. Measurement uncertainties vary by source.

Space expanded while the light was traveling. Light from GN-z11 took about 13.4 billion years to reach us, yet its comoving distance today is about 31.8 billion light-years.

## Nearby stars and the Milky Way

| Objects | Sources and adopted distances |
| --- | --- |
| Stellar positions and distances | [CDS SIMBAD](https://simbad.cds.unistra.fr/simbad/sim-fid) provides coordinates and cross-identifications. Nearby stars draw on the [10 parsec sample by Reylé et al.](https://www.aanda.org/articles/aa/pdf/2021/06/aa40985-21.pdf). Binary systems use a representative position. |
| Planet hosts | [TRAPPIST-1 in the NASA Exoplanet Archive](https://exoplanetarchive.ipac.caltech.edu/overview/trappist-1) and [ESO observations of 51 Pegasi](https://www.eso.org/public/news/eso1517/) |
| Betelgeuse | [Joyce et al.](https://arxiv.org/abs/2006.09837) estimate 168 pc, about 550 light-years. [NASA also cites an estimate of about 700 light-years](https://science.nasa.gov/mission/hubble/science/science-behind-the-discoveries/time-travel-observing-cosmic-history/). |
| Nebulae and clusters | The [CDS NGC 2000.0 index](https://vizier.cds.unistra.fr/viz-bin/VizieR?-source=VII/118) and NASA’s Hubble Messier catalog entries for [M45](https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-45/), [M57](https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-57/), [M1](https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-1/), [M16](https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-16/) and [M13](https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-13/) |
| Parallax and orbital distances | The [Orion Nebula](https://arxiv.org/abs/0709.0485) lies about 414 pc away and [Omega Centauri](https://arxiv.org/abs/2012.09196) about 5.24 kpc. The orbit of S2 gives a distance of 8.178 kpc to the [Galactic Center](https://arxiv.org/abs/1904.05721). |

## Nearby galaxies and clusters

| Objects | Sources and adopted distances |
| --- | --- |
| Local Group | [ESO observations of the Magellanic Clouds](https://www.eso.org/public/images/potw2216a/), [NASA’s Andromeda Galaxy entry](https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-31/) and a [Cepheid distance of 840 kpc for Triangulum](https://arxiv.org/abs/2304.00037) |
| Nearby galaxies | NASA’s Hubble entries for [C77](https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-caldwell-catalog/caldwell-77/), [C65](https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-caldwell-catalog/caldwell-65/), [M81](https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-81/), [M82](https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-82/) and [M104](https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-104/). The [red giant measurement for M51](https://arxiv.org/abs/1606.04120) gives 8.58 Mpc. |
| Virgo Cluster | The [ACS Virgo Cluster Survey](https://arxiv.org/abs/astro-ph/0702510) and [NASA’s M87 entry](https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-87/). The map marks the cluster core and M87 separately. |
| Other clusters | [Fornax](https://science.nasa.gov/image-article/apod-2023-november-2-the-fornax-cluster-of-galaxies/), [Perseus](https://science.nasa.gov/image-article/apod-2005-december-30-the-perseus-cluster-of-galaxies/) and [Coma](https://science.nasa.gov/missions/hubble/hubbles-sweeping-view-of-the-coma-cluster-of-galaxies/). The map rounds Coma’s distance to about 100 Mpc. |

The M87 view draws an elliptical light distribution and a jet inspired by [Hubble observations](https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-87/). The jet angle, knots, colors and size are illustrative. The approach magnifies the center to reveal the separate [M87* lens model](catalog/eht/README.md).

## Distances calculated from redshift

| Landmark | z | Observations and coordinates |
| --- | ---: | --- |
| Shapley Supercluster | 0.048 | [Shapley Supercluster Survey](https://arxiv.org/abs/2006.08130) and the [position and redshift of Abell 3558](https://arxiv.org/pdf/1006.4870#page=2) near the core |
| 3C 273 | 0.158 | [ESA Hubble observations](https://esahubble.org/images/opo0303c/) |
| Bullet Cluster | 0.296 | [Gravitational lensing mass map](https://arxiv.org/abs/astro-ph/0608408) and [ESA Webb coordinates](https://esawebb.org/images/bullet-cluster/) |
| 3C 295 Cluster | 0.46 | [X-ray study](https://arxiv.org/abs/astro-ph/9902035) and [LOFAR pointing](https://arxiv.org/pdf/1609.00537#page=3) |
| El Gordo | 0.87 | [Strong lensing analysis](https://arxiv.org/abs/1304.0455) and [ESA Webb coordinates](https://esawebb.org/images/elgordo1/) |
| 3C 9 | 2.012 | [Chandra observations of the jets](https://arxiv.org/abs/astro-ph/0204488) and [radio coordinates](https://arxiv.org/pdf/2105.03467#page=5) |
| SPT0418-47 | 4.2248 | [ALMA observations](https://arxiv.org/abs/2009.01251) and [JWST TEMPLATES coordinates](https://iopscience.iop.org/article/10.3847/1538-4357/ad7501) |
| J0100+2802 | 6.30 | [SDSS J010013.02+280225.8](https://arxiv.org/abs/1909.13512) |
| J1342+0928 | 7.54 | [Neutral hydrogen in the early universe](https://arxiv.org/abs/1712.01860) |
| J0313-1806 | 7.6423 | [Spectroscopy and coordinates](https://arxiv.org/pdf/2101.03179#page=5) |
| GN-z11 | 10.603 | [Webb spectroscopy](https://arxiv.org/abs/2306.09142) and [SIMBAD coordinates](https://simbad.harvard.edu/simbad/sim-id?Ident=%5BOBV2016%5D+GN-z11) |
| JADES-GS-z14-0 | 14.1793 | [ALMA oxygen line redshift](https://arxiv.org/abs/2409.20549) and [STScI target coordinates](https://www.stsci.edu/jwst-program-info/download/jwst/pdf/8544/#page=4) |
