#!/bin/bash
# run.sh

export K6_WEB_DASHBOARD=true
export VUS=5
export DURATION="5m"
export JOURNEY="all"

k6 run main.js  --out influxdb=http://localhost:8086/k6d --out json=results.json --summary-export=summary.json