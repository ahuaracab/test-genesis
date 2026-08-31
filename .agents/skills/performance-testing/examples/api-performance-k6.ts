/**
 * API Performance Test — K6 (TypeScript)
 *
 * Scenario: Login flow under load
 * Pattern: Ramp-up (0→100 VUs over 2 min) → Plateau (6 min at 100 VUs) → Ramp-down (2 min to 0)
 *
 * Run:
 *   k6 run examples/api-performance-k6.ts --vus 100 --duration 600s
 *   bun run perf:api --provider k6 --scenario load
 *
 * Metrics:
 *   - Response time (p50, p95, p99)
 *   - Throughput (requests per second)
 *   - Error rate
 *   - Success rate
 *
 * Independent: Requires NO API Load test framework (K6 is standalone)
 * ISTQB: CTAL-TA Performance Testing, Load Testing pattern
 */

import http from 'k6/http';
import { check, group, sleep } from 'k6';

// Configuration (can be overridden via CLI or environment)
const BASE_URL = __ENV.BASE_URL || 'https://api.example.com';
const SCENARIO = __ENV.SCENARIO || 'load';

// Test options: define load pattern and thresholds
export const options = {
  // Load pattern: ramp-up → plateau → ramp-down
  stages: [
    { duration: '2m', target: 100 },   // Ramp up from 0 to 100 VUs over 2 minutes
    { duration: '6m', target: 100 },   // Stay at 100 VUs for 6 minutes
    { duration: '2m', target: 0 },     // Ramp down from 100 to 0 VUs over 2 minutes
  ],

  // Threshold gates: fail if thresholds exceeded
  thresholds: {
    'http_req_duration': ['p(95)<2000', 'p(99)<5000'],  // p95 < 2s, p99 < 5s
    'http_req_failed': ['rate<0.01'],                    // Error rate < 1%
    'http_reqs': ['rate>100'],                           // Throughput > 100 req/s
    'http_req_duration{staticAsset:true}': ['p(99)<1000'], // Static assets < 1s
  },

  // Summary time period (collect stats every 60 seconds)
  summaryTrendStats: ['avg', 'min', 'max', 'p(50)', 'p(95)', 'p(99)'],

  // Cloud integration (optional)
  cloud: {
    projectID: 0,  // Set to your K6 Cloud project ID
    name: 'API Performance Test',
  },
};

/**
 * Setup: Initialize test data (runs once before all VUs)
 */
export function setup() {
  console.log(`Starting performance test: ${SCENARIO}`);
  return { baseUrl: BASE_URL };
}

/**
 * VU code: Runs for each virtual user
 * This is the main test logic that measures performance
 */
export default function (data) {
  const baseUrl = data.baseUrl;

  // Group 1: Login flow
  group('Login', () => {
    // Prepare credentials
    const credentials = JSON.stringify({
      email: `perf-test-${__VU}@example.com`,
      password: 'performance-test-password',
    });

    // POST: Login request
    const loginResponse = http.post(`${baseUrl}/api/auth/login`, credentials, {
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': `K6 Performance Test (VU: ${__VU})`,
      },
      tags: { name: 'LoginRequest' },
    });

    // Check login response
    check(loginResponse, {
      'Login status is 200': (r) => r.status === 200,
      'Login response time < 2s': (r) => r.timings.duration < 2000,
      'Login response has token': (r) => r.body && r.body.includes('token'),
      'Login error rate is low': (r) => r.status !== 401 && r.status !== 500,
    });

    // Extract token (mock; adjust for your API)
    const token = loginResponse.body.match(/token["\']?\s*:\s*["\']?([a-zA-Z0-9._-]+)/)?.[1] || 'mock-token';

    // Sleep to simulate user think time (1-3 seconds between requests)
    sleep(__VU % 3 + 1);

    // Group 2: Authenticated requests
    group('Dashboard API', () => {
      // GET: Fetch user profile (authenticated)
      const profileResponse = http.get(`${baseUrl}/api/users/profile`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'User-Agent': `K6 Performance Test (VU: ${__VU})`,
        },
        tags: {
          name: 'ProfileRequest',
          staticAsset: false,
        },
      });

      check(profileResponse, {
        'Profile status is 200': (r) => r.status === 200,
        'Profile response time < 1s': (r) => r.timings.duration < 1000,
        'Profile response has user data': (r) => r.body && r.body.includes('user'),
      });

      // GET: Fetch dashboard data
      const dashboardResponse = http.get(`${baseUrl}/api/dashboard`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        tags: {
          name: 'DashboardRequest',
          staticAsset: false,
        },
      });

      check(dashboardResponse, {
        'Dashboard status is 200': (r) => r.status === 200,
        'Dashboard response time < 3s': (r) => r.timings.duration < 3000,
      });

      // Batch: Multiple requests (simulating dashboard widget loads)
      const batchRequests = [
        {
          method: 'GET',
          url: `${baseUrl}/api/dashboard/widgets/revenue`,
          headers: { Authorization: `Bearer ${token}` },
        },
        {
          method: 'GET',
          url: `${baseUrl}/api/dashboard/widgets/users`,
          headers: { Authorization: `Bearer ${token}` },
        },
        {
          method: 'GET',
          url: `${baseUrl}/api/dashboard/widgets/analytics`,
          headers: { Authorization: `Bearer ${token}` },
        },
      ];

      const batchResponses = http.batch(batchRequests);

      batchResponses.forEach((response, idx) => {
        check(response, {
          [`Widget ${idx} status is 200`]: (r) => r.status === 200,
          [`Widget ${idx} response time < 2s`]: (r) => r.timings.duration < 2000,
        });
      });

      sleep(2);
    });

    // Group 3: Logout
    group('Logout', () => {
      const logoutResponse = http.post(
        `${baseUrl}/api/auth/logout`,
        {},
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          tags: { name: 'LogoutRequest' },
        }
      );

      check(logoutResponse, {
        'Logout status is 200 or 204': (r) => r.status === 200 || r.status === 204,
        'Logout completes quickly': (r) => r.timings.duration < 500,
      });
    });
  });

  // Main sleep (think time between users' login attempts)
  sleep(5);
}

