# Andromeda through Hubble

This extract contains 76,600 distinct stellar sources in a circular field with a radius of 120 arcseconds. The center is the Andromeda Project cluster AP 1184 at J2000 right ascension 11.645191° and declination +42.195580°. The field also contains AP 1820 (B488-G324).

## Observations and attribution

- The NASA/ESA Hubble Space Telescope observed this field for the [Panchromatic Hubble Andromeda Treasury (PHAT)](https://archive.stsci.edu/hlsp/phat). The Space Telescope Science Institute operates the archive under NASA contract NAS 5-26555. The optical measurements come from the Advanced Camera for Surveys.
- The stellar photometry comes from [Williams et al. (2014), ApJS 215, 9](https://doi.org/10.1088/0067-0049/215/1/9), [VizieR J/ApJS/215/9, Table 5](https://doi.org/10.26093/cds/vizier.22150009). Only Table 5 was queried for stellar entries. Table 6 contains artificial-star tests and is excluded.
- The field center comes from [Johnson et al. (2015), ApJ 802, 127](https://doi.org/10.1088/0004-637X/802/2/127), [VizieR J/ApJ/802/127, Table 2](https://doi.org/10.26093/cds/vizier.18020127). The cluster positions identify the field and do not add any stars to the extract.
- The [VizieR catalog service](https://doi.org/10.26093/cds/vizier) at CDS, Strasbourg, France, supplied the data through its Harvard mirror. The source metadata points to the [VizieR terms](https://cds.unistra.fr/vizier-org/licences_vizier.html). This extract makes no independent licensing claim over the underlying measurements.

## Selection and limitations

Both F475W and F814W must have a true good-star flag (`q_F475W` and `q_F814W`) and a signal-to-noise ratio of at least 15 (`s_F475W` and `s_F814W`). Every pair of coordinates is unique. The two-band cuts bias the sample toward well-measured objects. Crowding, extinction and faintness affect completeness. Residual blends, foreground stars, background objects and false detections remain possible.

Coordinates give directions on the sky. They do not measure the individual stars’ distances or establish membership in M31 or AP 1184. Any placement along the line of sight and any rendered stellar radii are illustrative.

## Fields and identifiers

`phat.js` assigns a flat JavaScript array to `window.M31_HST`. Each four-number record has the following fields.

| Offset | VizieR field | Units |
| --- | --- | --- |
| 0 | RAJ2000 | J2000 right ascension in degrees |
| 1 | DEJ2000 | J2000 declination in degrees |
| 2 | F475W | ACS apparent Vega magnitude |
| 3 | F814W | ACS apparent Vega magnitude |

The color index is F475W minus F814W. Smaller magnitudes indicate brighter detections within each band. The array preserves all ten decimal places of the VizieR coordinates and all three decimals of the magnitudes. This precision describes the published formatting. Actual astrometric and photometric errors are larger.

Sources are ordered by ascending F475W, then F814W, right ascension and declination. A label such as “PHAT field #22” refers to the one-based position within this extract. The source catalog does not assign that number. Record number n starts at array offset 4 × (n − 1). Use the original coordinates and the catalog reference for cross-identification.

For example, [look up field #22 in Table 5](https://vizier.cfa.harvard.edu/viz-bin/asu-tsv?-source=J/ApJS/215/9/table5&-c=11.6448128193%20%2B42.1951209731&-c.rs=0.05). A separate 0.05-arcsecond search returned one match. Its F475W and F814W magnitudes are 18.802 and 18.855, with signal-to-noise ratios of 890.5 and 742.3. Its angular separation from the field center is 1.936 arcseconds.

## Reproducibility

Run `python3 build.py` from this directory. It uses the Python standard library and requests about 4.75 MB of tab-separated data. To process a saved response, use `python3 build.py field.tsv`. The script checks catalog identity, units, angular limits, quality flags, signal-to-noise, row count and unique positions. It rejects a changed or truncated catalog. The 150,000-row query limit exceeds the selected sample size.

The encoder stores every record as 18 base-36 characters. Two six-character integers encode angular offsets from 11.60° and +42.16° in units of 10⁻¹⁰ degrees. Two three-character integers contain the magnitudes in units of 0.001 mag. The file decodes locally without external dependencies. All 306,400 decoded numeric values were checked against the sorted VizieR query.

SHA-256 of the generated file is `39706b4b913f05defbfda9299f8ad41650c59f36863b3ca67c966fbe0a0aa826`.
