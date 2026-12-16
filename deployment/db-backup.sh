#!/usr/bin/env bash
# export mysql database from remote
set -euo pipefail

FILE="$(date +%F-%H%M)-$REMOTE_DEPLOYMENT_NAME.prod.sql"

ssh "$REMOTE_SERVER" "bash -i -c 'umask 077; cd $REMOTE_DEPLOYMENTS_PATH; mysqldump --defaults-extra-file=$MYSQL_EXTRAS_FILE_PATH -h $MYSQL_HOST -u $MYSQL_USER $MYSQL_DATABASE > $REMOTE_MYSQL_EXPORT_PATH$FILE'"

# copy only the new dump to local
mkdir -p "$LOCAL_MYSQL_BACKUP_PATH"
rsync --archive --verbose --human-readable "$REMOTE_USERNAME@$REMOTE_SERVER:$REMOTE_MYSQL_EXPORT_PATH$FILE" "$LOCAL_MYSQL_BACKUP_PATH"
