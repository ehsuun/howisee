# Afterimage

[Open Afterimage](https://ehsuun.github.io/howisee/) to explore how out-of-focus lights can look through different eyes. The demo starts with an example prescription. Choose **Edit** to try yours, then adjust the shape and texture by eye. You can also download [the standalone HTML](docs/index.html) and open it offline.

## Sharing a view

- Roll the dice to generate a new 32-bit seed. Type a number from 0 through 4294967295 and press Enter to revisit one. The starting seed is **23**.
- **Share → Copy seed** only copies the number. It selects the pattern, while your other settings determine how it looks.
- **Share → Copy link** records the seed, both eyes’ prescription numbers, light controls, selected eye, scene, view mode, comparison divider, zoom, crop, angular scale and drift time. A link opens paused with the same framing, including on a different screen. It leaves the recipient’s saved settings alone.
- **Anyone with a link can read the prescription.** The settings are in a URL fragment and are unencrypted. If you prefer, **Save image** exports a PNG of the scene without the controls. Uploaded photos stay on the device. Sharing from a custom photo uses the Christmas lights scene instead.

## Matching a light

1. View the app with your usual distance correction. Start with **Single light** and select one eye.
2. Use **Calibrate size** to enter the visible picture width and your eye-to-screen distance in the same units. This sets 100% zoom. Without calibration, the full scene spans an assumed 21° to 40° before cropping, depending on the photo. Single light opens at 200% for inspection. The simulator treats even close-up portraits as a single distant plane.
3. Turn on **Prescription only**. Adjust pupil diameter to explore size. The initial 6 mm setting is an assumption. A slider match does not measure your pupil.
4. Turn off **Prescription only**. Choose **Linked** to see twelve bright spots joined by thin, wavering filaments. Fine grain and translucent shapes extend across the bright paths and the darker spaces between them. **Specks** brings back the previous microscopic pattern with isolated highlights. **Edge softness** controls the fade, **Light & shadow** changes bright clusters and dim patches, and **Inner texture** sets the visibility of strands and specks. Use **Play drift** in Single light to animate the pattern. **Branching** restores the earlier, more sharply defined wavefront pattern. The dice button tries another repeatable pattern. Look for the closest match in the distribution of bright lines, dark gaps and irregular edges.
5. Use **All scenes** to browse the 12 scenes, including the Las Vegas Strip, a baby portrait, floating lanterns and rainy headlights. The left and right arrow keys cycle through them. Drag in Compare to show the original on the left. You can drop a photo on the window or paste it from the clipboard.

Each eye has its own axis and generated pattern. The adjustment sliders are shared. Settings use browser-local storage when available. Uploaded images and physical scale calibration last for the page session.

## Optical model

[University of Iowa's optics overview](https://webeye.ophth.uiowa.edu/eyeforum/video/Refraction/Intro-Optics-Refract-Errors/index.htm) explains the two principal lens powers. The power along the cylinder axis is the sphere. The perpendicular power is the sphere plus the cylinder. The axes are viewed from the wearer's side, reversing the examiner's left-to-right convention illustrated in [Introduction to Ophthalmic Optics, chapter 5](https://opticampus.opti.vision/files/introduction_to_ophthalmic_optics.pdf#page=34).

For a distant scene and relaxed eye, the model translates each spectacle power F to the corneal plane using F / (1 − 0.012 F), assuming 12 mm vertex distance. Multiplying its magnitude by pupil diameter in meters gives the approximate angular diameter in radians along that meridian. This uses small-angle geometrical optics. [Thibos (2019)](https://pubmed.ncbi.nlm.nih.gov/31172533/) describes how wavefront slopes and local ray density determine a geometric point spread function.

The prescription alone yields a nearly uniform ellipse. [Thibos, Bradley and Hong (2002)](https://pubmed.ncbi.nlm.nih.gov/12358314/) documented individual variation in higher-order wavefront errors. [Xu and colleagues (2019)](https://pubmed.ncbi.nlm.nih.gov/31044967/) related perceived starburst structure to regions of the pupil and ocular aberrations. That experiment concerned starbursts. It does not establish the cause of the particular interior pattern described here.

The branching pattern uses illustrative polynomial and multiscale wavefront gradients. Rays accumulate into bright folds. The microscopic model additionally weights the rays with an uneven edge fade and adjusts the brightness within the footprint using several scales of light and shadow, fine membranes and translucent grains. Each eye shares one pattern across its light sources, with slight shape variations for the bulbs. The interior details and optional motion are illustrative. A glasses prescription cannot recover an individual wavefront or identify the anatomical source of that pattern.

Ordinary scenes use linear-light FFT convolution with a normalized kernel. The Christmas scene adds modeled point emitters and tone mapping to retain detail in bright lights. Glow and highlight intensities are approximate. Both eyes uses a 50/50 intensity blend. The simulation omits binocular perception, accommodation, depth, diffraction, and neural adaptation. It is a visual illustration and has no diagnostic use.

## Reproducibility

The v1 renderer uses a seeded ray field, a connected set of twelve highlights, and a [WebGL 2 fragment shader](src/grain.frag) for the grain across the Linked pattern. The shader uses integer arithmetic. A CPU implementation in [shader.js](src/shader.js) doubles as the startup parity check and fallback. Only rolling the dice generates a random seed. Motion is evaluated at a specified time in milliseconds.

[links.js](src/links.js) validates a versioned, self-contained fragment. No link database or account is required. Preserve the v1 renderer and scene assets when adding incompatible versions. Browser image decoding, canvas blending, color management and display differences can affect the final pixels. Use PNG for a fixed image.

## Development

Edit `src/` and run `node build.mjs`. GitHub Pages serves the committed `docs/` folder on main. The public build always uses example values. An optional ignored `profile.local.json` with right and left arrays of sphere, cylinder and axis overrides the defaults only in the ignored root `index.html`. If you fork the app, update the offline link destination in `src/app.js`.

Run `node test.mjs` to check the optical model, link validation and deterministic replay. No npm packages are required to build or run those tests. To run the optional browser test with Chrome installed, install Playwright locally and run `node tests/share.cjs`.

Photography from Unsplash by [Wyxina Tresse](https://unsplash.com/photos/DaRv3PSs3us), [Esteban Chinchilla](https://unsplash.com/photos/0dXewZttOB4), [Henrique Paim](https://unsplash.com/photos/IwgODdGlgWY), [Julian Paefgen](https://unsplash.com/photos/city-with-lights-turned-on-during-night-time-uxU_jyu9e7U), [Luana Scorsoni](https://unsplash.com/photos/welcome-to-fabulous-las-vegas-sign-at-night-Eqz0eeB_E_U), [Rainier Ridao](https://unsplash.com/photos/baby-wearing-blue-shirt-smiling-KFAoliSrOSw), [Adrian Fleur](https://unsplash.com/photos/a-lot-of-lanterns-floating-in-the-air-VR00YX2_ELo), [Atul Pandey](https://unsplash.com/photos/brightly-lit-ferris-wheels-at-a-nighttime-carnival-vfgwlPfd0Vg), [Luke White](https://unsplash.com/photos/a-car-driving-through-a-flooded-street-j_hoIzD3_Ns), [Holger Woizick](https://unsplash.com/photos/a-night-view-of-the-golden-gate-bridge-7JotmaonxUA), and [Charles-Adrien Fournier](https://unsplash.com/photos/photography-of-fireworks-during-nighttime-dlqi5FvLKco). Inter is bundled under its [Open Font License](assets/Inter-LICENSE.txt).