/**
 * Teardown: Cleanup after test (runs once after all VUs finish)
 */
export function teardown(data) {
  console.log(`Performance test completed: ${SCENARIO}`);
  console.log(`Base URL: ${data.baseUrl}`);
  // Clean up any test data if needed
}

/**
 * Scenario Variations (can be invoked with --scenario flag)
 *
 * Smoke Test:
 *   k6 run examples/api-performance-k6.ts --stage "0s:1" --stage "10s:1"
 *   Purpose: Quick sanity check (1 VU, 10 seconds)
 *
 * Stress Test:
 *   k6 run examples/api-performance-k6.ts --stage "0s:0" --stage "3m:500" --stage "2m:500"
 *   Purpose: Push to breaking point (0→500 VUs over 3 min, then ramp down)
 *
 * Spike Test:
 *   k6 run examples/api-performance-k6.ts --stage "0s:100" --stage "30s:300" --stage "2m:100"
 *   Purpose: Sudden 3x load increase (100 VUs → 300 VUs instantly)
 *
 * Endurance Test:
 *   k6 run examples/api-performance-k6.ts --stage "0s:0" --stage "1m:75" --stage "4h:75" --stage "1m:0"
 *   Purpose: Long-running test (4 hours at 75 VUs, detect memory leaks)
 */

/**
 * Translation to Other Frameworks
 *
 * GATLING (Scala):
 *   scn.inject(
 *     rampUsers(100).during(2.minutes),
 *     holdUsers(100).during(6.minutes),
 *     rampUsers(100).during(2.minutes)
 *   )
 *   .assertions(
 *     global.responseTime.percentile(95).lt(2000),
 *     global.failedRequests.percent.lt(1)
 *   )
 *
 * JMETER (XML):
 *   <ThreadGroup guiclass="ThreadGroupGui">
 *     <elementProp name="ThreadGroup.main_controller">
 *       <stringProp name="ThreadGroup.num_threads">100</stringProp>
 *       <stringProp name="ThreadGroup.ramp_time">120</stringProp>
 *       <elementProp name="ThreadGroup.scheduler_configuration">
 *         <boolProp name="ThreadGroup.scheduler">true</boolProp>
 *         <stringProp name="ThreadGroup.duration">600</stringProp>
 *       </elementProp>
 *     </elementProp>
 *   </ThreadGroup>
 */

/**
 * ISTQB Alignment
 * - CTAL-TA: Performance Testing (Load Testing pattern)
 * - CTFL §6: Test Types (Performance)
 * - Metrics: Response time percentiles, throughput, error rate
 * - Thresholds: Defined via options.thresholds
 * - Report: Allure integration (via k6-allure plugin or JSON export)
 */
