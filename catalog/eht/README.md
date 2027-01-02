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

## Black hole plunge

Choose **Fall in** on either black hole or open **Journeys → Black hole plunge**. [Cross the Sgr A* horizon](https://yuyu5333.github.io/observable-universe/#flight=infall&t=72&play=0&signals=1), [look back inside M87*](https://yuyu5333.github.io/observable-universe/#flight=infall&hole=m87-star&view=out&t=86&play=0), or drag to inspect any direction. **Rim** aims near the angular edge of the shadow. **Signals** compares your clock with the arrival of outward light pulses at a distant receiver.

### Measurements and assumptions

The inferred masses above set the scales of length and time. The EHT images remain separate observations. The plunge is a theoretical simulation with the same radial path at either mass. We use the [IAU nominal solar mass parameter](https://www.iau.org/common/Uploaded%20files/IAUGA2015-Resolution-B3-recommended-nominal-conversion.pdf) of 1.3271244 × 10¹¹ km³/s² and the [speed of light](https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/C/cspice/clight_c.html) of 299,792.458 km/s.

The idealized spacetime has zero spin and no charge. The camera follows a radial geodesic with specific energy 1 (rest at infinity). The film starts at 21 horizon radii. The gas orbits in a thin plane tilted by 0.246 radians to the radial line. Its inner edge is at 3 horizon radii. The photon sphere is at 1.5. The camera stops at 0.14 before reaching the singularity. The model does not describe survival or predict what a real instrument would transmit from inside.

### Clocks

Write distances in GM/c² and time in GM/c³. In these units the Schwarzschild radius Rₛ is 2. The inward radial derivative with respect to camera proper time is −√(2/r). The remaining proper time to the classical singularity is √2 r^(3/2) / 3. At the horizon this is 4/3 in model units, or approximately 26.3 seconds for the smaller mass and 11 hours 51 minutes for the larger one.

For outgoing radial pulses, put x = √(r/2). At r > 2 the received frequency divided by the emitted frequency is 1 − 1/x. The elapsed arrival time at infinity is the difference F(x_start) − F(x), where F(x) = 4(x³/3 + x²/2 + x + ln(x − 1)). Both clocks use the first displayed pulse as their origin. The receiver’s time diverges as r approaches 2 from outside. At and inside the horizon there is no arrival. Incoming light from outside can still reach the falling camera.

### Lensing and rendering

Let θ be the angle from the inward radial direction in the camera’s orthonormal frame. For a past-directed unit ray the initial inverse radius is u = 1/r and its angular derivative is (cos θ − √(2/r)) / (r sin θ). Integrate u″ = 3u² − u by fourth-order Runge–Kutta. No stationary observer at the horizon is required. The critical impact parameter √27 gives an apparent angular shadow radius of about 42.1° at crossing. The chosen field of view varies so the shadow stays in frame.

The renderer recomputes a fan of 1,025 directions with cubic spacing near the shadow edge. The same table feeds WebGL 2 and software projection. Each ray can intersect the disk up to three times. The model includes frequency shifts for circular emitters. Disk emission, color mapping, star brightness, opacity, glare, rotation, speed of playback and the sky orientation are illustrative. Bright HYG directions are mixed with synthetic faint stars and dust. This sky is a visual reference. It does not reconstruct views from either galaxy.

For background see [Hamilton & Polhemus on interior visualization](https://arxiv.org/abs/0903.4717), [Riazuelo on ray tracing](https://arxiv.org/abs/1511.06025), [Chang & Zhu on freely falling observers](https://arxiv.org/abs/1911.02190) and [NASA’s black hole simulation](https://science.nasa.gov/universe/new-nasa-black-hole-visualization-takes-viewers-beyond-the-brink/). Run `node test/voyages.mjs` to check the two clocks, null constraint, angular shadow, a smaller-step reference solution, repeated disk images and camera turns.

## Separate hypothetical demonstration

[Wormholes](https://www.einstein-online.info/en/explandict/Wormhole/) remain hypothetical. No position, distance or catalog identifier is assigned to the demonstration. It links two synthetic skies with a static, spherically symmetric Ellis geometry. In units of the throat radius, the area of a sphere at signed radial coordinate ℓ is 4π(1 + ℓ²). A ray arriving at local angle θ has impact parameter b = √(1 + ℓ²) sin θ. A ray directed inward reaches the other sky when b < 1.

The full outward-and-return angular change for b > 1 is 2K(1/b), where K takes the elliptic modulus. For a through-going ray it is 2bK(b). The finite observer correction integrates the outward segment with Carlson’s symmetric elliptic integral. The camera travels from ℓ = 3.35 to −3.35 and turns to face the mouth after crossing. Each frame uses a stationary observer at the camera position. Motion, star fields, colors, glow and travel time are illustrative. No physical reachability is implied. See [Nakajima and Asada on Ellis light deflection](https://arxiv.org/abs/1204.3710).
