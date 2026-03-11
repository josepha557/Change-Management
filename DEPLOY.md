# Deployment Guide — Change Management System

This guide covers deploying the full stack (PostgreSQL, backend API, frontend) using Docker Compose on any machine — local or remote.

---

## Prerequisites

| Requirement | Minimum Version | Check Command |
|---|---|---|
| Docker | 24+ | `docker --version` |
| Docker Compose | v2+ (bundled with Docker Desktop) | `docker compose version` |
| Git | any | `git --version` |

### Installing Docker

**macOS:**
```bash
brew install --cask docker
# Then open Docker Desktop from Applications
```

**Ubuntu/Debian:**
```bash
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER
# Log out and back in for group change to take effect
```

**RHEL/CentOS/Amazon Linux:**
```bash
sudo yum install -y docker
sudo systemctl start docker
sudo systemctl enable docker
sudo usermod -aG docker $USER
```

---

## Step 1: Get the Code onto the Server

**Option A — Git clone (if you have a repo):**
```bash
git clone <your-repo-url> /opt/change-management
cd /opt/change-management
```

**Option B — SCP from your local machine:**
```bash
# Run this from your LOCAL machine
scp -r "/Users/josepha/Downloads/Claude Working/CM" user@your-server:/opt/change-management
```

**Option C — Already on the machine:**
```bash
cd "/Users/josepha/Downloads/Claude Working/CM"
```

---

## Step 2: Configure Environment Variables

```bash
# Copy the production template
cp .env.production .env

# Edit with your values
nano .env    # or vim, or any editor
```

**Required changes:**

| Variable | What to Set |
|---|---|
| `DB_PASSWORD` | Strong database password (e.g. `openssl rand -hex 16`) |
| `JWT_SECRET` | Random secret for JWT signing (e.g. `openssl rand -hex 32`) |
| `ANTHROPIC_API_KEY` | Your Anthropic API key from https://console.anthropic.com (optional — falls back to rule-based evaluation without it) |
| `APP_PORT` | Port for the web UI (default: 80). Change to 8080 etc. if 80 is in use |

Quick one-liner to generate secrets:
```bash
echo "DB_PASSWORD=$(openssl rand -hex 16)"
echo "JWT_SECRET=$(openssl rand -hex 32)"
```

---

## Step 3: Build and Start

```bash
# Build all containers and start in detached mode
docker compose up -d --build
```

This starts three containers:
- **postgres** — PostgreSQL 16 on port 5432
- **backend** — Express API on port 3001
- **frontend** — Nginx serving React app on port 80 (or APP_PORT)

### Verify everything is running:
```bash
docker compose ps
```

Expected output:
```
NAME                    STATUS              PORTS
cm-postgres-1           Up (healthy)        0.0.0.0:5432->5432/tcp
cm-backend-1            Up                  0.0.0.0:3001->3001/tcp
cm-frontend-1           Up                  0.0.0.0:80->80/tcp
```

### Check backend health:
```bash
curl http://localhost:3001/api/health
# Should return: {"status":"ok","timestamp":"..."}
```

---

## Step 4: Seed the Database

Run the seed script to create demo users and populate the system registry:

```bash
docker compose exec backend node src/seeds/seed.js
```

This creates:

| Email | Password | Role |
|---|---|---|
| admin@company.com | admin123 | admin |
| john@company.com | password123 | requester |
| sarah@company.com | password123 | approver |
| mike@company.com | password123 | cab_member |

And 12 sample systems (Active Directory, Core Database, Email Server, Network Backbone, etc.)

---

## Step 5: Access the Application

- **Local machine:** http://localhost (or http://localhost:APP_PORT)
- **Remote server:** http://your-server-ip (or http://your-domain)

Log in with any of the demo accounts above.

---

## Common Operations

### View logs
```bash
# All services
docker compose logs -f

# Specific service
docker compose logs -f backend
docker compose logs -f postgres
docker compose logs -f frontend
```

### Restart services
```bash
# Restart everything
docker compose restart

# Restart one service
docker compose restart backend
```

### Stop everything
```bash
docker compose down
```

### Stop everything AND delete database data
```bash
docker compose down -v
```
> **Warning:** The `-v` flag deletes the PostgreSQL volume. All data will be lost.

### Rebuild after code changes
```bash
docker compose up -d --build
```

### Run a one-off command in the backend container
```bash
docker compose exec backend node -e "console.log('hello')"
```

### Connect to PostgreSQL directly
```bash
docker compose exec postgres psql -U postgres -d change_management
```

---

## Updating the Application

```bash
# Pull latest code (if using git)
git pull

# Rebuild and restart
docker compose up -d --build

# If there are database model changes, the backend auto-syncs on startup (ALTER mode)
# For a clean reset, seed again:
docker compose exec backend node src/seeds/seed.js
```

---

## Production Hardening Checklist

Before exposing to real users, consider the following:

- [ ] **Change all default passwords** — DB_PASSWORD, JWT_SECRET, and demo user passwords
- [ ] **Set ANTHROPIC_API_KEY** — Enables Claude-powered risk evaluations instead of rule-based fallback
- [ ] **Put behind HTTPS** — Use a reverse proxy (Caddy, Traefik, or nginx with Let's Encrypt) in front of the frontend container
- [ ] **Restrict database port** — Remove the `ports: "5432:5432"` mapping from docker-compose.yml so PostgreSQL is only accessible from other containers, not the host
- [ ] **Set up backups** — Schedule PostgreSQL dumps:
  ```bash
  # Add to crontab: daily backup at 2 AM
  0 2 * * * docker compose exec -T postgres pg_dump -U postgres change_management | gzip > /backups/cm-$(date +\%Y\%m\%d).sql.gz
  ```
- [ ] **Firewall** — Only expose ports 80/443 (and 22 for SSH) on remote servers
- [ ] **Log rotation** — Docker logs can grow large. Configure in `/etc/docker/daemon.json`:
  ```json
  {
    "log-driver": "json-file",
    "log-opts": { "max-size": "10m", "max-file": "3" }
  }
  ```

---

## Adding HTTPS with Caddy (Recommended)

The simplest way to add HTTPS on a remote server with a domain name:

1. Install Caddy: https://caddyserver.com/docs/install
2. Change `APP_PORT` in `.env` to `8080` (so Caddy can use port 80/443)
3. Rebuild: `docker compose up -d --build`
4. Create `/etc/caddy/Caddyfile`:
   ```
   your-domain.com {
       reverse_proxy localhost:8080
   }
   ```
5. Start Caddy: `sudo systemctl start caddy`

Caddy automatically provisions and renews Let's Encrypt certificates.

---

## Troubleshooting

**Container won't start — port already in use:**
```bash
# Find what's using the port
sudo lsof -i :80
# Either stop that process or change APP_PORT in .env
```

**Backend can't connect to database:**
```bash
# Check if postgres is healthy
docker compose ps
# Check postgres logs
docker compose logs postgres
# The backend waits for postgres healthcheck — if it's still starting, just wait
```

**Frontend shows blank page:**
```bash
# Check frontend build succeeded
docker compose logs frontend
# Rebuild
docker compose up -d --build frontend
```

**"Cannot find module" errors in backend:**
```bash
# Rebuild the backend container (re-runs npm install)
docker compose build --no-cache backend
docker compose up -d
```

**Reset everything from scratch:**
```bash
docker compose down -v
docker compose up -d --build
docker compose exec backend node src/seeds/seed.js
```
