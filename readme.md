# Running the Tests

## Start Grafana and InfluxDB:

```sh
# Start monitoring stack
docker-compose up -d

# Check services
docker-compose ps

```

## Smoke Test (Quick validation):

``` bash
# Local API test
k6 run --env SCENARIO=smoke --env BASE_URL=http://localhost:8000 k6-test.js

# With output to InfluxDB
k6 run --out influxdb=http://localhost:8086/k6db --env SCENARIO=smoke --env BASE_URL=http://localhost:8787 k6-test.js

```

## Load Test
```
k6 run --out influxdb=http://localhost:8086/k6db --env SCENARIO=load --env BASE_URL=http://localhost:8787 \
  --env ENV=staging k6-test.js

  ```

```shell
k6 run main.js --out influxdb=${INFLUX_URL}

k6 run main.js --env JOURNEY=UserRegistration

k6 run main.js --env JOURNEY=all
```

```shell


K6_WEB_DASHBOARD=true k6 run main.js --env JOURNEY=all --out influxdb=http://localhost:8086/k6d --web-dashboard-export=report.html

```