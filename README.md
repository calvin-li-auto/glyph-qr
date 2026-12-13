# Glyph QR

An offline QR scanner and maker. Scan with the camera or a saved photo, read and edit the text, and make a new QR code, all with zero reception once the app has loaded once.

It is a plain static site with no build step and no dependencies to install.

## Run locally

Serve the repository folder with any static server, for example:

```sh
python -c "import http.server as h; h.SimpleHTTPRequestHandler.extensions_map['.js']='text/javascript'; h.test(h.SimpleHTTPRequestHandler, port=8000)"
```

Then open http://localhost:8000. Opening `index.html` directly from disk does not work, because browsers block module scripts on `file://` pages. Camera access and offline installation require HTTPS or localhost.

The command forces the `.js` content type because plain `python -m http.server` on Windows may serve `.js` as `text/plain`, and browsers then refuse to run the page's script.

## GitHub Pages

In **Settings → Pages → Build and deployment**, set **Source** to **Deploy from a branch**, then choose `main` and `/ (root)`. Every push to `main` republishes the site as-is. `.nojekyll` tells Pages to skip Jekyll processing.

The site address is https://calvin-li-auto.github.io/glyph-qr/. All paths are relative, so the same files also work at a domain root.
