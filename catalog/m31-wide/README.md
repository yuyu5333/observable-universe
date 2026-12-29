# M31 wide-field photometry

The offline layer contains **120,708 sources in the direction of M31**. The Local Group Galaxies Survey (LGGS) observed a 2.2-square-degree region along the major axis of Andromeda. These are point-source detections with angular positions and apparent brightnesses. The survey does not provide individual line-of-sight distances for this layer.

## Provenance

- [Massey et al. (2006), AJ 131, 2478](https://arxiv.org/abs/astro-ph/0602128) describe the Kitt Peak National Observatory 4 m observations, calibration and original catalog.
- [Massey, Neugent & Smart (2016), AJ 152, 62, Table 5](https://arxiv.org/abs/1604.00112) publish revised coordinates and spectroscopic classifications. Section 3 explains why the original LGGS designations can differ from the updated sky positions.
- The data were obtained from [CDS VizieR J/AJ/152/62](https://doi.org/10.26093/cds/vizier.51520062) through the Harvard mirror. The query selects all 371,781 M31 rows from the combined catalog. This project acknowledges the VizieR catalogue access tool at CDS, Strasbourg, France. See [VizieR terms](https://cds.unistra.fr/vizier-org/licences_vizier.html) and [AAS open-access policy](https://journals.aas.org/oa/). The dataset retains its source terms.

## Selection and limitations

The sample requires quality flag `Cwd=I` (predicted contamination below 5%), V uncertainty ≤ 0.100 mag, B−V uncertainty ≤ 0.150 mag and −0.5 ≤ B−V ≤ 2.5 mag. It excludes spectroscopic nonmembers and sources brighter than V = 17 unless spectroscopy confirms membership. These display cuts favor isolated sources and omit portions of crowded star-forming regions. Unconfirmed Milky Way foreground stars and unresolved blends may remain. No missing sources are filled in.

| Catalog membership | Sources |
| --- | ---: |
| 1, M31 member | 641 |
| 2, possible member | 33 |
| 3, unknown | 28 |
| Blank, unclassified | 120,006 |

The selection spans RA 9.25796°–12.17104° and Dec +39.81183°–+42.62186°. The V range is 16.140–23.275 mag. Lower V means brighter in the V passband. B−V is a measured color index affected by extinction. Display colors, sizes and any inferred depth are illustrative.

## Using the offline data

Load `m31-wide.js` as an ordinary script. `window.M31_WIDE` is a flat Float64Array in groups of four, sorted by increasing V then LGGS identifier. The fields are revised J2000 right ascension in degrees, revised J2000 declination in degrees, V magnitude and B−V in magnitudes.

Pass a zero-based **source index** to `window.m31WideId(i)` for the original LGGS designation or `window.m31WideInfo(i)` for the designation, one-sigma magnitude errors `vError` and `bvError`, and membership code (null for blanks). Every 10-byte record preserves the listed positions, magnitudes, errors and original identifier, including seconds fields rounded to 60. The decoder uses stored differences between the identifiers and revised coordinates.

At index 7401, [LGGS J004633.50+421109.4](https://vizier.cfa.harvard.edu/viz-bin/asu-tsv?-source=J%2FAJ%2F152%2F62%2Fcatalog&LGGS=J004633.50%2B421109.4&-out=LGGS,RAJ2000,DEJ2000,Vmag,e_Vmag,B-V,e_B-V,Cwd,Mm,SpT,r_SpT) carries the flags `Mm=1` and `SpT=M1.5I` in the revised table. It is an M31 red supergiant. This classification alone does not assign it to any particular star cluster.

## Rebuild

Run `python3 build-wide.py` in this directory with Python 3 and curl, or pass a local copy of the full tab-separated response as the sole argument. No network access is needed during viewing. The expected SHA-256 of the packed records is `f6a7b9c4a50c4f10eb7ea88144be431eb414b50dea380ba9555ffe3fa2df9611`.
