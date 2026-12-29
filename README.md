# COSMOS · Universe Atlas

[Open the interactive atlas](https://yuyu5333.github.io/observable-universe/)

Explore a continuous 3D atlas from planetary orbits to the observable horizon. Try searching for `M31`, `Saturn`, or `GN-z11`. Select a marker to read about the object, then use **Fly closer** to orbit it. The address bar stores the camera and visible layers so you can share a view.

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

One perspective camera navigates a shared light-year coordinate system. The target moves smoothly from the Sun to the Galactic Center, the Local Group and back toward the observer. Guided flight follows a continuous route to the Sun and back. Panning and object close-ups blend into this route during flight. Shift + W/S preserves the exact viewing ray, which may miss the Solar System. The ruler interpolates the viewing radius logarithmically within each pair of bookmarks. The intervals are not equally spaced in light-years. **ly** means light-years. **AU** means astronomical units.

- **Solar System** uses a square-root mapping for orbital radii. The phase angles are illustrative and body sizes are enlarged. This view does not give live planetary positions. The [Kuiper Belt](https://science.nasa.gov/solar-system/kuiper-belt/facts/) and the hypothetical [Oort Cloud](https://science.nasa.gov/solar-system/oort-cloud/facts/) use simulated distributions.
- **Nearby Stars** uses a distance-limited view of the [HYG v4.0 extract](catalog/stars/source.md). Its 24,577 rows include bright stars outside the initial field. Marker colors approximate B−V.
- **Milky Way** and **Local Group** combine selected sky coordinates and distances with procedural galaxy illustrations. Galaxy sizes are enlarged for visibility. The simulated disk lighting, dust, nebulae, clusters and quasar interiors are artistic interpretations. Most planet close-ups use a rotating sphere with shading that faces the projected Sun. The Sun and Mercury use fixed surface illustrations.
- **Nearby Galaxies** and **Cosmic Web** show subsets of the [2MRS extract](catalog/galaxy-source.md). Its 43,390 estimated distances use a low-redshift Hubble approximation. The gap near the Milky Way reflects survey selection.
- **Observable Universe** shows the particle horizon and last-scattering surface at approximate present-day comoving radii of 46.1 and 45.2 billion light-years. The filament field illustrates morphology. The highlighted galaxies and quasars use approximate measured directions and inferred distances. The background stars are decorative.

For details, see [landmarks and distance methods](landmarks-sources.md), [MIT's cosmology calculations](https://web.mit.edu/8.286/www/quiz22/q3sols-euf22.pdf#page=15) and [NASA's overview of cosmic structure](https://science.nasa.gov/universe/galaxies/large-scale-structures/). Use **Layers** to hide the background or simulated structures. Only selected landmarks are named and searchable.

## Run locally

Open `index.html` with the rest of the source tree intact. The viewer uses WebGL with a Canvas fallback and runs without a server, API keys or external scripts. For a portable offline file, run `node build.mjs` and open `dist/index.html`. No dependency installation is needed. GitHub Pages serves the source tree directly from the root of the main branch.

## Data credits

The adapted HYG star catalog by David Nash / Astronexus is distributed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Changes include filtering, coordinate and distance conversions, rounding and sorting. The galaxy data use the 2MASS Redshift Survey by Huchra et al. (2012), provided by NASA GSFC HEASARC. The two catalog directories include attribution, selection rules and optional Python rebuild scripts. The scripts retrieve only the specified public archives when no local archive path is supplied.
