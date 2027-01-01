# OGLE variable stars in two Magellanic fields

The viewer compares the angular distributions of classical Cepheids (blue) and RR Lyrae stars (gold). Each point maps to one selected entry from the [OGLE Collection of Variable Stars](https://ogle.astrouw.edu.pl/main/collections.html). The two fields contain **47,669 entries**. The filters operate on the same camera and save the selected class in the view URL.

## Data sources and credits

Credit goes to the **Optical Gravitational Lensing Experiment (OGLE)**, Warsaw University Observatory. This visualization uses the J2000 directions and classifications from the four linked identification tables. The original publications and subsequent updates are by Soszyński et al.

- [Classical Cepheids in the Magellanic System](https://arxiv.org/abs/1601.01318), 2015, Acta Astronomica 65, 297.
- [Over 45,000 RR Lyrae Stars in the Magellanic System](https://arxiv.org/abs/1606.02727), 2016, Acta Astronomica 66, 131.
- [The 2017 collection update](https://arxiv.org/abs/1706.09452), Acta Astronomica 67, 103.
- [The 2019 collection update](https://arxiv.org/abs/1907.02073), Acta Astronomica 69, 87.

| Field | Classification | Archive rows | Selected |
| --- | --- | ---: | ---: |
| Large Magellanic Cloud | [Classical Cepheids](https://ogle.astrouw.edu.pl/ogle/ogle4/OCVS/lmc/cep/ident.dat) | 4,713 | 4,645 |
| Large Magellanic Cloud | [RR Lyrae](https://ogle.astrouw.edu.pl/ogle/ogle4/OCVS/lmc/rrlyr/ident.dat) | 41,471 | 34,882 |
| Small Magellanic Cloud | [Classical Cepheids](https://ogle.astrouw.edu.pl/ogle/ogle4/OCVS/smc/cep/ident.dat) | 4,954 | 4,754 |
| Small Magellanic Cloud | [RR Lyrae](https://ogle.astrouw.edu.pl/ogle/ogle4/OCVS/smc/rrlyr/ident.dat) | 6,835 | 3,388 |

The identification files can change when the survey revises an entry. Their exact SHA-256 digests are in [build-variables.py](build-variables.py).

## How to read the view

**Observed.** The archive supplies the sky directions and classifications. The sample uses circular fields of view. A star’s presence in a field does not establish galaxy membership. Projection, foreground variables, survey coverage and selection affect the apparent patterns. This sample includes only two classes of stars.

**Inferred.** Each measured ray intersects a plane perpendicular to the adopted center direction. The distances match the [atlas landmarks](../landmarks/landmarks-sources.md). The field diameters follow the approximate extents in [NASA’s universe glossary](https://science.nasa.gov/universe/glossary/).

| Field | Center RA | Center Dec | Adopted distance | Field radius |
| --- | ---: | ---: | ---: | ---: |
| LMC | 80.894° | −69.756° | 160,000 ly | 16,000 ly |
| SMC | 13.187° | −72.829° | 200,000 ly | 9,000 ly |

**Simulated.** With Simulated structures enabled, a fixed seed adds depth along each line of sight and a soft halo around each point. Turn the layer off to inspect the planar projection. Color distinguishes classes. The contrast, brightness and dot size are for visibility. No measured luminosity, period, light curve or individual stellar distance is encoded.

## Encoding and reproduction

The builder reads the coordinates from each identification file. It retains rows with positive forward projection and tangent-plane radius no greater than the field radius. Each pair of east and north offsets is normalized by that radius, multiplied by 32,767 and rounded to two signed little-endian 16-bit integers. The four blocks follow the order of the table. The maximum angular error from this packing was under 0.45 arcseconds in the LMC field and 0.20 arcseconds in the SMC field when checked against all selected input rows.

Run `python3 catalog/magellanic/build-variables.py` from the project root to fetch the four public tables. To work offline, pass a directory containing `lmc-cep-ident.dat`, `lmc-rrlyr-ident.dat`, `smc-cep-ident.dat` and `smc-rrlyr-ident.dat` as the first argument. The builder uses the Python standard library, checks each input and writes only `variables.js`. Run `node build.mjs --stamp` followed by `node test.mjs`.
