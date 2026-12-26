# Ideate Proxmox deployment

Two LXC containers on the local Proxmox host, cloned from the existing MoneyTree profile templates. Secrets stay in the repo-root `.env`.

| Role | VMID | Hostname | Clone from | Runtime |
|------|------|----------|------------|---------|
| API | 7201 | `ideate-api.tailce422e.ts.net` | `moneytree-lxc-base` (9001, Java 25) | systemd `ideate-api` on `:8080` |
| App | 7202 | `ideate.tailce422e.ts.net` | `moneytree-lxc-frontend-base` (9002, nginx) | nginx `:80`/`:443`, proxies `/v1` to the API |
| Website | 7203 | `ideate-web.tailce422e.ts.net` | `moneytree-lxc-frontend-base` (9002, nginx) | static nginx for `ideate-website/` |

Network: unprivileged LXC, `vmbr0` DHCP, Tailscale MagicDNS, HTTPS via `tailscale cert` on the app LXC. Postgres remains `pg18.tailce422e.ts.net:6432` database `ideate`.

## Prerequisites

- WSL Ubuntu (scripts re-exec from Git Bash). Install `sshpass`: `sudo apt-get install -y sshpass`
- Templates **9001** and **9002** already on Proxmox `192.168.29.231` (built by MoneyTree)
- Tailscale HTTPS certificates enabled: https://login.tailscale.com/admin/dns
- Repo `.env` with at least:

```
PROXMOX_PASSWORD=...
CONTAINER_PASSWORD=...
TS_AUTHKEY=tskey-auth-...
DB_PASSWORD=...
```

Optional: `TAILSCALE_API_KEY=tskey-api-...` so `--recreate` can free MagicDNS names. Optional `OLLAMA_BASE_URL` if inference is on another tailnet host (Ollama is not installed in the API LXC).

Do **not** set Spring profile `prod`. Auth stays off (`IDEATE_AUTH_ENABLED=false`).

## Build artifacts

```bash
./deployment/prepare-artifacts.sh
```

Writes `deployment/artifacts/ideate-api.jar`, `database-migrations/`, and `ideate-app.zip`.

## Deploy

From the repo root in WSL. `--all` deploys the API, Angular app, and marketing website:

```bash
./deploy.sh --all --build --recreate --accept-defaults
```

`./deploy.sh` forwards to `./deployment/deploy-all.sh`. First time (create LXCs) use `--recreate`. Later updates omit `--recreate` and keep the containers:

```bash
./deploy.sh --all --build --accept-defaults
```

Or deploy each role:

```bash
./deployment/prepare-artifacts.sh
./deployment/proxmox/deploy-api.sh --accept-defaults
./deployment/proxmox/deploy-app.sh --accept-defaults
```

Marketing site (first time add `--recreate`):

```bash
./deployment/prepare-website-artifact.sh
./deployment/proxmox/deploy-website.sh --accept-defaults --recreate
```

Later website updates omit `--recreate`. Use `--skip-build` if `deployment/artifacts/website-dist.tar.gz` is already current.

## URLs

- App: https://ideate.tailce422e.ts.net
- Website: https://ideate-web.tailce422e.ts.net
- API health (direct): http://ideate-api.tailce422e.ts.net:8080/actuator/health
- API via nginx: https://ideate.tailce422e.ts.net/v1/

Agent conversations build and deploy to these hosts. Do not run or verify a laptop Angular server or a laptop API. Deploy health checks try MagicDNS first. If WSL cannot resolve Tailscale names, they probe the LXC on the container itself and the container LAN IP.

## SSH / debug

On the Proxmox host:

```bash
pct enter 7201
journalctl -u ideate-api -n 80 --no-pager
pct enter 7202
journalctl -u nginx -n 40 --no-pager
```

Over Tailscale: `ssh raja@ideate-api` or `ssh raja@ideate`.

Renew HTTPS: `./deployment/proxmox/setup-https-frontend-tailscale.sh 7202`

Inventory lives in [`deployment/proxmox/deployment.conf`](../deployment/proxmox/deployment.conf).
