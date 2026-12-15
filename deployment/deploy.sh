#!/usr/bin/env bash
set -euo pipefail

: "${LOCAL_PATH:?}" "${REMOTE_SERVER:?}" "${REMOTE_USERNAME:?}" "${REMOTE_PATH:?}"
: "${REMOTE_DEPLOYMENTS_PATH:?}" "${REMOTE_DEPLOYMENT_NAME:?}"
: "${ADMIN_USER_EMAIL:?}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# non-interactive ssh: no tty, no stdin, detect dead connections instead of hanging forever
SSH_OPTS=(-o ConnectTimeout=15 -o ServerAliveInterval=15 -o ServerAliveCountMax=4)
# node/npm/pm2 live in the fnm default alias; ~/.bashrc is not loaded by non-interactive shells
# UV_USE_IO_URING=0: Node 20 with io_uring hangs npm in the kernel 5.15.0-208 (task state D)
REMOTE_ENV='export PATH=$HOME/.local/share/fnm/aliases/default/bin:$PATH UV_USE_IO_URING=0'
HEALTH_URL="https://${REMOTE_DEPLOYMENT_NAME}/"

# do not run --delete with an empty or missing build folder
[ -f "${LOCAL_PATH}index.js" ] || { echo "Error: ${LOCAL_PATH}index.js not found. Run the build first." >&2; exit 1; }

# DRY_RUN=1 shows the file changes and does not change the server
DRY_RUN="${DRY_RUN:-0}"
RSYNC_OPTS=(--archive --verbose --human-readable)
if [ "$DRY_RUN" = "1" ]; then RSYNC_OPTS+=(--dry-run); fi

# add package.json to build folder
cp -p package.json "$LOCAL_PATH"
cp -p package-lock.json "$LOCAL_PATH"
# add prisma folder to build folder
cp -pR prisma "$LOCAL_PATH"
# add server setup script to build folder
cp -p deployment/prodServer.ts "$LOCAL_PATH"
# copy server setup script dependencies to build folder, exclude sveltekit serverside module
find src/lib/websocket/ -type f ! -name websocket.server.ts -exec cp -t "$LOCAL_PATH" {} +

# deploy files
rsync "${RSYNC_OPTS[@]}" --delete --exclude node_modules --filter 'protect .env' -e "ssh ${SSH_OPTS[*]}" "$LOCAL_PATH" "$REMOTE_USERNAME@$REMOTE_SERVER:$REMOTE_PATH"

# deploy the PM2 configuration of this app
ECOSYSTEM_FILE="$REMOTE_DEPLOYMENTS_PATH$REMOTE_DEPLOYMENT_NAME.ecosystem.config.cjs"
rsync "${RSYNC_OPTS[@]}" -e "ssh ${SSH_OPTS[*]}" "$SCRIPT_DIR/ecosystem.config.cjs" "$REMOTE_USERNAME@$REMOTE_SERVER:$ECOSYSTEM_FILE"

if [ "$DRY_RUN" = "1" ]; then
	echo "Dry run: no install, no restart."
	exit 0
fi

# install dependencies and migrate database
ssh "${SSH_OPTS[@]}" "$REMOTE_SERVER" "$REMOTE_ENV; set -e; cd $REMOTE_PATH; timeout 600 npm ci --no-progress; timeout 300 npx prisma migrate deploy" </dev/null

# restart: delete + start so the latest ecosystem file and env are used
# (pm2 restart keeps the old process env and does not read the ecosystem file again)
ssh "${SSH_OPTS[@]}" "$REMOTE_SERVER" "$REMOTE_ENV; set -e; cd $REMOTE_DEPLOYMENTS_PATH; pm2 delete $REMOTE_DEPLOYMENT_NAME || true; ADMIN_USER_EMAIL='$ADMIN_USER_EMAIL' pm2 start $ECOSYSTEM_FILE; pm2 save" </dev/null

# check that the site answers (HTTP status below 400)
for i in 1 2 3 4 5 6 7 8 9 10; do
	if curl -fsS -o /dev/null --max-time 10 "$HEALTH_URL"; then
		echo "Deployment complete: $HEALTH_URL answers."
		exit 0
	fi
	sleep 3
done
echo "Error: $HEALTH_URL does not answer. Check: ssh $REMOTE_SERVER 'tail ~/deployments/logs/$REMOTE_DEPLOYMENT_NAME.error.log'" >&2
exit 1
