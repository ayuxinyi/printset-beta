# Printset

Printset is a local-first checker for printable digital-art bundles. It checks a set of already-cropped JPG or PNG files for missing ratios, exact duplicate files, mismatched aspect ratios, insufficient pixel dimensions, and ZIP size limits. When every slot passes, it creates one ZIP per configured ratio in the browser.

Live beta: https://ayuxinyi.github.io/printset-beta/

The current public build is a free beta. It does not require an account, upload files, or send images to a server.

## Use it

Open the public site or open `app/index.html` directly in a desktop browser. Choose a sample to see the workflow, then select the files for one bundle. Use the grouping editor when filenames do not follow a consistent pattern. Set the artwork count when an entire artwork might be missing.

## Scope

Printset expects five already-cropped ratios per artwork. It does not crop images, identify near-duplicates, judge visual quality, validate copyright, connect to a shop, or process payment. Review the previews and generated ZIP contents before publishing a listing.

## Offline use

After the first successful load from the public site, the browser can cache the application shell for later offline opening. Local `file://` opening still works without a service worker.

## Local verification

```bash
python3 scripts/check_build.py
python3 -m http.server 4173 --directory app
```

Then visit `http://127.0.0.1:4173/` and run the sample workflow.

## Privacy

See [`docs/PRIVACY.md`](docs/PRIVACY.md). The app is designed to run entirely in the browser. No analytics, remote API, upload endpoint, or account is included in this beta.

## Rights

The public beta is available for evaluation. Copyright remains with the publisher unless a separate license is provided. The bundled JSZip library retains its own MIT/GPL license text inside the HTML file.
