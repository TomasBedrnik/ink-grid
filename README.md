# Ink Grid

A single-page web app for generating printable dot, line, and grid (square) patterns as a PDF.

Live at [ink-grid.com](https://ink-grid.com/).

Pick a paper size (A4, A5, A3, Letter, Legal), orientation, pattern, color, spacing, line/dot width, and margin. The right-hand preview updates live; "Generate PDF" renders the same pattern server-side and downloads it.

## Run

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python app.py
```

Then open http://127.0.0.1:5000/.

## Stack

- **Backend**: Flask + ReportLab, drawing vector lines/dots directly onto a PDF canvas (`app.py`).
- **Frontend**: Tailwind (CDN), vanilla JS canvas preview mirroring the server-side layout math (`static/js/app.js`).

## Docker

The [Dockerfile](Dockerfile) builds a self-contained image serving the app with gunicorn on port 8000 inside the container. On the VPS this is published to host port **8010** (pick a free port if 8010 is already in use by another app on the host) so nginx has a stable local port to proxy to.

```bash
docker build -t ink-grid .
docker run -d --name ink-grid -p 127.0.0.1:8010:8000 --restart unless-stopped ink-grid
```

### Publish to GHCR (private image)

```bash
docker build -t ghcr.io/tomasbedrnik/ink-grid:latest .

# one-time: authenticate with a PAT that has write:packages scope
echo "$GHCR_TOKEN" | docker login ghcr.io -u tomasbedrnik --password-stdin

docker push ghcr.io/tomasbedrnik/ink-grid:latest
```

The package defaults to private, matching the repo. On the VPS, authenticate once with a PAT that has `read:packages` scope, then pull and run:

```bash
echo "$GHCR_TOKEN" | docker login ghcr.io -u tomasbedrnik --password-stdin
docker pull ghcr.io/tomasbedrnik/ink-grid:latest
docker run -d --name ink-grid -p 127.0.0.1:8010:8000 --restart unless-stopped ghcr.io/tomasbedrnik/ink-grid:latest
```

CI to auto-build and deploy on push is planned but not set up yet.

## nginx

[deploy/nginx/ink-grid.example.conf](deploy/nginx/ink-grid.example.conf) is a ready-to-copy vhost (HTTP→HTTPS redirect + TLS termination via certbot/Let's Encrypt) proxying `ink-grid.com` to `127.0.0.1:8010`, matching the port the container is published on. Copy it into the VPS's nginx `sites-enabled`, then run certbot for the domain.
