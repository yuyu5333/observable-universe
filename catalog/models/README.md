# Surface models

COSMOS uses Blender for modeling and WebGL 2 for interactive playback. The models have no external buffers, texture URLs or scripts. A static HTTP server is enough to run the atlas. Blender is only needed to regenerate the models.

## Astronaut

The visitor wears an original, fictional pressure suit. [The equipment kit](suit-kit.mjs) exports the hard parts and the joint transforms used by the web renderer. [The garment](garment.py) adds fitted fabric, cuffs, bellows, folds and seams. [The Blender builder](explorer.py) places the parts in a neutral pose and bakes short-range occlusion into the vertex colors.

The browser moves the torso and twelve limb segments. During a wave, five groups of padded finger segments open in sequence. The hand, shadow and reflections share one mesh update. Knees and elbows use two-link inverse kinematics. The boots sample the rendered slope. The hands, gait, jump and camera are illustrative. The visor combines a small local reflection map with an approximate skyline and sky light. The helmet view draws only the body parts visible below the visor.

The helmet camera and the external camera share a stride. Each impression uses the projected center and orientation of the supporting sole. Both feet leave prints after a jump. The knees flex while the camera stays steady. Grains follow short arcs under the local model gravity and stop on contact with the terrain. The Moon treatment draws on [NASA’s description of ballistic dust transport](https://ntrs.nasa.gov/citations/20130011571). Each point represents a group of grains. The ejection speeds, appearance and behavior are illustrative. The simplified model omits atmospheric drag, including on Mars. Reduced motion disables the spray and landing flex.

The optional [studio export](studio.py) produces an editable `Explorer.blend` and a conventional skinned `Explorer.glb` with a level-ground walk cycle. The atlas adapts the motion to terrain at runtime. Its visor shader, responsive hand gesture and procedural displays are specific to the browser. They are not baked into the interchange animation.

## Perseverance

Adapted from the [NASA/JPL-Caltech Perseverance model](https://science.nasa.gov/resource/mars-perseverance-rover-3d-model/). The [source GLB](https://assets.science.nasa.gov/content/dam/science/psd/mars/resources/gltf_files/25042_Perseverance.glb) has SHA-256 `484f00aa5d3739b127b6d413e77149a2d74ae87b76ae57463c4b91965ffb4990`. The converter discards invisible geometry, samples base colors, bakes local occlusion and simplifies the exterior. Three independent inserts keep the detailed drill turret and arm, one front wheel and the power supply. Only the selected close-up loads its insert. Each insert replaces its matching triangles. The rover remains visible at its normal resolution if the extra file is unavailable.

The [lightweight reconstruction](../../src/expeditions/rover-outline.js) uses the same component centers and wheel spacing while the chassis is loading. Each wheel has 48 raised treads and curved spokes. The smaller model can also show an available instrument insert independently if the main file is missing. Small fittings, colors and cable routes are illustrative.

The [NASA component guide](https://science.nasa.gov/mission/mars-2020-perseverance/rover-components/) describes the wheels and suspension. The [sample collection system](https://www.jpl.nasa.gov/news/press_kits/mars_2020/landing/mission/spacecraft/perseverance_rover/) includes the rotating tool turret. The [rear generator](https://science.nasa.gov/resource/441839/) converts heat to electricity. COSMOS fits the chassis to six terrain heights and adjusts wheel contact independently. The suspension and arm positions are hypothetical.

The virtual mast has the [Mastcam-Z stereo spacing of 24.2 cm](https://science.nasa.gov/mission/mars-2020-perseverance/science-instruments/). The optical axes are parallel, so objects farther away exhibit less parallax. Height follows the mast on the model. The pan, tilt, field of view, lens placement relative to the mast pivot and exposure are chosen for exploration. All four views are rendered in the atlas. None is flight telemetry or a camera image from Mars.

## Ingenuity

The [NASA model by Brian E. Kumanchik](https://science.nasa.gov/3d-resources/ingenuity-mars-helicopter/) is adapted from the [original GLB](https://assets.science.nasa.gov/content/dam/science/cds/3d/resources/model/ingenuity-mars-helicopter/Ingenuity%20Mars%20Helicopter.glb). Its SHA-256 is `9e5a5398ab335eae7d46335085301ce46fb7de052300b645debe8bac6d39f2b5`. The [Blender script](ingenuity.py) groups the airframe and both rotors, simplifies the mesh and adapts the materials. The two shafts turn in opposite directions. Rotation is deliberately much slower than the [real mechanism](https://www.jpl.nasa.gov/news/press_kits/mars_2020/ingenuity/landing/quick_facts/) for visibility.

The final stop illustrates [blade damage after flight 72](https://science.nasa.gov/photojournal/ingenuitys-hard-landing/) and a [missing blade](https://science.nasa.gov/resource/ingenuitys-navcam-reveals-a-missing-rotor-blade/). The fracture positions, missing section and orientation are illustrative. See [flight reconstruction](../mars/README.md#ingenuity) for assumptions and controls.

## Rebuild

Use Node.js 20 or later and Blender 4.5 with its bundled Python. Run from the repository root. Use an empty output directory outside the repository for the optional studio products. Place both original NASA models at the indicated input paths.

```sh
mkdir -p ../surface-build
node catalog/models/suit-kit.mjs ../surface-build/kit.json
blender --background --factory-startup --disable-autoexec --offline-mode --python-exit-code 1 \
  --python catalog/models/explorer.py -- ../surface-build/kit.json ../surface-build --studio
blender --background --factory-startup --disable-autoexec --offline-mode --python-exit-code 1 \
  --python catalog/models/perseverance.py -- ../surface-input/25042_Perseverance.glb ../surface-build
blender --background --factory-startup --disable-autoexec --offline-mode --python-exit-code 1 \
  --python catalog/models/ingenuity.py -- ../surface-input/ingenuity.glb ../surface-build
```

Omit `--studio` to build only the web suit. [The packer](mesh_pack.py) writes glTF 2.0 with `KHR_mesh_quantization` and an application attribute named `_COSMOS`. The four bytes are the finish, joint or component, motion group and texture slot. Group numbers on the explorer’s right glove identify the five digits. On the rover they select wheel contact groups. The explorer carries its 13 rest transforms as mesh extras. The web assets use this compact representation in place of an animation track. The runtime loader accepts this fixed format only.

Copy reviewed `*.glb.gz` products to this folder. Each filename includes the first 12 hex digits of the compressed SHA-256. Update the corresponding `data-model` entries in the root HTML and the uncompressed SHA-256 values in `test.mjs`. Geometry counts can change with edits or Blender versions. Check the model in all camera modes before accepting revised counts. Run `node build.mjs --stamp` followed by `node test.mjs`. The standalone HTML embeds uncompressed GLB data so it can open offline.
