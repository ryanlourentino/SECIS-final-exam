#!/bin/sh
# Keep the source read-only and copy it into MySQL's permitted import directory.
cp /input/data.tsv /var/lib/mysql-files/data.tsv || exit 1

# Only the public authentication key is shared with the application.
cp /var/lib/mysql/public_key.pem /var/lib/mysql-files/auth/public_key.pem || exit 1
chmod 644 /var/lib/mysql-files/auth/public_key.pem || exit 1
