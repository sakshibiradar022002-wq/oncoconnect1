#!/usr/bin/env bash
# setup-golden-vm.sh — one-shot golden VM setup for a single clinic (ADR-001).
#
# Runs the VM setup scripts in the right order for a fresh Ubuntu 24.04 VM:
#   1. Node 24
#   2. systemd service (veltruvia)
#   3. Caddy reverse proxy (HTTPS)
#   4. nightly backup service + timer
#
# Usage (on the VM, as ubuntu, from the repo root):
#   DOMAIN=server.clinic.example bash scripts/setup-golden-vm.sh
#
# Env overrides:
#   DOMAIN     clinic hostname (default: veltruvia.example.com)
#   APP_DIR    app install dir (default: /home/ubuntu/veltruvia/app)
#   APP_USER   service user (default: ubuntu)
set -Eeuo pipefail

REPO_ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
DOMAIN="${DOMAIN:-veltruvia.example.com}"
APP_DIR="${APP_DIR:-/home/ubuntu/veltruvia/app}"
APP_USER="${APP_USER:-ubuntu}"
VM_DIR="$REPO_ROOT/.freebuff"

say()  { printf '\n\033[1m── %s\033[0m\n' "$*"; }
ok()   { printf '  \033[32m✓\033[0m %s\n' "$*"; }
warn() { printf '  \033[33m!\033[0m %s\n' "$*"; }
die()  { printf '\n  \033[31m✗ %s\033[0m\n\n' "$*" >&2; exit 1; }

[[ -d "$VM_DIR" ]] || die ".freebuff/ not found at $VM_DIR (run from the repo root)"
for s in vm-setup-node24.sh vm-install-service.sh vm-caddy-setup.sh vm-backup-install.sh vm-timer-install.sh; do
  [[ -x "$VM_DIR/$s" ]] || die "missing or non-executable: $VM_DIR/$s"
done

say "1/4 Node 24"
DOMAIN="$DOMAIN" bash "$VM_DIR/vm-setup-node24.sh"
ok "node: $(node --version)"

say "2/4 systemd service"
# stage the unit file where vm-install-service.sh expects it
if [[ ! -f /tmp/veltruvia.service ]]; then
  cp "$VM_DIR/veltruvia.service" /tmp/veltruvia.service
fi
DOMAIN="$DOMAIN" bash "$VM_DIR/vm-install-service.sh"
ok "service installed"

say "3/4 Caddy reverse proxy ($DOMAIN)"
DOMAIN="$DOMAIN" bash "$VM_DIR/vm-caddy-setup.sh"
ok "caddy active"

say "4/4 nightly backup + timer"
bash "$VM_DIR/vm-backup-install.sh"
ok "backup timer enabled"

say "5/5 weekly restore-drill timer"
if [[ -x "$VM_DIR/vm-restore-drill-install.sh" ]]; then
  bash "$VM_DIR/vm-restore-drill-install.sh"
  ok "restore-drill timer enabled"
else
  warn "vm-restore-drill-install.sh not found — skipped"
fi

printf '\n\033[1mGolden VM setup complete.\033[0m\n'
printf '  domain: %s\n  app dir: %s\n' "$DOMAIN" "$APP_DIR"
printf '  next: copy the app bundle + clinic .env, then: sudo systemctl restart veltruvia\n\n'
