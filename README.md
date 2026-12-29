# COSMOS · Universe Atlas

[Open the interactive atlas](https://yuyu5333.github.io/observable-universe/)

Explore a continuous 3D atlas from planetary orbits to the observable horizon. Try searching for `M31`, `Saturn`, or `GN-z11`. Select a marker to read about the object, then use **Fly closer** to orbit it. The address bar stores the camera and visible layers so you can share a view.

## Explore Andromeda

Select **Explore Andromeda** or follow the M31 label in the Local Group. Press **Fly in** once to pass through a Hubble field and stop at the simulated orbits around a spectroscopically confirmed M31 red supergiant. Pause anytime. To choose the target yourself, use **Enter star field**, select a plotted source and choose **Fly to simulated system**. Select a planet and choose **Approach planet**. Use the flight bar to return to the disk or Local Group. The original route to the Solar System is still available outside M31.

Search for `LGGS J004633.50+421109.4` or `PHAT #22` to try different sources. The latter number is an index in this extract. The address bar saves the chosen host, planet, radius, viewing direction, pan and layer settings. Append `#m31=7401` to the atlas URL for the default disk view.

In the WebGL disk view, use **3.4 μm** and **12 μm** to compare the WISE bands from the same camera position. Each view uses a false-color scale and the inferred disk plane. Foreground stars may appear stretched. **Composite** restores the three-dimensional lighting. The atlas saves the band in the URL and blends the stellar surveys back in as you approach.

### What the data support

- **Observed.** The [LGGS extract](catalog/m31-wide/README.md) contains 120,708 measured sources, including 641 classified as M31 members in the survey. Their J2000 directions and V and B−V photometry are preserved. The [Hubble PHAT field](catalog/m31-hst/source.md) adds deeper F475W and F814W measurements for 76,600 sources in a 120-arcsecond radius around AP 1184. The two surveys can include the same stars. No combined unique-star count or cluster membership is inferred. Each source card links to a VizieR query using its LGGS name or Hubble coordinates.
- **Observed infrared light.** The aligned [WISE W1](catalog/m31-surface/README.md) and [W3](catalog/m31-surface/W3.md) surface brightness grids use [Leroy et al. (2019)](https://doi.org/10.3847/1538-4365/ab3925) and [z0MGS DR1](https://doi.org/10.26131/IRSA6). The WebGL model resamples the TAN projection on the disk and compresses its dynamic range. W1 contributes a warm glow. W3 traces the 12 μm emission used for simulated shadows and highlights. The 12 μm signal includes stellar light. Its color and opacity in this scene carry no quantitative dust measurement. The blue channel highlights concentrations of blue LGGS sources. The galaxy view tapers the edges of the survey footprint. The Canvas fallback shows catalog points with a simple glow.
- **Inferred.** The camera uses an M31 distance of approximately 2.5 million light-years. We intersect each observed direction with a plane through [the adopted center](https://www.aanda.org/articles/aa/pdf/2019/03/aa34748-18.pdf#page=9), using [a position angle of 38° and inclination of 77°](https://www.aanda.org/articles/aa/pdf/2018/03/aa30597-17.pdf#page=7) with the northwest side nearer. This geometry estimates depth. It does not measure the distances of individual stars. The display palette follows the color indices qualitatively.
- **Simulated.** An optional thickness moves each source only along its observed sightline. The lighting, photospheres, planets, rings and orbits are illustrative. All M31 planets in the atlas are fictional. Model systems use fixed orbital phases, enlarged bodies and a reproducible seed per source. The displayed orbital radii are model parameters in AU. Choose **Layers → Simulated structures** to hide them and flatten the stellar depth distribution to the inferred plane. Disable **Background stars** to hide decorative points.

## Navigation

| Action | Control |
| --- | --- |
| Rotate | Drag or use the arrow keys |
| Continuous flight | Click **Fly in** or **Fly out**. Click **Pause** to stop anywhere. |
| Fly toward the Sun or outward | Hold W or S, scroll, pinch, or hold + or − |
| Go to a scale | Select a bookmark, drag to any point on the ruler, or press 1–7 |
| Move along the current line of sight | Shift + W/S forward and back, A/D left and right, Q/E up and down |
| Pan | Right-drag or hold Shift while dragging |
| Reset the current view | R |
| Start or stop rotation | Space |
| Search | / |
| Hide or restore the interface | I |

## How to read the views

One perspective camera navigates a shared light-year coordinate system. The target moves smoothly from the Sun to the Galactic Center, the Local Group and back toward the observer. The default flight follows a continuous route to the Sun and back. Selecting Andromeda branches toward the selected M31 source. Panning and object close-ups blend into this route during flight. Shift + W/S preserves the exact viewing ray, which may miss the Solar System. The ruler interpolates the viewing radius logarithmically within each pair of bookmarks. The intervals are not equally spaced in light-years. **ly** means light-years. **AU** means astronomical units.

- **Solar System** uses a square-root mapping for orbital radii. The phase angles are illustrative and body sizes are enlarged. This view does not give live planetary positions. The [Kuiper Belt](https://science.nasa.gov/solar-system/kuiper-belt/facts/) and the hypothetical [Oort Cloud](https://science.nasa.gov/solar-system/oort-cloud/facts/) use simulated distributions.
- **Nearby Stars** uses a distance-limited view of the [HYG v4.0 extract](catalog/stars/source.md). Its 24,577 rows include bright stars outside the initial field. Marker colors approximate B−V.
- **Milky Way** and **Local Group** combine selected sky coordinates and distances with procedural galaxy illustrations. Galaxy sizes are enlarged for visibility. The simulated disk lighting, dust, nebulae, clusters and quasar interiors are artistic interpretations. Most planet close-ups use a rotating sphere with shading that faces the projected Sun. The Sun and Mercury use fixed surface illustrations.
- **Nearby Galaxies** and **Cosmic Web** show subsets of the [2MRS extract](catalog/galaxy-source.md). Its 43,390 estimated distances use a low-redshift Hubble approximation. The gap near the Milky Way reflects survey selection.
- **Observable Universe** shows the particle horizon and last-scattering surface at approximate present-day comoving radii of 46.1 and 45.2 billion light-years. The filament field illustrates morphology. The highlighted galaxies and quasars use approximate measured directions and inferred distances. The background stars are decorative.

For details, see [landmarks and distance methods](landmarks-sources.md), [MIT's cosmology calculations](https://web.mit.edu/8.286/www/quiz22/q3sols-euf22.pdf#page=15) and [NASA's overview of cosmic structure](https://science.nasa.gov/universe/galaxies/large-scale-structures/). Use **Layers** to hide the background or simulated structures. In addition to named landmarks, the search accepts M31 source identifiers.

## Run locally

Open `index.html` with the rest of the source tree intact. The viewer uses WebGL with a Canvas fallback and runs without a server, API keys or external scripts. For a portable offline file, run `node build.mjs` and open `dist/index.html`. No dependency installation is needed. GitHub Pages serves the source tree directly from the root of the main branch.

## Data credits

The adapted HYG star catalog by David Nash / Astronexus is distributed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Changes include filtering, coordinate and distance conversions, rounding and sorting. The galaxy data use the 2MASS Redshift Survey by Huchra et al. (2012), provided by NASA GSFC HEASARC. The catalog directories include attribution, selection rules and optional Python rebuild scripts. The scripts retrieve only the specified public archives when no local archive path is supplied.
