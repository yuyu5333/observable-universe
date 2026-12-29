# M31 surface brightness at 3.4 μm

The field represents WISE W1 observations of Andromeda and its surroundings from [Leroy et al. (2019), ApJS 244, 24](https://doi.org/10.3847/1538-4365/ab3925) and [z0MGS DR1, NASA/IPAC IRSA](https://doi.org/10.26131/IRSA6). The [PGC 2557 data release](https://irsa.ipac.caltech.edu/data/WISE/z0MGS/images/PGC2557.html) provides the [W1 FITS array](https://irsa.ipac.caltech.edu/data/WISE/z0MGS/images/PGC2557/PGC2557_w1_gauss15.fits) used here, with a Gaussian beam of 15 arcseconds FWHM. WISE is a joint project of UCLA and JPL/Caltech with NASA funding.

## Coordinates and values

Load `m31-flux.js` for `window.M31_FLUX`. The array `data[y * width + x]` holds signed surface brightness in MJy/sr. The 1024 × 1024 field covers 3.12889° along each tangent-plane axis. The TAN projection has an equatorial J2000 tangent point at RA 10.684650°, Dec +41.268978°. Zero-based sample coordinates increase toward west in x and north in y.

For sky coordinates transformed to gnomonic offsets ξ east and η north in degrees about this tangent point, use `x = x0 - ξ / degPerPixel` and `y = y0 + η / degPerPixel`. The reference position is `(x0, y0) = (511.5, 511.75)`, and `degPerPixel = 11 / 3600`. For a normalized texture with samples centered in texels, use `((x + 0.5) / 1024, (y + 0.5) / 1024)`.

## Sampling and accuracy

The input array has 5820 × 5820 double-precision measurements at 5.5″ spacing. The extractor requests only the central field by HTTP byte range. Each output sample averages adjacent columns 1886 + 2x and 1887 + 2x in row 1886 + 2y, all zero-based. Sampling alternate rows creates a quarter-sample offset in y, included in the reference point above. No synthetic values or inferred depths are added.

The byte encoding uses `q = round(20 × asinh(I / 0.008)) + 44` for brightness I. The decoder returns Float32 values. Over all 1,048,576 samples, absolute rounding error divided by `hypot(I, 0.008)` stays below 0.026. Small negative sky fluctuations are preserved. The FITS header reports 0.003878 MJy/sr RMS and flags saturation in the parent footprint. Foreground stars, other galaxies and possible saturation remain in the data. For quantitative analysis, consult the original FITS and masks.

## Reproduction

Run `python3 build-surface.py` with Python 3 and curl. It requests about 17 MB of FITS data, verifies the header and digest, then writes the local script. A local binary cache of the selected source rows, in original big-endian order, may be passed as an optional argument. Viewing requires no network access.
