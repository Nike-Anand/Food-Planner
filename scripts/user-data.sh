#!/bin/bash
exec > >(tee /var/log/user-data.log|logger -t user-data -s 2>/dev/console) 2>&1
echo "Starting Food Planner installation at $(date)"

dnf update -y
dnf install -y nodejs20 awscli

mkdir -p /opt/food-planner
cd /opt/food-planner

echo "Fetching app from S3..."
aws s3 cp s3://food-planner-726292817495/app.tar.gz .
tar -xzf app.tar.gz

cat << 'EOF' > /etc/systemd/system/food-planner.service
[Unit]
Description=Food Planner Next.js Application
After=network.target

[Service]
Type=simple
User=root
WorkingDirectory=/opt/food-planner
Environment=PORT=80
Environment=NODE_ENV=production
Environment=NEXT_PUBLIC_SUPABASE_URL=https://jjhaibclgcxvnoqmlafu.supabase.co
Environment=NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_b-cBIqE7r0Pov-JjHP18UA_cirHafhx
Environment=NEXT_PUBLIC_FLAGSMITH_ENV_KEY=XwttovMMSnU3HSHuwaDeBz
Environment=NEXT_PUBLIC_FLAGSMITH_ENVIRONMENT_ID=XwttovMMSnU3HSHuwaDeBz
Environment=FLAGSMITH_SERVER_KEY=ser.AfuMnuiErg8Umw3D4AvswR
Environment=FLAGSMITH_SERVER_SIDE_ENVIRONMENT_KEY=ser.AfuMnuiErg8Umw3D4AvswR
ExecStart=/usr/bin/node server.js
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable --now food-planner
echo "Food Planner service started at $(date)"
