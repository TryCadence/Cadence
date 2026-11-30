---
title: Dokploy Deployment
description: Run the Cadence website and API on Dokploy
---

# Dokploy Deployment

[Dokploy](https://dokploy.com) is a self-hosted PaaS that runs Docker Compose apps behind Traefik with automatic HTTPS. This is how `noslop.tech` and `api.noslop.tech` run.

One compose project, [`deploy/dokploy/docker-compose.yml`](https://github.com/TryCadence/Cadence/blob/main/deploy/dokploy/docker-compose.yml), runs two services:

| Service | What | Source | Updates when |
|---------|------|--------|--------------|
| `web` | Website and docs (Bun server, port 3000) | Built from the repo by Dokploy | You push to `main` (with Auto Deploy) |
| `api` | Analysis API (port 8000) | `ghcr.io/trycadence/cadence-api` | You tag a release |

The API ships only tagged releases, while the site can change with every push.

## 1. Create the service

1. In Dokploy, open your project and choose **Create Service → Compose**.
2. **Provider:** GitHub, repository `TryCadence/Cadence`, branch `main`.
3. **Compose Path:** `./deploy/dokploy/docker-compose.yml`
4. Turn on **Auto Deploy** so pushes to `main` rebuild the site.

## 2. Set environment variables

In the service's **Environment** tab:

```bash
# Required: shared secret for GitHub/GitLab webhook signatures
CADENCE_WEBHOOK_SECRET=<generate with: openssl rand -hex 32>

# Public URL the website calls from the browser (baked in at build time)
CADENCE_PUBLIC_API_URL=https://api.noslop.tech

# Browser origins allowed to call the API (CORS). Must include the site's domains.
CADENCE_WEBHOOK_ALLOWED_ORIGINS=https://noslop.tech,https://www.noslop.tech

# API image tag. Pin a version for reproducible deploys; "latest" follows releases.
CADENCE_VERSION=latest

# Optional: AI-assisted analysis
CADENCE_AI_ENABLED=false
CADENCE_AI_PROVIDER=anthropic
CADENCE_AI_KEY=
```

Any setting in `cadence.yaml` can be supplied this way: `webhook.max_workers` becomes `CADENCE_WEBHOOK_MAX_WORKERS`, and so on.

## 3. Add the domains

In the **Domains** tab:

| Host | Service | Port | HTTPS |
|------|---------|------|-------|
| `noslop.tech` | `web` | `3000` | On |
| `www.noslop.tech` | `web` | `3000` | On |
| `api.noslop.tech` | `api` | `8000` | On |

Point DNS `A` records for all three hosts at the Dokploy server.

If DNS is on Cloudflare:
- **Moving off Cloudflare Workers:** first remove the Worker's custom domains (`noslop.tech`, `www.noslop.tech`) in the Cloudflare dashboard and disconnect its Git builds. Otherwise Cloudflare keeps serving the old site.
- **Proxied records:** set SSL mode to **Full (strict)**, and don't buffer `text/event-stream` on `api.noslop.tech`, because the playground streams results over SSE.

## 4. Deploy and verify

Click **Deploy**, then:

```bash
curl -I https://noslop.tech            # 200
curl https://noslop.tech/healthz       # ok
curl https://api.noslop.tech/health    # {"status":"ok",...}

# CORS: the site's origin is echoed back
curl -sI -H "Origin: https://noslop.tech" https://api.noslop.tech/health | grep -i access-control-allow-origin
```

Then open the [analysis playground](https://noslop.tech/analysis). If it shows "API Unavailable", check the CORS allowlist and `CADENCE_PUBLIC_API_URL`.

## Updating

- **Website:** push to `main`. Dokploy rebuilds `web` (Auto Deploy), or click **Redeploy**.
- **API following `latest`:** after a release finishes, click **Redeploy** to pull the new image.
- **API pinned:** change `CADENCE_VERSION` and redeploy.

Changing `CADENCE_PUBLIC_API_URL` requires a redeploy, because it's compiled into the site.

## Resources

| Service | Memory limit | Notes |
|---------|--------------|-------|
| `web` | 256 MB | Static assets are served with long-lived cache headers |
| `api` | 1 GB | Clones repositories into a 2 GB `tmpfs` at `/tmp` |

Both containers run as non-root users and have health checks. Adjust the limits in the compose file if you analyze very large repositories.

## Troubleshooting

| Symptom | Cause |
|---------|-------|
| `api` exits with `webhook secret is required` | `CADENCE_WEBHOOK_SECRET` isn't set |
| Playground shows "API Unavailable" | Site origin missing from `CADENCE_WEBHOOK_ALLOWED_ORIGINS`, or `CADENCE_PUBLIC_API_URL` is wrong (redeploy after fixing it) |
| Streams stall, then fail | A proxy is buffering SSE; disable buffering for `api.noslop.tech` |
| `manifest unknown` pulling `cadence-api` | No release tagged yet, or the GHCR package is private (make it public or add registry credentials in Dokploy) |
| Old site still showing | Cloudflare Worker custom domains still attached to `noslop.tech` |

## Running the same setup locally

```bash
CADENCE_WEBHOOK_SECRET=dev CADENCE_PUBLIC_API_URL=http://localhost:8000 \
  docker compose -f deploy/dokploy/docker-compose.yml up --build
```

Services only `expose` their ports to Dokploy's network, so to reach them from your machine, add `ports:` mappings or use the root `docker-compose.yml` (API only).
