# DGS Creative LLC Christmas card

An 18-second Three.js journey: from high above northeastern North America, a gradual descent toward Frisco, Texas, followed by a short approach to a stylized DGS Creative LLC office. The globe view remains high enough to preserve the city-light detail before transitioning into the snowy studio scene. Clouds are prominent at higher altitudes and soften during the final approach.

Earth includes geographically aligned night imagery: warm city lights appear on the dark side, fading out across the day/night boundary. The lighting places North Texas on the night side for the approach into Frisco; it is an artistic lighting setup, not a live time-of-day simulation. The final descent blends into soft white clouds that clear to reveal the studio, without a destination dot, ring, or bullseye. Both Earth textures are embedded for offline viewing.

The greeting is **"Peace on Earth and Good Will to All"**, with a thank-you message for your clients. The Frisco coordinates are geographic; the office and skyline are artistic representations, not an actual DGS Creative street address.

## Open or share

**Double-click `index.html` to open it in a modern browser.** Everything is embedded, including Three.js and the Earth image. No internet connection, server, account, API key, or runtime CDN is needed.

For clients, hosting and emailing a link is recommended:

- **Cloudflare Pages:** use Direct Upload and upload `index.html` as the site root.
- **Netlify:** drag a folder containing `index.html` into its manual site deployment interface.
- **GitHub Pages:** publish this folder from a repository using Pages.

These services offer free static hosting tiers. No backend is required. You can upload just `index.html`; the development files are not needed.

**Email does not run Three.js.** Gmail, Outlook, and other email clients block scripts and cannot play this card inside a message. You can attach `index.html` for recipients to save and open in a browser, but some mail systems block HTML attachments. A hosted link is much more reliable.

Suggested email:

> With appreciation for your trust and partnership this year, here's a little Christmas journey from all of us at DGS Creative LLC.
>
> [Open your Christmas card](YOUR_HOSTED_URL)
>
> Peace on Earth and Good Will to All.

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
- The header, greeting, and studio sign reuse `assets/DGSClogo.svg`, embedded when you build. The studio sign places the logo on the left with larger, two-line appreciation and location text beside it.
- Edit the journey duration and path in `src/flight.js`.
- The year follows the viewer's current year automatically.

Begin plays the entire sequence without section labels or additional navigation. Pause/resume is available during the flight, and replay appears after arrival. The card respects reduced-motion preferences by offering the greeting without a moving flight. If WebGL or image loading fails, it explicitly reports the failure and shows the greeting instead. There is no tracking, audio, or data collection.

## Credits

- Three.js: MIT license; see `THIRD_PARTY_NOTICES.txt`.
- Earth: NASA Blue Marble imagery, distributed by the MIT-licensed `three-globe` examples: https://github.com/vasturiano/three-globe/blob/master/example/img/earth-blue-marble.jpg. NASA imagery is generally public domain, subject to NASA's media guidelines: https://www.nasa.gov/nasa-brand-center/images-and-media/. No NASA endorsement is implied.
- Earth night imagery: https://github.com/vasturiano/three-globe/blob/master/example/img/earth-night.jpg, distributed by the same MIT-licensed examples.
- Skyline, clouds, snow, stars, and holiday office are generated in code; no external font or map service is used.

The third-party notices and licenses are embedded in the built HTML, so sharing the single file retains them. `THIRD_PARTY_NOTICES.txt` is the human-readable source.
# 3d-xmas-card
