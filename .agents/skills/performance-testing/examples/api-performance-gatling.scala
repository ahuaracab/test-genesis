/**
 * API Performance Test — Gatling (Scala)
 *
 * Scenario: Login flow under load
 * Pattern: Ramp-up (0→100 VUs over 2 min) → Plateau (6 min at 100 VUs) → Ramp-down (2 min to 0)
 *
 * Run:
 *   gatling.sh -sf src/test/scala -s ApiPerformanceGatling
 *   bun run perf:api --provider gatling --scenario load
 *
 * Metrics:
 *   - Response time (p50, p95, p99, min, max)
 *   - Throughput (requests per second)
 *   - Error rate
 *   - Success rate
 *   - Active users over time
 *
 * Independent: Requires NO other API Load test framework (Gatling is standalone)
 * ISTQB: CTAL-TA Performance Testing, Load Testing pattern
 */

package apiperformance

import scala.concurrent.duration._
import io.gatling.core.Predef._
import io.gatling.http.Predef._
import io.gatling.core.scenario.Simulation
import java.util.UUID

class ApiPerformanceGatling extends Simulation {

  // Configuration
  val baseUrl = System.getProperty("baseUrl", "https://api.example.com")
  val scenario = System.getProperty("scenario", "load")

  // Feeder: Generate test data for each VU
  val userFeeder = Iterator.continually(Map(
    "email" -> s"perf-test-${UUID.randomUUID().toString}@example.com",
    "password" -> "performance-test-password",
    "userId" -> UUID.randomUUID().toString,
  ))

  // HTTP Configuration
  val httpProtocol = http
    .baseUrl(baseUrl)
    .acceptHeader("application/json")
    .userAgentHeader("Gatling Performance Test")
    .check(status.in(200, 201, 204, 401, 403, 500))  // Accept various statuses for analysis
    .disableCaching  // Disable caching to measure actual API performance

  /**
   * Scenario 1: Login and Access Dashboard
   * Simulates a user logging in, accessing profile, dashboard widgets, then logging out
   */
  val loginScenario = scenario("Login Flow")
    .feed(userFeeder)
    .exec(
      // Group 1: Login
      group("Login") {
        exec(
          http("POST /api/auth/login")
            .post("/api/auth/login")
            .header("Content-Type", "application/json")
            .body(StringBody(
              """{"email": "${email}", "password": "${password}"}"""
            ))
            .check(status.is(200))
            .check(jsonPath("$.token").saveAs("authToken"))
            .check(responseTime.lt(2000))  // Response time < 2s
        )
      }
    )
    .pause(1, 3)  // Simulate think time (1-3 seconds)

    .exec(
      // Group 2: Access Dashboard
      group("Dashboard API") {
        exec(
          http("GET /api/users/profile")
            .get("/api/users/profile")
            .header("Authorization", "Bearer ${authToken}")
            .check(status.is(200))
            .check(responseTime.lt(1000))  // Response time < 1s
        )
      }
    )
    .pause(1)

    .exec(
      group("Dashboard API") {
        exec(
          http("GET /api/dashboard")
            .get("/api/dashboard")
            .header("Authorization", "Bearer ${authToken}")
            .check(status.is(200))
            .check(responseTime.lt(3000))  // Response time < 3s
        )
      }
    )
    .pause(1)

    .exec(
      // Group 3: Load Dashboard Widgets (parallel requests via Gatling's batch simulation)
      group("Dashboard Widgets") {
        exec(
          http("GET /api/dashboard/widgets/revenue")
            .get("/api/dashboard/widgets/revenue")
            .header("Authorization", "Bearer ${authToken}")
            .check(status.is(200))
            .check(responseTime.lt(2000))
        )
      }
    )
    .pause(0.5)

    .exec(
      group("Dashboard Widgets") {
        exec(
          http("GET /api/dashboard/widgets/users")
            .get("/api/dashboard/widgets/users")
            .header("Authorization", "Bearer ${authToken}")
            .check(status.is(200))
            .check(responseTime.lt(2000))
        )
      }
    )
    .pause(0.5)

    .exec(
      group("Dashboard Widgets") {
        exec(
          http("GET /api/dashboard/widgets/analytics")
            .get("/api/dashboard/widgets/analytics")
            .header("Authorization", "Bearer ${authToken}")
            .check(status.is(200))
            .check(responseTime.lt(2000))
        )
      }
    )
    .pause(2)

    .exec(
      // Group 4: Logout
      group("Logout") {
        exec(
          http("POST /api/auth/logout")
            .post("/api/auth/logout")
            .header("Authorization", "Bearer ${authToken}")
            .check(status.in(200, 204))
            .check(responseTime.lt(500))  // Logout should be fast
        )
      }
    )
    .pause(5)  // Think time between login cycles

