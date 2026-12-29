# COSMOS · Universe Atlas

[Open the interactive atlas](https://yuyu5333.github.io/observable-universe/)

The atlas opens in a slow orbit around the **Milky Way**. Drag to take control, press Space to pause rotation, or choose **Fly out** to see our neighbors. Press **7** for the [observable horizon](https://yuyu5333.github.io/observable-universe/#v=6,0,0,1,0,0,0&layers=1111). Try searching for `M31`, `Saturn`, or `GN-z11`. Once you interact, the address bar stores the camera and visible layers. Saved views open at rest.

## From our galaxy to a red supergiant

Choose **Play flight** for a 35-second journey from the Milky Way through the Local Group and Andromeda to a star in a Hubble field. The last chapters visit a simulated stellar surface and fictional planets. The flight uses the live 3D atlas. Pause with Space, scrub backward, or step between chapters. Drag the sky, scroll or press Esc to explore from that exact spot.

With **Simulated structures** off, the flight ends at the observed star. The system’s reduced motion preference disables the opening orbit and starts the flight in step mode. Choose **Resume flight** to play it.

## Compare two stellar populations

Search for **LMC** or **SMC** and choose **Fly closer**. Switch between blue classical Cepheids and gold RR Lyrae stars without moving the camera. The [OGLE sample](catalog/magellanic/README.md) contains 47,669 measured sky positions. The colors identify two classes of variables. Point size, light halos and depth scatter are illustrative. Turn off **Simulated structures** to see each field on one plane at its adopted distance. Selecting the count opens the observation notes.

The Local Group ruler gives the approximate three-dimensional distance between the Milky Way and Andromeda. Their centers stay fixed when the overview enlarges the disks for visibility. We model [Triangulum](https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-33/) with roughly half the Milky Way’s diameter. The [Magellanic Cloud fields](https://science.nasa.gov/universe/glossary/) span about 32,000 and 18,000 light-years.

## Explore Andromeda

Select **Explore Andromeda** or follow the M31 label in the Local Group. Press **Fly in** once to pass through a Hubble field and stop at the simulated orbits around a spectroscopically confirmed M31 red supergiant. Pause anytime. To choose the target yourself, use **Enter star field**, select a plotted source and choose **Fly to simulated system**. Select a planet and choose **Approach planet**. Use the flight bar to return to the disk or Local Group. The original route to the Solar System is still available outside M31.

Search for `LGGS J004633.50+421109.4` or `PHAT #22` to try different sources. The latter number is an index in this extract. The address bar saves the chosen host, planet, radius, viewing direction, pan and layer settings. Append `#m31=7401` to the atlas URL for the default disk view.

In the disk view, use [**3.4 μm**](https://yuyu5333.github.io/observable-universe/#m31=7401&band=w1) and [**12 μm**](https://yuyu5333.github.io/observable-universe/#m31=7401&band=w3) to compare the WISE bands from the same camera position. Each view uses a false-color scale and the inferred disk plane. Foreground stars may appear stretched. **Composite** restores the stellar field and illustrated lighting. The atlas saves the band in the URL and blends the stellar surveys back in as you approach. The small launch preview uses a rotated false-color crop of the same grids in sky projection.

### What the data support

- **Observed.** The [LGGS extract](catalog/m31-wide/README.md) contains 120,708 measured sources, including 641 classified as M31 members in the survey. Their J2000 directions and V and B−V photometry are preserved. The [Hubble PHAT field](catalog/m31-hst/source.md) adds deeper F475W and F814W measurements for 76,600 sources in a 120-arcsecond radius around AP 1184. The two surveys can include the same stars. No combined unique-star count or cluster membership is inferred. Each source card links to a VizieR query using its LGGS name or Hubble coordinates.
- **Observed infrared light.** The aligned [WISE W1](catalog/m31-surface/README.md) and [W3](catalog/m31-surface/W3.md) surface brightness grids use [Leroy et al. (2019)](https://doi.org/10.3847/1538-4365/ab3925) and [z0MGS DR1](https://doi.org/10.26131/IRSA6). Both renderers resample the TAN projection on the disk and compress its dynamic range. W1 contributes a warm glow. W3 traces the 12 μm emission used for simulated shadows and highlights. The 12 μm signal includes stellar light. Its color and opacity in this scene carry no quantitative dust measurement. The blue channel highlights concentrations of blue LGGS sources. The galaxy view tapers the edges of the survey footprint.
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
| Fly home to the Milky Way | Select the COSMOS logo |
| Start or stop rotation | Space |
| Search | / |
| Hide or restore the interface | I |

## How to read the views

One perspective camera navigates a shared light-year coordinate system. The target moves smoothly from the Sun to the Galactic Center, the Local Group and back toward the observer. The default flight follows a continuous route to the Sun and back. Selecting Andromeda branches toward the selected M31 source. Panning and object close-ups blend into this route during flight. Shift + W/S preserves the exact viewing ray, which may miss the Solar System. The ruler interpolates the viewing radius logarithmically within each pair of bookmarks. The intervals are not equally spaced in light-years. **ly** means light-years. **AU** means astronomical units.

- **Solar System** uses a square-root mapping for orbital radii. The phase angles are illustrative and body sizes are enlarged. This view does not give live planetary positions. The [Kuiper Belt](https://science.nasa.gov/solar-system/kuiper-belt/facts/) and the hypothetical [Oort Cloud](https://science.nasa.gov/solar-system/oort-cloud/facts/) use simulated distributions.
- **Nearby Stars** uses a distance-limited view of the [HYG v4.0 extract](catalog/stars/source.md). Its 24,577 rows include bright stars outside the initial field. Marker colors approximate B−V.
- **Milky Way** and **Local Group** combine selected sky coordinates and distances with procedural galaxy illustrations. Our model draws inspiration from [NASA’s Spitzer-based Milky Way illustration](https://science.nasa.gov/resource/the-milky-way-galaxy/). A central bar connects two prominent arms, with fainter branches and a short spur near the Sun. The spiral curves, dust lanes, brightness, colors and individual simulated clusters are illustrative. The opening camera orbits the disk normal while the landmarks stay fixed. Galaxy sizes are enlarged for visibility.
- **Close views** of nebulae, clusters and quasar interiors are artistic interpretations. Most planet close-ups use a rotating sphere with shading that faces the projected Sun. The Sun and Mercury use fixed surface illustrations.
- **Nearby Galaxies** and **Cosmic Web** show subsets of the [2MRS extract](catalog/galaxy-source.md). Its 43,390 estimated distances use a low-redshift Hubble approximation. The gap near the Milky Way reflects survey selection.
- **Observable Universe** shows the particle horizon and last-scattering surface at approximate present-day comoving radii of 46.1 and 45.2 billion light-years. The filament field illustrates morphology. The highlighted galaxies and quasars use approximate measured directions and inferred distances. The background stars are decorative.

For details, see [landmarks and distance methods](landmarks-sources.md), [MIT's cosmology calculations](https://web.mit.edu/8.286/www/quiz22/q3sols-euf22.pdf#page=15) and [NASA's overview of cosmic structure](https://science.nasa.gov/universe/galaxies/large-scale-structures/). Use **Layers** to hide the background or simulated structures. In addition to named landmarks, the search accepts M31 source identifiers.

## Run locally

Open `index.html` with the rest of the source tree intact. The viewer runs without a server, API keys or external scripts. WebGL renders luminous volumes. When WebGL is unavailable, Canvas projects the same disk coordinates onto thin luminous layers, retains the 3D point fields and supports both WISE bands. Canvas samples the largest point clouds more sparsely to keep navigation responsive. For a portable offline file, run `node build.mjs` and open `dist/index.html`. No dependency installation is needed. GitHub Pages serves the source tree directly from the root of the main branch.

After editing the JavaScript or CSS, run `node build.mjs --stamp` to refresh the content-based asset URLs in the root page, then run `node test.mjs`. Only modified assets get new URLs. The standalone build embeds the files and needs no network access.

## Data credits

The adapted HYG star catalog by David Nash / Astronexus is distributed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Changes include filtering, coordinate and distance conversions, rounding and sorting. The galaxy data use the 2MASS Redshift Survey by Huchra et al. (2012), provided by NASA GSFC HEASARC. The catalog directories include attribution, selection rules and optional Python rebuild scripts. The scripts retrieve only the specified public archives when no local archive path is supplied.
