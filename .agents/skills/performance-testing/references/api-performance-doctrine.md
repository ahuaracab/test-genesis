# API Performance Testing Doctrine

> Multi-provider agnóstic approach to API performance testing: K6, Gatling, JMeter as first-class alternatives. User chooses provider via CLI or config; framework remains consistent.

**Last Updated**: 2026-08-31  
**ISTQB Alignment**: CTAL-TA Performance Testing, CTFL §6 Test Types

---

## Core Concepts

### Why Multi-Provider?
- **K6**: Fast, JavaScript-based, cloud-native, excellent for DevOps
- **Gatling**: Powerful Scala-based DSL, great for complex scenarios, Java ecosystem
- **JMeter**: Industry standard, XML-based, no code (drag-and-drop UI available), mature

**No single provider fits all teams.** This doctrine ensures each is equally supported.

### Load vs Stress vs Spike vs Endurance

| Scenario | VU Profile | Duration | Purpose | Example |
|----------|-----------|----------|---------|---------|
| **Smoke** | 1–5 VUs | 1–2 min | Sanity check; script validity | Before running load tests |
| **Load** | Ramp 0→100 VUs | 10 min (2m ramp, 6m hold, 2m down) | Verify behavior under expected load | Production baseline: 50 peak VUs |
| **Stress** | Ramp 0→500+ VUs | Until failure | Find breaking point | Discover where system degrades |
| **Spike** | Hold 100 VUs, then +300 VUs instantly | 5–10 min | Test sudden demand surge | Cache invalidation, connection pools |
| **Endurance** | Stable 50–100 VUs | 1–4 hours | Detect memory leaks, resource exhaustion | Night run to catch slow degrSystemtion |

---

## Load Test Pattern: Ramp-Up → Plateau → Ramp-Down

### Visualization
```
VUs
│
│          ╭─────────────╮
│         ╱               ╲
│        ╱                 ╲
│       ╱                   ╲
└──────╱─────────────────────╲────→ Time
       0    2min    6min    2min
       ├──────┤    ├──────┤  ├──┤
       Ramp   Plateau      Ramp
       Up                  Down
```

### Pattern Explanation
1. **Ramp-Up (0–2 min)**: Gradually increase VUs from 0 to target (e.g., 100)
   - Avoids overwhelming the system with simultaneous connections
   - Allows server to warm up (JIT compilation, connection pools)
   - Establishes baseline response times

2. **Plateau (2–8 min)**: Hold at target VU count
   - Collect stable metrics under constant load
   - Detect patterns: cache warming, connection starvation
   - Measure throughput, latency percentiles

3. **Ramp-Down (8–10 min)**: Gradually decrease VUs to 0
   - Graceful shutdown; don't orphan connections
   - Measure cooldown behavior, connection cleanup
   - Verify no lingering state corruption

### Configuration Example (YAML)
```yaml
scenarios:
  load:
    ramp_up:
      duration: 120s      # 2 minutes
      steps: 10           # 10 steps of 10 VUs each
    plateau:
      duration: 360s      # 6 minutes at full VUs
      vus: 100
    ramp_down:
      duration: 120s      # 2 minutes
```

---

## Stress Testing Pattern

### Objective
Push beyond expected load to discover:
- Where response times become unacceptable
- Memory leaks or connection pool exhaustion
- Error thresholds and graceful degrSystemtion

### Pattern
```yaml
scenarios:
  stress:
    ramp_up:
      duration: 180s
      steps: 20           # Slower ramp for stress
      max_vus: 1000       # Much higher target
    plateau:
      duration: 300s      # 5 min at high load
      vus: 1000
```

### Success Criteria
- System remains responsive (p99 response time < 10s, not timeout)
- No cascading failures (error rate < 50% even under stress)
- Recovery is possible (no permanent connection leaks)

---

## Spike Testing Pattern

### Objective
Simulate sudden demand surge (e.g., traffic spike after marketing campaign).

### Pattern
```yaml
scenarios:
  spike:
    phases:
      - duration: 60s
        vus: 100
      - duration: 30s
        vus: 500            # Sudden 5x increase
      - duration: 120s
        vus: 100            # Back to normal
```

