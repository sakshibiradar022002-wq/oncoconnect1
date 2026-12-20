#!/bin/bash
# VELTRUVIA VM — install weekly restore-drill service + timer (Sunday 03:30 UTC)
set -e
APP="${APP_DIR:-/home/ubuntu/veltruvia/app}"
REPO="${REPO_DIR:-/home/ubuntu/veltruvia-repo}"
echo "== 1. first run now (proves it works) =="
cd "$REPO" && node scripts/restore-drill.mjs --ledger 2>&1 | tail -3

cat <<'EOF' | sudo tee /etc/systemd/system/veltruvia-restore-drill.service >/dev/null
[Unit]
Description=VELTRUVIA weekly restore drill

[Service]
Type=oneshot
User=ubuntu
WorkingDirectory=/home/ubuntu/veltruvia-repo
ExecStart=/usr/bin/node /home/ubuntu/veltruvia-repo/scripts/restore-drill.mjs --ledger
EOF

cat <<'EOF' | sudo tee /etc/systemd/system/veltruvia-restore-drill.timer >/dev/null
[Unit]
Description=Run VELTRUVIA restore drill weekly (Sunday 03:30 UTC)

[Timer]
OnCalendar=Sun *-*-* 03:30:00 UTC
Persistent=true

[Install]
WantedBy=timers.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable --now veltruvia-restore-drill.timer
echo "== timer list =="
systemctl list-timers veltruvia-restore-drill.timer --no-pager | head -4
echo "== drill log =="
tail -2 "$APP/../data/restore-drill.log" 2>/dev/null || tail -2 /home/ubuntu/veltruvia/data/restore-drill.log 2>/dev/null || true