  /**
   * Load Scenarios: Define injection profiles
   */

  // Load Scenario: Gradual ramp-up, plateau, ramp-down
  val loadInjection = Seq(
    rampUsers(100).during(2.minutes),    // Ramp up from 0 to 100 VUs over 2 minutes
    constantUsers(100).during(6.minutes), // Hold at 100 VUs for 6 minutes
    rampUsers(100).during(2.minutes)      // Ramp down from 100 to 0 VUs over 2 minutes
  )

  // Stress Scenario: Push to breaking point
  val stressInjection = Seq(
    rampUsers(500).during(3.minutes),     // Ramp up from 0 to 500 VUs over 3 minutes
    constantUsers(500).during(3.minutes), // Hold at 500 VUs for 3 minutes
    rampUsers(500).during(2.minutes)      // Ramp down to 0
  )

  // Spike Scenario: Sudden load increase
  val spikeInjection = Seq(
    constantUsers(100).during(1.minute),   // Start at 100 VUs
    rampUsers(300).during(30.seconds),     // Suddenly spike to 300 VUs (+200%)
    constantUsers(300).during(2.minutes),  // Hold spike for 2 minutes
    rampUsers(300).during(1.minute)        // Ramp down to 0
  )

  // Smoke Scenario: Quick sanity check
  val smokeInjection = Seq(
    rampUsers(5).during(30.seconds),
    constantUsers(5).during(1.minute),
    rampUsers(5).during(30.seconds)
  )

  /**
   * Threshold Assertions: Define pass/fail criteria
   */
  val assertions = Seq(
    global.responseTime.percentile(50).lt(500),      // p50 < 500ms
    global.responseTime.percentile(95).lt(2000),     // p95 < 2s
    global.responseTime.percentile(99).lt(5000),     // p99 < 5s
    global.failedRequests.percent.lt(1),             // Error rate < 1%
    global.successfulRequests.count.gt(100),         // At least 100 successful requests
    global.allRequests.responseTime.mean.lt(1500),   // Average response time < 1.5s
  )

  /**
   * Setup: Select injection profile based on scenario
   */
  val injectionProfile = scenario match {
    case "stress" => stressInjection
    case "spike" => spikeInjection
    case "smoke" => smokeInjection
    case _ => loadInjection  // Default to load
  }

  // Build simulation setup
  setUp(
    loginScenario
      .inject(injectionProfile: _*)  // Apply injection profile
      .protocols(httpProtocol)
  )
  .assertions(assertions: _*)  // Apply threshold assertions
  .maxDuration(15.minutes)  // Safety timeout (kill test after 15 minutes)
  .disableStdOutLogger()  // Suppress verbose logging (can be re-enabled for debugging)

  /**
   * ISTQB Alignment
   * - CTAL-TA: Performance Testing (Load, Stress, Spike patterns)
   * - CTFL §6: Test Types (Performance)
   * - Metrics: Response time percentiles (p50, p95, p99), throughput, error rate, success rate
   * - Thresholds: Defined via assertions
   * - Report: Gatling HTML report + JUnit XML for Allure integration
   */

  /**
   * Translation to Other Frameworks
   *
   * K6 (TypeScript):
   *   export const options = {
   *     stages: [
   *       { duration: '2m', target: 100 },
   *       { duration: '6m', target: 100 },
   *       { duration: '2m', target: 0 },
   *     ],
   *     thresholds: {
   *       'http_req_duration': ['p(95)<2000', 'p(99)<5000'],
   *       'http_req_failed': ['rate<0.01'],
   *     },
   *   };
   *
   * JMETER (XML):
   *   <ThreadGroup>
   *     <stringProp name="ThreadGroup.num_threads">100</stringProp>
   *     <stringProp name="ThreadGroup.ramp_time">120</stringProp>
   *     <elementProp name="ThreadGroup.scheduler_configuration">
   *       <boolProp name="ThreadGroup.scheduler">true</boolProp>
   *       <stringProp name="ThreadGroup.duration">600</stringProp>
   *     </elementProp>
   *   </ThreadGroup>
   */

  /**
   * Running This Test
   *
   * Compile & Run:
   *   cd project-root
   *   mvn clean gatling:test -Dgatling.simulationClass=apiperformance.ApiPerformanceGatling
   *
   * Run with Custom Scenario:
   *   mvn gatling:test -Dgatling.simulationClass=apiperformance.ApiPerformanceGatling -Dscenario=stress
   *
   * Run with Custom Base URL:
   *   mvn gatling:test -Dgatling.simulationClass=apiperformance.ApiPerformanceGatling -DbaseUrl=https://staging-api.example.com
   *
   * Results:
   *   Open: target/gatling/[simulation-timestamp]/index.html
   */
}