### Success Criteria
- Response time degrSystemtion is bounded (not infinite)
- Error rate during spike < 5% (acceptable transient errors)
- No deadlocks or cascading failures
- Recovery to baseline after spike subsides

---

## Endurance Testing Pattern

### Objective
Run stable load for hours to detect:
- Memory leaks
- Connection pool degrSystemtion
- Disk space issues
- Database connection starvation

### Pattern
```yaml
scenarios:
  endurance:
    phases:
      - duration: 14400s  # 4 hours
        vus: 75
        rate: 10           # Steady request rate
```

### Success Criteria
- Response times remain stable (p50, p95, p99 don't increase over time)
- No memory growth > 5% per hour
- Error rate constant or decreasing (not increasing over time)
- No resource file descriptor exhaustion

---

## Key Metrics & Thresholds

### Metrics

| Metric | Definition | Typical Threshold (PASS) |
|--------|-----------|--------------------------|
| **Response Time (p50)** | 50th percentile | < 500ms |
| **Response Time (p95)** | 95th percentile | < 2000ms |
| **Response Time (p99)** | 99th percentile | < 5000ms |
| **Throughput** | Requests per second | > 100 req/s |
| **Error Rate** | % of failed requests | < 1% |
| **Availability** | % of successful requests | > 99% |

### Threshold Gates

#### K6 (JavaScript/TypeScript)
```javascript
export let options = {
  thresholds: {
    http_req_duration: ['p(95)<2000', 'p(99)<5000'],
    http_req_failed: ['rate<0.01'],
    http_reqs: ['rate>100'],
  },
};
```

#### Gatling (Scala)
```scala
setUp(
  scn.inject(
    constantUsersPerSec(10).during(60.seconds)
  )
).assertions(
  global.responseTime.percentile(0.95).lt(2000),
  global.responseTime.percentile(0.99).lt(5000),
  global.failedRequests.percent.lt(1),
  global.successfulRequests.count.gt(100)
)
```

#### JMeter (XML via Beanshell/Groovy)
```xml
<ResultCollector>
  <elementProp name="resultCollector.samplers" class="org.apache.jmeter.config.ConfigTestElement"/>
  <!-- Via assertion post-processors and listeners -->
</ResultCollector>
```

---

## Provider-Specific Usage Guide

### Using K6

#### Installation
```bash
npm install -g k6
# or
brew install k6
```

#### Run
```bash
bun run perf:api --provider k6 --scenario load
k6 run examples/api-performance-k6.ts --vus 100 --duration 600s
```

#### Output
- Console: Real-time metrics (VUs, req/s, p95 latency)
- JSON: `--out json=results.json` → Allure integration
- Cloud: `--out cloud` → k6 Cloud dashboard

#### Translation to Gatling/JMeter
- K6 `http.post()` → Gatling `post()` or JMeter HTTP Sampler
- K6 `check()` → Gatling assertions or JMeter Response Assertions
- K6 `group()` → Gatling `exec()` blocks or JMeter Simple Controller

---

### Using Gatling

#### Installation
```bash
# Via Maven/Gradle, or
wget https://repo1.maven.org/maven2/io/gatling/gatling-charts-highcharts-bundle/...
```

#### Run
```bash
bun run perf:api --provider gatling --scenario load
gatling.sh -sf examples -sc ApiPerformanceGatling
```

#### Output
- Console: Real-time statistics
- HTML Reports: `results/` directory, simulation.log
- JUnit XML: Via reporters configuration → Allure integration

#### Translation to K6/JMeter
- Gatling `post(url)` → K6 `http.post(url)` or JMeter HTTP Request
- Gatling assertions → K6 checks or JMeter assertions
- Gatling `feed()` (CSV data) → K6 iterating over data or JMeter CSV Data Set Config

---

### Using JMeter

#### Installation
```bash
# Download from https://jmeter.apache.org/
# Extract, add bin/ to PATH
jmeter --version
```

#### Run
```bash
bun run perf:api --provider jmeter --scenario load
jmeter -n -t examples/api-performance-jmeter.jmx -l results.csv -j jmeter.log
```

#### Output
- CSV: `results.csv` with request/response data
- Log: `jmeter.log` with debug info
- JUnit XML: Via Summariser Listener → Allure integration
- HTML Report: Via built-in report generators

#### Translation to K6/Gatling
- JMeter HTTP Request Sampler → K6 `http.post()` or Gatling `post()`
- JMeter Response Assertion → K6 check or Gatling assertion
- JMeter CSV Data Set Config → K6 data iteration or Gatling `feed()`

---

## Configuration YAML Template

```yaml
---
api_performance:
  base_url: "https://api.example.com"
  
  # Global settings
  global:
    timeout: 30s
    summary_duration: 60s
    
  # Provider-specific: which to use?
  provider: "k6"  # Options: k6, gatling, jmeter
  
  # Scenario: load, stress, spike, endurance, smoke
  scenario: "load"
  
  # Load profile
  vus:
    min: 1
    max: 100
  
  duration:
    ramp_up: 120s
    plateau: 360s
    ramp_down: 120s
  
  # Endpoints to test (each provider translates these into requests)
  endpoints:
    - method: "POST"
      path: "/api/auth/login"
      name: "login"
      body:
        username: "test@example.com"
        password: "securepassword"
      
    - method: "GET"
      path: "/api/users/profile"
      name: "get_profile"
  
  # Thresholds (provider interprets these)
  thresholds:
    response_time_p95: 2000ms
    response_time_p99: 5000ms
    error_rate: 0.01          # 1%
    throughput_min: 100       # req/s
  
  # Integrations
  allure:
    enabled: true
    results_dir: "./allure-results"
  
  # Smoke test (quick sanity check)
  smoke:
    vus: 1
    duration: 60s
```

---

## CLI Override Examples

### K6 Load Test with Custom Duration
```bash
bun run perf:api --provider k6 --scenario load --duration 900 --vus 150
```

### Gatling Stress Test
```bash
bun run perf:api --provider gatling --scenario stress --vus 500
```

### JMeter Spike Test with Custom Config
```bash
bun run perf:api --provider jmeter --scenario spike --config ./perf/custom-config.yaml
```

---

## Allure Integration

Each provider outputs results compatible with Allure:

### K6 JSON → Allure
```bash
k6 run examples/api-performance-k6.ts --out json=allure-results/k6-results.json
allure generate allure-results --clean -o allure-report
```

### Gatling JUnit XML → Allure
```bash
# Gatling reporter configured to output JUnit XML
# Allure auto-discovers *.xml in allure-results/
allure generate allure-results --clean -o allure-report
```

### JMeter CSV/XML → Allure
```bash
# JMeter Summariser outputs XML/CSV
# Post-process to JUnit XML, save to allure-results/
allure generate allure-results --clean -o allure-report
```

---

## Failure & Recovery

### Common Failures

#### K6: "Connection Refused"
- Check target API is running and reachable
- Verify base_url in config is correct
- Check firewall/VPN access

#### Gatling: "OutOfMemory"
- Increase JVM heap: `export JAVA_OPTS="-Xmx4g"`
- Reduce VU count or duration
- Check for connection leaks in simulation

#### JMeter: "Timeout"
- Increase timeout: `timeout: 60s` in config
- Verify API is responsive (manual curl test first)
- Check connection pool exhaustion (logs)

### Recovery
1. Reduce VU count by 50%
2. Increase ramp-up duration to slow scaling
3. Verify API health endpoint responds
4. Retry with smaller duration (e.g., 2 min instead of 10 min)

---

## Best Practices

1. **Start Small**: Always run smoke test first (1–5 VUs, 2 min)
2. **Know Baseline**: Establish p50/p95/p99 under normal load before stress testing
3. **Monitor Infrastructure**: Watch server CPU, memory, connections during test
4. **Repeat Tests**: Run 3 times, report median; avoid outliers from cold starts
5. **Isolate Variables**: Test one endpoint at a time before full scenario
6. **Degrade Gracefully**: Verify system doesn't crash under spike/stress; errors are OK
7. **Clean Up**: Stop tests gracefully; verify no orphaned connections or processes

---

## References

- **K6 Docs**: https://k6.io/docs/
- **Gatling Docs**: https://gatling.io/docs/
- **JMeter Docs**: https://jmeter.apache.org/usermanual/
- **ISTQB CTAL-TA**: Performance Testing module
- **CTFL §6**: Test Types (Performance Testing)

---

*API Performance Testing Doctrine — K6/Gatling/JMeter Agnóstica*
