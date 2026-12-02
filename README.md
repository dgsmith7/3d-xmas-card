# DGS Creative LLC Christmas card

An 13-second Three.js journey: from high above northeastern North America, a gradual descent toward Frisco, Texas, followed by a gentle approach to an imagined contemporary DGS Creative LLC studio. The globe view remains high enough to preserve the city-light detail before transitioning into the softly lit winter scene. Clouds are prominent at higher altitudes and soften during the final approach.

Earth includes geographically aligned night imagery: warm city lights appear on the dark side, fading out across the day/night boundary. The lighting places North Texas on the night side for the approach into Frisco; it is an artistic lighting setup, not a live time-of-day simulation. The final descent gently crossfades from Earth into the studio, without a bright flash or destination marker. Both Earth textures are embedded for offline viewing.

The greeting is **"Peace on Earth and Goodwill to all"**, with a thank-you message for your clients. The Frisco coordinates are geographic; the studio is an artistic representation, not an actual DGS Creative street address.

## Open or share

**Double-click `index.html` to open it in a modern browser.** Everything is embedded, including Three.js and the Earth image. No internet connection, server, account, API key, or runtime CDN is needed.

## Develop

Requires a current Node.js release.

```sh
npm ci
npm run build
npm test
npm run dev
```

The preview is at `http://127.0.0.1:4173`. After editing source, rerun the build (or restart the preview command). The build writes the distributable `index.html` into this folder.

- Edit wording and styling in `src/template.html`.
- Edit artwork and controls in `src/main.js`.
- The header, greeting, and studio sign reuse `assets/DGSClogo.svg`, embedded when you build. The studio sign places the logo on the left with the company name and location beside it.
- Edit the journey duration and path in `src/flight.js`.

Begin plays the entire sequence without section labels or additional navigation. Pause/resume is available during the flight, and replay appears after arrival. The card respects reduced-motion preferences by offering the greeting without a moving flight. If WebGL or image loading fails, it explicitly reports the failure and shows the greeting instead. There is no tracking, audio, or data collection.

The Begin button uses an explicitly styled gold background with dark text, rather than a browser's native button theme. High-contrast or forced-colors settings may intentionally replace these colors for readability.

## Credits

- Three.js: MIT license; see `THIRD_PARTY_NOTICES.txt`.
- Earth: NASA Blue Marble imagery, distributed by the MIT-licensed `three-globe` examples: https://github.com/vasturiano/three-globe/blob/master/example/img/earth-blue-marble.jpg. NASA imagery is generally public domain, subject to NASA's media guidelines: https://www.nasa.gov/nasa-brand-center/images-and-media/. No NASA endorsement is implied.
- Earth night imagery: https://github.com/vasturiano/three-globe/blob/master/example/img/earth-night.jpg, distributed by the same MIT-licensed examples.
- Skyline, clouds, snow, stars, and holiday office are generated in code; no external font or map service is used.

The third-party notices and licenses are embedded in the built HTML, so sharing the single file retains them. `THIRD_PARTY_NOTICES.txt` is the human-readable source.

# 3d-xmas-card
