# Black hole observations and simulations

## Event Horizon Telescope images

**Credit for both images — EHT Collaboration**. ESO distributes these images under [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/). See its [copyright notice](https://www.eso.org/public/copyright/). COSMOS removes optional file metadata and scales each image for display. The JPEG scans are unchanged. The atlas links the credit and license directly beneath each image.

| Target | ESO image page | Original JPEG | Public release |
| --- | --- | --- | --- |
| Sagittarius A* | [First image of our black hole](https://www.eso.org/public/images/eso2208-eht-mwa/) | [eso2208-eht-mwa.jpg](https://cdn.eso.org/images/screen/eso2208-eht-mwa.jpg) · 1280 × 1280 | [12 May 2022](https://www.eso.org/public/news/eso2208-eht-mw/) |
| M87* | [First image of a black hole](https://www.eso.org/public/images/eso1907a/) | [eso1907a.jpg](https://cdn.eso.org/images/screen/eso1907a.jpg) · 1280 × 746 | [10 April 2019](https://www.eso.org/public/news/eso1907a/) |

The EHT combined radio measurements from observatories around Earth during the April 2017 campaign. Each reconstruction represents a distribution of brightness at millimeter wavelengths. The orange palette encodes intensity. The central depression is a shadow. The event horizon does not emit light. Sagittarius A* varies rapidly, and its published image combines many reconstructions. The atlas displays the two images at independent scales.

To reproduce the files, place both original JPEGs in a separate directory. From the repository root run `node catalog/build-maps.mjs eht DIRECTORY`. The script checks SHA-256 digests, removes optional metadata and writes filenames that include the first twelve characters of the resulting digests. The online viewer requests only the selected image. The single-file build embeds both.

## Interactive model

The host directions link to the Galactic Center and M87. The approximate masses of four million and 6.5 billion solar masses come from the release notes linked above. Each close-up uses a separate magnification. Its orientation, disk texture, brightness and motion are illustrative. The model does not attempt a fit to the EHT images.

The renderer uses units of GM/c². It integrates null geodesics of a non-spinning black hole from a distant observer, with a fourth-order Runge–Kutta step for the reciprocal radius. The critical impact parameter is 3√3. For each screen direction it tests two crossings of the disk plane, estimates a frequency shift for circular motion, then applies an artistic emission and color response. The disk fades near 6 and 34 GM/c². The enhanced rim, background stars, time scale and relative strengths of the two images are display choices. Both render paths use the same ray table. The model omits spin, absorption, time delays and plasma dynamics.

For background, see [Gralla, Holz and Wald on shadows and rings](https://arxiv.org/abs/1906.00873) and [NASA’s explanation of an accretion disk](https://science.nasa.gov/svs/black-hole-with-accretion-disk-visualization/).

## Separate hypothetical demonstration

[Wormholes](https://www.einstein-online.info/en/explandict/Wormhole/) remain hypothetical. No position, distance or catalog identifier is assigned to the demonstration. It links two synthetic skies with a static, spherically symmetric Ellis geometry. In units of the throat radius, the area of a sphere at signed radial coordinate ℓ is 4π(1 + ℓ²). A ray arriving at local angle θ has impact parameter b = √(1 + ℓ²) sin θ. A ray directed inward reaches the other sky when b < 1.

The full outward-and-return angular change for b > 1 is 2K(1/b), where K takes the elliptic modulus. For a through-going ray it is 2bK(b). The finite observer correction integrates the outward segment with Carlson’s symmetric elliptic integral. The camera travels from ℓ = 3.35 to −3.35 and turns to face the mouth after crossing. Each frame uses a stationary observer at the camera position. Motion, star fields, colors, glow and travel time are illustrative. No physical reachability is implied. See [Nakajima and Asada on Ellis light deflection](https://arxiv.org/abs/1204.3710).
