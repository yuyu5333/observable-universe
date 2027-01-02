# A star’s life

Open [the birth of a star](https://yuyu5333.github.io/observable-universe/#flight=star), or visit the Sun and select **Life cycle**. Switch the initial mass to compare the paths through hydrogen and helium burning. Try the [core cutaway](https://yuyu5333.github.io/observable-universe/#flight=star&mass=2&view=core&t=59&play=0) and [a possible core collapse](https://yuyu5333.github.io/observable-universe/#flight=star&mass=15&t=76&play=1). A one-solar-mass model represents a star like the Sun. It does not attempt to fit the Sun’s individual history.

## Stellar evolution models

The three tracks come from [MIST v1.2](https://mist.science/model_grids.html), computed with MESA revision 7503. We use the nonrotating solar-scaled grid with initial helium mass fraction 0.2703, metal mass fraction 0.0142857, [Fe/H] = 0 and [α/Fe] = 0. See [Choi et al. (2016)](https://arxiv.org/abs/1604.08592) for the models and [Dotter (2016)](https://arxiv.org/abs/1601.05144) for equivalent evolutionary points (EEPs).

| Initial mass | EEPs | Age at last point | What is covered |
| --- | ---: | ---: | --- |
| 1 M☉ | 1,710 | 11.4655 billion yr | Into white dwarf cooling |
| 2 M☉ | 1,710 | 1.3427 billion yr | Into white dwarf cooling |
| 15 M☉ | 808 | 13.8228 million yr | Late core carbon burning |

All 4,228 points are retained. The browser interpolates age, stellar mass and central mass fractions linearly between adjacent EEPs. Luminosity, effective temperature and radius are interpolated in base-10 log space. Units are years, solar masses, solar luminosities, kelvin and solar radii. The file stores age to 0.01 years, the integer MIST phase and the other fields to five decimal places. These are packing precisions. Model and measurement uncertainties are much larger.

The 104-second clock uses a monotone cubic curve through selected EEPs. It slows down during short stages. The three paths reach EEPs 202, 454, 605 and 707 together at 14, 37, 50 and 65 seconds, respectively. The actual ages can differ by billions of years. Open **Data & model** for a less rounded age. Core percentages use `center_h1`, `center_he4`, `center_c12` and `center_o16`. They need not sum to 100%.

## Observational comparison

On the [Hertzsprung–Russell diagram](https://yuyu5333.github.io/observable-universe/#flight=star&view=hr&t=24&play=0), effective temperature decreases to the right and luminosity increases upward. The line traces one model. Each dot represents a separate Gaia DR3 source. Tap the line to seek or a dot to show its exact catalog ID. A selected source can be shared in the URL.

The [Gaia DR3](https://arxiv.org/abs/2208.00211) sample contains 2,715 sources with well-determined parallaxes and published [GSP-Phot temperatures and FLAME luminosities](https://gea.esac.esa.int/archive/documentation/GDR3/Gaia_archive/chap_datamodel/sec_dm_astrophysical_parameter_tables/ssec_dm_astrophysical_parameters.html). These estimates depend on models. The filters and availability of parameters introduce selection effects. Use the dots to locate stars on the diagram, not to estimate relative lifetimes or population densities. Temperatures are rounded to a kelvin and log luminosities to 0.0001 dex. IDs are strings to preserve all digits.

We acknowledge ESA’s Gaia mission and the Gaia Data Processing and Analysis Consortium (DPAC) for the observations and processing. National institutions taking part in the Gaia Multilateral Agreement fund DPAC.

## Visual interpretation

- The stars, disks, plasma, spots, prominences and winds use procedural geometry and illustrative colors. The camera scales radii nonlinearly and smooths rapid variations over a short shutter interval. The numerical readout and diagram follow the unsmoothed model.
- The cutaway shows a schematic interior. Shell thicknesses, rotation and brightness are artistic. No interiors or nuclear reactions were photographed.
- For 1 and 2 M☉, the nebula is lit as the core heats up. The gas fades between about 12,500 and 53,500 model years after EEP 1530, where the core is exposed and the effective temperature is near 30,000 K. This is a visual approximation to [the short luminous phase of planetary nebulae](https://science.nasa.gov/missions/hubble/hubble-sees-an-aging-star-wave-goodbye/).
- At 15 M☉, **all track readouts end at 77 seconds**. The H–R marker stops at EEP 808. Later burning stages are skipped. The collapse, explosion and beamed neutron star illustrate [one possible outcome](https://science.nasa.gov/mission/webb/star-lifecycle/). The gas and beams draw qualitative inspiration from [Webb’s view of the Crab Nebula](https://science.nasa.gov/asset/webb/tour-the-crab-nebula/). Nothing in the model identifies a particular observed remnant or predicts its light curve.

## Rebuild

1. Extract `00100M.track.eep`, `00200M.track.eep` and `01500M.track.eep` from the [MIST archive](https://mist.science/data/tarballs_v1.2/MIST_v1.2_feh_p0.00_afe_p0.0_vvcrit0.0_EEPS.txz) into an input directory. The archive SHA-256 is `a445d926c1765e951eb1bf6811dbfb14635725efcf63aaaa883d02f36cc58741`.
2. Use [ESA’s TAP service](https://gea.esac.esa.int/tap-server/tap/sync) with `REQUEST=doQuery`, `LANG=ADQL`, `FORMAT=csv` and the following `QUERY`. Save the response as `gaia_hr.csv` in the same directory.

```sql
SELECT s.source_id, a.teff_gspphot, a.lum_flame
FROM gaiadr3.gaia_source AS s
JOIN gaiadr3.astrophysical_parameters AS a ON s.source_id=a.source_id
WHERE s.random_index < 50000
  AND s.parallax_over_error > 8
  AND s.ruwe < 1.4
  AND a.teff_gspphot>0
  AND a.lum_flame>0
ORDER BY s.source_id
```

3. From the repository root, run the builder and tests.

```sh
node catalog/stellar/build.mjs path/to/inputs
node build.mjs --stamp
node test/voyages.mjs
node test.mjs
```

The builder checks each file digest, field list and row count. Changes to archive formatting can also change a digest. Inspect differences before regenerating. The atlas downloads a local snapshot only when opening this journey.
