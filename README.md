# COSMOS · Universe Atlas

[Open the interactive atlas](https://yuyu5333.github.io/observable-universe/)

Explore seven 3D views from planetary orbits to the observable horizon. Try searching for `M31`, `Saturn`, or `GN-z11`. Select a marker to read about the object, then use **Fly closer** to orbit it. The address bar stores the camera and visible layers so you can share a view.

## Navigation

| Action | Control |
| --- | --- |
| Rotate | Drag or use the arrow keys |
| Zoom between scales | Scroll, pinch or use + and − |
| Go to a scale | Select a stop on the ruler or press 1–7 |
| Move through space | W/S forward and back, A/D left and right, Q/E up and down |
| Pan | Right-drag or hold Shift while dragging |
| Reset the current view | R |
| Start or stop rotation | Space |
| Search | / |

## How to read the views

The viewer transitions between seven local coordinate frames. Each frame uses a perspective camera. The scale ruler is a set of destinations, so equal gaps on it do not represent equal distances. **ly** means light-years. **AU** means astronomical units.

- **Solar System** uses a square-root mapping for orbital radii. The phase angles are illustrative and body sizes are enlarged. This view does not give live planetary positions.
- **Nearby Stars** uses a distance-limited view of the [HYG v4.0 extract](catalog/stars/source.md). Its 24,577 rows include bright stars outside the initial field. Marker colors approximate B−V.
- **Milky Way** and **Local Group** combine selected sky coordinates and distances with procedural galaxy illustrations. The galaxy glyphs in the Local Group are enlarged for visibility.
- **Nearby Galaxies** and **Cosmic Web** show subsets of the [2MRS extract](catalog/galaxy-source.md). Its 43,390 estimated distances use a low-redshift Hubble approximation. The gap near the Milky Way reflects survey selection.
- **Observable Universe** shows the particle horizon and last-scattering surface at approximate present-day comoving radii of 46.1 and 45.2 billion light-years. The filament field illustrates morphology. The highlighted galaxies and quasars use approximate measured directions and inferred distances. The background stars are decorative.

For details, see [landmarks and distance methods](landmarks-sources.md), [MIT's cosmology calculations](https://web.mit.edu/8.286/www/quiz22/q3sols-euf22.pdf#page=15) and [NASA's overview of cosmic structure](https://science.nasa.gov/universe/galaxies/large-scale-structures/). Use **Layers** to hide the background or simulated structures. Only selected landmarks are named and searchable.

## Run locally

Open `index.html` with the rest of the source tree intact. The viewer uses WebGL with a Canvas fallback and runs without a server, API keys or external scripts. For a portable offline file, run `node build.mjs` and open `dist/index.html`. No dependency installation is needed. GitHub Pages serves the source tree directly from the root of the main branch.

## Data credits

The adapted HYG star catalog by David Nash / Astronexus is distributed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Changes include filtering, coordinate and distance conversions, rounding and sorting. The galaxy data use the 2MASS Redshift Survey by Huchra et al. (2012), provided by NASA GSFC HEASARC. The two catalog directories include attribution, selection rules and optional Python rebuild scripts. The scripts retrieve only the specified public archives when no local archive path is supplied.
