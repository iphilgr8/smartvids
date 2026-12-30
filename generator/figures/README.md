# Figures: animated characters with film-look rendering

- `stage.js` renderer: averages N jittered passes per frame (soft shadows, sky light = ambient occlusion, depth of field), planar reflection, volumetric fog, caustics, subsurface scattering, fresnel rim, bloom and light bleed, ACES.
- `cast.js` body parts: morphable body, real-strand fur, limbs, hands, porcelain face, spark.
- `demo.js` the four proposals (Vitro, Lumen, Bram, Kin) in one unbroken 15.6 s shot with zoom and morph transitions.
- `shot.js` runner. Setup once: `sh generator/clay3d/setup.sh`.

      node shot.js demo.js OUT stills 720 12 1.9 6.4 10.4 13.2
      node shot.js demo.js OUT part 720 12 24 0 374 4   # start 4 of these with from = 0..3

Existing frames are skipped; delete them after changing the film.
