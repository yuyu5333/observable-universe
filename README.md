# COSMOS · Universe Atlas

[Open the interactive atlas](https://yuyu5333.github.io/observable-universe/)

The atlas opens in a slow orbit around the **Milky Way**. Drag to take control, press Space to pause rotation, or choose **Fly out** to see our neighbors. Press **7** for the [observable horizon](https://yuyu5333.github.io/observable-universe/#v=6,0,0,1,0,0,0&layers=1111). Try searching for `M31`, `Saturn`, or `GN-z11`. Once you interact, the address bar stores the camera and visible layers. Saved views open at rest.

## A few places to start

Open the search box to browse destinations, or follow a link below. The information button beside each name opens the measurements, assumptions and sources.

| Destination | Try this |
| --- | --- |
| [Earth and Moon](https://yuyu5333.github.io/observable-universe/#visit=earth) | Select **Moon** and play its orbit. Visit [Apollo 11](https://yuyu5333.github.io/observable-universe/#visit=apollo-11) on the near side, then [Chang’e 4](https://yuyu5333.github.io/observable-universe/#visit=change-4) and [Chang’e 6](https://yuyu5333.github.io/observable-universe/#visit=change-6) on the far side. Zoom in to inspect the relief. |
| [Sirius](https://yuyu5333.github.io/observable-universe/#visit=sirius) | Play the binary orbit. Track the separation of A and B as they turn around their common center of mass, then zoom in on the white dwarf. |
| [Alpha Centauri](https://yuyu5333.github.io/observable-universe/#visit=alpha-centauri) | Switch from **Trio** to **AB** for the inner pair. Choose **C**, then **Planets** for [Proxima Centauri](https://yuyu5333.github.io/observable-universe/#visit=proxima) and its two modeled orbits. Select [b](https://yuyu5333.github.io/observable-universe/#visit=proxima-b) or [d](https://yuyu5333.github.io/observable-universe/#visit=proxima-d) for a simulated surface. |
| [Sagittarius A*](https://yuyu5333.github.io/observable-universe/#visit=sgr-a) and [M87*](https://yuyu5333.github.io/observable-universe/#visit=m87-star) | Drag to view the disk from different angles. Switch to **EHT image** to see the corresponding radio reconstruction. |
| [Hypothetical wormhole](https://yuyu5333.github.io/observable-universe/#visit=wormhole) | Select **Cross throat** or move the transit slider to trace a path between two invented skies. The camera turns to look back as it emerges. |

The local clock shows elapsed model time. A saved link restores the chosen phase at rest. Zooming into a local model adds up to 3.25× magnification at a fixed atlas radius. Fly out to undo magnification and rejoin the wider atlas. Choose **Back to overview** to return directly.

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

Inside a planetary system, select a thumbnail to visit its host star or one of the fictional planets. Moving between planets takes you back across the shared system. The lighting follows the direction of the modeled star as you rotate. Where rings pass into the planet’s shadow, the ring material darkens.

### What the data support

- **Observed.** The [LGGS extract](catalog/m31-wide/README.md) contains 120,708 measured sources, including 641 classified as M31 members in the survey. Their J2000 directions and V and B−V photometry are preserved. The [Hubble PHAT field](catalog/m31-hst/source.md) adds deeper F475W and F814W measurements for 76,600 sources in a 120-arcsecond radius around AP 1184. The two surveys can include the same stars. No combined unique-star count or cluster membership is inferred. Each source card links to a VizieR query using its LGGS name or Hubble coordinates.
- **Observed infrared light.** The aligned [WISE W1](catalog/m31-surface/README.md) and [W3](catalog/m31-surface/W3.md) surface brightness grids use [Leroy et al. (2019)](https://doi.org/10.3847/1538-4365/ab3925) and [z0MGS DR1](https://doi.org/10.26131/IRSA6). Both renderers resample the TAN projection on the disk and compress its dynamic range. W1 contributes a warm glow. W3 traces the 12 μm emission used for simulated shadows and highlights. The 12 μm signal includes stellar light. Its color and opacity in this scene carry no quantitative dust measurement. The blue channel highlights concentrations of blue LGGS sources. The galaxy view tapers the edges of the survey footprint.
- **Inferred.** The camera uses an M31 distance of approximately 2.5 million light-years. We intersect each observed direction with a plane through [the adopted center](https://www.aanda.org/articles/aa/pdf/2019/03/aa34748-18.pdf#page=9), using [a position angle of 38° and inclination of 77°](https://www.aanda.org/articles/aa/pdf/2018/03/aa30597-17.pdf#page=7) with the northwest side nearer. This geometry estimates depth. It does not measure the distances of individual stars. The display palette follows the color indices qualitatively.
- **Simulated.** An optional thickness moves each source only along its observed sightline. The lighting, photospheres, planets, rings and orbits are illustrative. All M31 planets in the atlas are fictional. Model systems use fixed orbital phases, enlarged bodies and a reproducible seed per source. The displayed orbital radii are model parameters in AU. Choose **Layers → Simulated structures** to hide them and flatten the stellar depth distribution to the inferred plane. Disable **Background stars** to hide decorative points.

## Local observations and models

**The Moon.** The [lunar data notes](catalog/moon/README.md) list NASA’s LROC color mosaic, LOLA terrain products, landing coordinates and rebuild commands. The camera can follow a marked location as the Moon turns. The nearest-cell height is relative to a sphere of radius 1,737.4 km. The lighting, orbital phase and enlarged spacing are illustrative. The spacecraft are too small to resolve.

**Binary stars.** The relative orbit follows Kepler’s equation, with the two stars placed about the barycenter according to their fitted masses. Dividing angular semimajor axis by parallax gives the semimajor axis in AU. The clock starts at apastron. The stars are enlarged and their photospheres are simulated.

| Pair and orbit reference | Period (yr) | Angular axis / parallax (arcsec) | Eccentricity | Masses A, B (solar) |
| --- | ---: | ---: | ---: | ---: |
| [Sirius · Bond et al.](https://arxiv.org/pdf/1703.10625#page=45) | 50.1284 | 7.4957 / 0.3789 | 0.59142 | 2.063, 1.018 |
| [Alpha Centauri AB · Akeson et al.](https://arxiv.org/pdf/2104.10086#page=15) | 79.762 | 17.4930 / 0.75081 | 0.51947 | 1.0788, 0.9092 |

**The third star.** [Kervella et al.](https://arxiv.org/pdf/1611.03495#page=3) estimate the distance from Proxima Centauri to the inner pair at 12,947 ± 260 AU. The trio view shortens that gap and holds the wide companion fixed while the inner pair moves. The separate Proxima view uses the circular fit to NIRPS, HARPS and ESPRESSO radial velocities in [Table 3 of the 2025 study](https://arxiv.org/pdf/2507.21751#page=14). The fitted masses are lower bounds. The assumed orbital plane, initial angles, body sizes and surface details are illustrative.

| Planet | Period (days) | Semimajor axis (AU) | Minimum mass (Earth masses) |
| --- | ---: | ---: | ---: |
| Proxima d | 5.12338 ± 0.00035 | 0.02881 ± 0.00017 | 0.260 ± 0.038 |
| Proxima b | 11.18465 ± 0.00053 | 0.04848 ± 0.00029 | 1.055 ± 0.055 |

**Black holes.** The [Event Horizon Telescope images](catalog/eht/README.md) are radio reconstructions from 2017 observations, credited to the EHT Collaboration under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Each 3D view traces light around a non-spinning black hole and uses an illustrative disk. The image and model have independent scales and orientations. With **Simulated structures** disabled, the image remains available.

**Wormhole.** This separate demonstration uses a static [Ellis geometry](https://arxiv.org/abs/1204.3710). It has no assigned astronomical location. The two skies and crossing time are fictional. See [the model notes](catalog/eht/README.md#separate-hypothetical-demonstration) for the light paths and limitations.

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
- **Observable Universe** marks the particle horizon and last scattering at approximate present-day comoving radii of 46.1 and 45.2 billion light-years. Each distance applies in all directions. The field of view smoothly reframes the web as you fly out. Filaments trace deformed edges between synthetic voids, with depth fading and illustrative colors inspired by [ESA’s example from Illustris](https://www.esa.int/media/simulation-of-the-cosmic-web). The highlighted galaxies and quasars use approximate measured directions and inferred distances. The background stars are decorative.

For details, see [landmarks and distance methods](landmarks-sources.md), [MIT's cosmology calculations](https://web.mit.edu/8.286/www/quiz22/q3sols-euf22.pdf#page=15) and [NASA's overview of cosmic structure](https://science.nasa.gov/universe/galaxies/large-scale-structures/). Use **Layers** to hide the background or simulated structures. In addition to named landmarks, the search accepts M31 source identifiers.

## Run locally

For a portable offline file, run `node build.mjs` and open `dist/index.html`. No dependency installation, API keys or external scripts are needed. For development, serve the source tree with a local static HTTP server so the browser can sample the lunar images. GitHub Pages serves that same tree from the root of the main branch. It loads image and terrain assets on demand.

WebGL renders luminous volumes. When WebGL is unavailable, Canvas projects the same disk coordinates onto thin luminous layers, retains the 3D point fields and supports both WISE bands. Canvas samples the largest point clouds and gravitational lens views more sparsely to keep navigation responsive.

After editing the JavaScript or CSS, run `node build.mjs --stamp` to refresh the content-based asset URLs in the root page, then run `node test.mjs`. Only modified assets get new URLs. The standalone build embeds the files and needs no network access.

## Data credits

The adapted HYG star catalog by David Nash / Astronexus is distributed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Changes include filtering, coordinate and distance conversions, rounding and sorting. The galaxy data use the 2MASS Redshift Survey by Huchra et al. (2012), provided by NASA GSFC HEASARC. The catalog directories include attribution, selection rules and optional Python rebuild scripts. The scripts retrieve only the specified public archives when no local archive path is supplied.
