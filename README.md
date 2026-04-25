# Centralized Logging System

A complete production-ready logging infrastructure using Node.js, React, Vector, Elasticsearch, Kibana, and Elastic APM.

## Architecture

```
┌─────────────┐      ┌─────────────┐      ┌─────────────┐
│  Frontend   │──────▶│   Backend   │──────▶│    APM      │
│  (React)    │      │  (Express)  │      │   Server    │
└─────────────┘      └──────┬──────┘      └─────────────┘
                            │
                            │ JSON Logs (stdout)
                            ▼
                     ┌─────────────┐
                     │    Docker   │
                     │   Logging   │
                     │    Driver   │
                     └──────┬──────┘
                            │
                            ▼
                     ┌─────────────┐
                     │    Vector   │
                     │  (Log Ship) │
                     └──────┬──────┘
                            │
                            ▼
                     ┌─────────────┐
                     │Elasticsearch│
                     │   (Storage) │
                     └──────┬──────┘
                            │
                            ▼
                     ┌─────────────┐
                     │   Kibana    │
                     │(Visualization)│
                     └─────────────┘
```

## Quick Start

### Prerequisites

- Docker Engine 20.10+
- Docker Compose 2.0+
- 4GB RAM minimum (8GB recommended)

### Start the System

```bash
docker-compose up -d
```

Wait 2-3 minutes for all services to initialize, then access:

| Service   | URL                     | Description              |
|-----------|-------------------------|--------------------------|
| Frontend  | http://localhost:3000   | React UI to test logging |
| Backend   | http://localhost:5000   | Express API              |
| Kibana    | http://localhost:5601   | Log visualization        |

## Services

### Backend (Express + Pino)

**Endpoints:**
- `GET /health` - Health check
- `GET /api/hello` - Returns success message
- `GET /api/error` - Throws intentional error

**Features:**
- Structured JSON logging with Pino
- Correlation ID generation (UUID)
- Request/response logging
- Error logging with stack traces
- Elastic APM integration

### Frontend (React + Vite)

**Features:**
- Test buttons for API endpoints
- Correlation ID tracking
- Console logging
- Error display

### Vector (Log Collector)

**Pipeline:**
1. Collect Docker container logs
2. Parse JSON logs
3. Enrich with metadata (service name, environment, host)
4. Send to Elasticsearch

### Elasticsearch (Log Storage)

- Index pattern: `logs-*`
- Single-node cluster (development)
- 512MB heap size

### Kibana (Visualization)

- Pre-configured to connect to Elasticsearch
- Ready for dashboard creation

## Kibana Setup

### 1. Create Index Pattern

1. Open Kibana: http://localhost:5601
2. Go to **Stack Management** → **Index Patterns** → **Create index pattern**
3. Enter: `logs-*`
4. Select timestamp field: `@timestamp` or `timestamp`
5. Click **Create index pattern**

### 2. Create Dashboard

**Log Count Visualization:**
1. Go to **Analytics** → **Dashboard** → **Create dashboard**
2. Click **Create visualization**
3. Select index pattern: `logs-*`
4. Choose **Bar vertical** chart
5. Metrics: Count of records
6. Buckets: Date histogram on `@timestamp`
7. Save as "Log Volume"

**Error Rate Visualization:**
1. Create another visualization
2. Select index pattern: `logs-*`
3. Choose **Line** chart
4. Add filter: `level: "error"`
5. Metrics: Count of records
6. Buckets: Date histogram on `@timestamp`
7. Save as "Error Rate"

**Service Breakdown:**
1. Create **Pie** chart
2. Buckets: Terms aggregation on `service_name.keyword`
3. Save as "Logs by Service"

### 3. View Logs

1. Go to **Analytics** → **Discover**
2. Select `logs-*` index pattern
3. Filter by:
   - `level:error` - Error logs only
   - `service_name:backend` - Backend logs only
   - `correlation_id:xxx` - Specific request trace

