# Mercury in monochrome

Compare the [MESSENGER mosaic](https://yuyu5333.github.io/observable-universe/#visit=mercury&layers=0111) with [simulated sunlight](https://yuyu5333.github.io/observable-universe/#visit=mercury). Drag the globe to examine a different hemisphere. Toggle **Layers → Simulated structures** to compare the same view.

## Credit and source

Credit to the **MESSENGER team, Arizona State University, Johns Hopkins Applied Physics Laboratory and Carnegie Science**. The [USGS Astrogeology Science Center](https://astrogeology.usgs.gov/search/map/mercury_messenger_mdis_global_basemap_bdr_166m) distributes the Mercury Dual Imaging System (MDIS) global monochrome basemap. The contributing camera observations were selected to make relief visible. View the [1,024 × 512 overview](https://astrogeology.usgs.gov/ckan/dataset/17ebee80-ed66-485a-9b06-5ffd10e935e3/resource/c20d3c86-97d5-4446-8c9d-397ec8fde290/download/mercury_messenger_mdis_basemap_bdr_mosaic_global_1024.jpg) used here or read about [the instrument](https://doi.org/10.1007/s11214-007-9266-3).

The atlas uses the published JPEG overview of the 2016 BDR product. The original high-resolution mosaic has much finer detail. The overview samples about 15 km per pixel at the equator. The simple cylindrical projection runs from −180° to +180° east. North is at the top. The source mosaic already contains shadows and contrast adjustments.

## Display

The shaded view uses a brightness curve and a simulated day–night boundary. Turning off the model shows the monochrome mosaic with no additional shading. Both views use the same spherical projection. The display orientation and orbital phase are illustrative. The map does not give current conditions or quantitative radiance.

## Rebuild

Save the linked JPEG as `mercury_messenger_mdis_basemap_bdr_mosaic_global_1024.jpg` in a local input directory. Run the following commands from the repository root.

```sh
node catalog/build-maps.mjs mercury path/to/originals
node test.mjs
```

The builder verifies the original SHA-256 digest and removes optional metadata while preserving the compressed image samples. The atlas fetches this local copy only on approach. An unavailable map is marked as an illustration.
