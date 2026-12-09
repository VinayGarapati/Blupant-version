#!/usr/bin/env bash
set -euo pipefail

echo "Waiting for MongoDB to accept connections..."
until mongosh --host mongodb:27017 -u "${MONGO_INITDB_ROOT_USERNAME}" -p "${MONGO_INITDB_ROOT_PASSWORD}" --authenticationDatabase admin --eval "db.adminCommand('ping')" >/dev/null 2>&1; do
  sleep 2
done

echo "Checking replica set status..."
RS_STATUS=$(mongosh --host mongodb:27017 -u "${MONGO_INITDB_ROOT_USERNAME}" -p "${MONGO_INITDB_ROOT_PASSWORD}" --authenticationDatabase admin --quiet --eval "try { rs.status().ok } catch (e) { 0 }")

if [ "$RS_STATUS" != "1" ]; then
  echo "Initiating single-node replica set rs0..."
  mongosh --host mongodb:27017 -u "${MONGO_INITDB_ROOT_USERNAME}" -p "${MONGO_INITDB_ROOT_PASSWORD}" --authenticationDatabase admin --eval 'rs.initiate({_id: "rs0", members: [{ _id: 0, host: "mongodb:27017" }]})'
fi

echo "Waiting for PRIMARY election..."
until [ "$(mongosh --host mongodb:27017 -u "${MONGO_INITDB_ROOT_USERNAME}" -p "${MONGO_INITDB_ROOT_PASSWORD}" --authenticationDatabase admin --quiet --eval 'db.hello().isWritablePrimary')" = "true" ]; do
  sleep 2
done

echo "MongoDB replica set rs0 is ready."

