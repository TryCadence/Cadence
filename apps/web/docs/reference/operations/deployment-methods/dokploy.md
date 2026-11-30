---
title: Dokploy Deployment
description: Run the Cadence API on Dokploy using the published Docker image
---

# Dokploy Deployment

[Dokploy](https://dokploy.com) is a self-hosted PaaS that runs Docker Compose apps behind Traefik with automatic HTTPS. This is how the hosted API at `api.noslop.tech` runs.

The deployment uses the prebuilt image `ghcr.io/trycadence/cadence-api`, which is published automatically for every release tag. The Dokploy server never builds Cadence itself.

## 1. Create the service

1. In Dokploy, open your project and choose **Create Service → Compose**.
2. **Provider:** GitHub, repository `TryCadence/Cadence`, branch `main`.
3. **Compose Path:** `./deploy/dokploy/docker-compose.yml`

## 2. Set environment variables

In the service's **Environment** tab:

```bash
# Required: shared secret for GitHub/GitLab webhook signatures
CADENCE_WEBHOOK_SECRET=<generate with: openssl rand -hex 32>

# Browser origins allowed to call the API (CORS). Defaults to noslop.tech.
CADENCE_WEBHOOK_ALLOWED_ORIGINS=https://noslop.tech,https://www.noslop.tech

# Image tag to run. Pin a version for reproducible deploys; "latest" follows releases.
CADENCE_VERSION=latest

# Optional: AI-assisted analysis
CADENCE_AI_ENABLED=false
CADENCE_AI_PROVIDER=anthropic
CADENCE_AI_KEY=
```

Any setting in `cadence.yaml` can be supplied this way: `webhook.max_workers` becomes `CADENCE_WEBHOOK_MAX_WORKERS`, and so on.

## 3. Add the domain

In the **Domains** tab, add:

| Field | Value |
|-------|-------|
| Host | `api.noslop.tech` |
| Service | `cadence-api` |
| Container port | `8000` |
| HTTPS | On (Let's Encrypt) |

Point a DNS `A` record for `api.noslop.tech` at the Dokploy server. If the domain is proxied through Cloudflare, set the SSL mode to **Full (strict)**, and make sure the proxy doesn't buffer `text/event-stream` responses. The analysis playground streams results over SSE.

## 4. Deploy and verify

Click **Deploy**, then:

```bash
curl https://api.noslop.tech/health
# {"status":"ok","time":"..."}

# CORS: the site's origin is echoed back, others get no header
curl -sI -H "Origin: https://noslop.tech" https://api.noslop.tech/health | grep -i access-control-allow-origin
```

## Updating

- **Following `latest`:** after a release finishes, click **Redeploy** (or enable Dokploy's auto-deploy webhook) to pull the new image.
- **Pinned version:** change `CADENCE_VERSION` and redeploy.

The container runs as a non-root user, keeps cloned repositories in a 2 GB `tmpfs` at `/tmp`, and is capped at 1 GB of memory. Adjust both in `deploy/dokploy/docker-compose.yml` if you analyze very large repositories.

## Troubleshooting

| Symptom | Cause |
|---------|-------|
| Container exits immediately with `webhook secret is required` | `CADENCE_WEBHOOK_SECRET` isn't set in the Environment tab |
| Playground shows "API Unavailable" | Origin missing from `CADENCE_WEBHOOK_ALLOWED_ORIGINS`, or the domain isn't routed to port 8000 |
| Streams stall, then fail | A proxy is buffering SSE; disable buffering for `api.noslop.tech` |
| `manifest unknown` when pulling | No release has been tagged yet, or the GHCR package is private (make it public, or add registry credentials in Dokploy) |
