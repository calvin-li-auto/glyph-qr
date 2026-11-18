# Glyph QR

An offline QR scanner and maker. Scan with the camera or a saved photo, read and edit the text, and make a new QR code, all with zero reception once the app has loaded once.

It is a plain static site with no build step and no dependencies to install.

## Run locally

Serve the repository folder with any static server, for example:

```sh
python -m http.server 8000
# or: npx serve .
```

Then open http://localhost:8000. Camera access and offline installation require HTTPS or localhost.

On Windows, `python -m http.server` may serve `.js` files as `text/plain` (it reads the registry's MIME map), and browsers then refuse to run the page's module script. If the page loads but nothing works, use `npx serve .` instead.

## Test

```sh
node --test test/*.test.js
```

## GitHub Pages

In **Settings → Pages → Build and deployment**, select **GitHub Actions** as the source. The included workflow runs the tests and publishes the site files on every push to `main`. It can also be started manually in **Actions**.

The site address is https://calvin-li-auto.github.io/glyph-qr/. All paths are relative, so the same files also work at a domain root.