## API Usage

### Healthy Request

```bash
curl http://localhost:5000/api/hello
```

Response:
```json
{
  "success": true,
  "message": "Hello from the logging system!",
  "correlationId": "550e8400-e29b-41d4-a716-446655440000",
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

### Error Request

```bash
curl http://localhost:5000/api/error
```

Response:
```json
{
  "success": false,
  "error": "Intentional error for testing purposes",
  "correlationId": "550e8400-e29b-41d4-a716-446655440001",
  "timestamp": "2024-01-15T10:30:05.000Z"
}
```

## Log Structure

### Backend Log Format (Pino)

```json
{
  "level": "info",
  "time": "2024-01-15T10:30:00.123Z",
  "pid": 1,
  "service": "backend",
  "correlationId": "550e8400-e29b-41d4-a716-446655440000",
  "message": "Request completed",
  "method": "GET",
  "url": "/api/hello",
  "statusCode": 200
}
```

### Vector Enrichment

Vector adds the following fields:
- `service_name` - Container name
- `environment` - "production"
- `host` - Hostname
- `level` - Normalized log level
- `event.category` - Event categorization
- `log_type` - "application"

## Troubleshooting

### Elasticsearch fails to start

```bash
# Check logs
docker logs elasticsearch

# Increase memory (if needed)
docker-compose down
# Edit docker-compose.yml: increase ES_JAVA_OPTS
# - "ES_JAVA_OPTS=-Xms1g -Xmx1g"
docker-compose up -d
```

### No logs in Kibana

```bash
# Check Vector is collecting logs
docker logs vector

# Check Elasticsearch indices
curl http://localhost:9200/_cat/indices

# Verify Vector can reach Elasticsearch
docker exec vector curl http://elasticsearch:9200
```

### Backend connection issues

```bash
# Check backend health
curl http://localhost:5000/health

# View backend logs
docker logs backend
```

## Project Structure

```
.
├── backend/
│   ├── src/
│   │   └── index.js          # Express server with Pino logging
│   ├── Dockerfile
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── App.jsx           # React UI components
│   │   ├── App.css           # Styles
│   │   ├── main.jsx          # Entry point
│   │   └── index.css         # Global styles
│   ├── Dockerfile
│   └── package.json
├── vector/
│   ├── vector.toml           # Vector configuration
│   └── Dockerfile
├── docker-compose.yml          # Orchestration
└── README.md
```

## Environment Variables

### Backend

| Variable                  | Default                       | Description          |
|---------------------------|-------------------------------|----------------------|
| `NODE_ENV`                | `production`                  | Node environment     |
| `PORT`                    | `5000`                        | Server port          |
| `LOG_LEVEL`               | `info`                        | Pino log level       |
| `ELASTIC_APM_SERVER_URL`  | `http://apm-server:8200`      | APM server URL       |

### Vector

| Variable               | Default                        | Description            |
|------------------------|--------------------------------|------------------------|
| `ELASTICSEARCH_HOST`   | `http://elasticsearch:9200`    | Elasticsearch endpoint |
| `ELASTICSEARCH_USER`   | `elastic`                      | ES username            |
| `ELASTICSEARCH_PASSWORD`| `changeme`                    | ES password            |

## Production Considerations

1. **Security**
   - Enable X-Pack security in Elasticsearch
   - Use TLS/SSL for all connections
   - Implement proper authentication

2. **Scalability**
   - Use multi-node Elasticsearch cluster
   - Deploy multiple Vector instances
   - Implement log retention policies

3. **Monitoring**
   - Set up alerts for error thresholds
   - Monitor Elasticsearch cluster health
   - Track log shipping lag

4. **Storage**
   - Implement index lifecycle management
   - Archive old logs to cold storage
   - Set up index templates

## Cleanup

```bash
# Stop all services
docker-compose down

# Remove all data (volumes)
docker-compose down -v

# Remove images
docker-compose down --rmi all
```

## License

MIT
