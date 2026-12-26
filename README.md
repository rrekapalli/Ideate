# Ideate

An AI-native environment where ideas, knowledge, and understanding can be explored, connected, challenged, and continuously evolved.

Ideate is to thinking what Git is to software development. The working brief lives in [`Docs/`](./Docs/).

## Stack

| Layer | Direction |
| --- | --- |
| Client | Angular 22 PWA (`ui/apps/ideate`) |
| Design system | `@ideate/ui` copied from MoneyTree UI primitives |
| Backend | Java 25 / Spring Boot 4 (`backend/`) |
| Persistence | PostgreSQL 18 on Proxmox (`pg18.tailce422e.ts.net:6432`) + Apache AGE + pgvector |
| Inference | Ollama (optional, reachable URL) |

## Runtime

The app and API run on Proxmox, not on the laptop. Postgres is **`pg18.tailce422e.ts.net:6432`**, database **`ideate`**. AGE 1.8 and pgvector are enabled there.

- App: https://ideate.tailce422e.ts.net
- API: https://ideate.tailce422e.ts.net/v1/

Auth is bypassed (`IDEATE_AUTH_ENABLED=false`). Copy `.env.example` to `.env` and set deploy secrets before shipping a build.

## Proxmox

API LXC **7201** (`ideate-api`), app LXC **7202** (`ideate`), and marketing-site LXC **7203** (`ideate-web`) clone MoneyTree templates 9001/9002. From the repo root in WSL: `./deploy.sh --all --build --accept-defaults`. See [`Docs/deployment-proxmox.md`](./Docs/deployment-proxmox.md) and [`deployment/README.md`](./deployment/README.md).

## Docs

See [`Docs/README.md`](./Docs/README.md) for vision, object model, workspace UI, and the Java AI contract.
