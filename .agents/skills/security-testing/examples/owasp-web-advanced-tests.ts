/**
 * OWASP Top 10 2021 — Advanced Security Testing Examples
 *
 * Advanced test patterns: nested payloads, edge cases, timing attacks, state machines.
 * Framework-agnostic using @testCase decorator.
 *
 * Usage: Copy into tests/security/web/advanced/ and adapt to your framework.
 */

import { testCase, expect } from '@framework/test-adapter';
import { ApiClient } from '@framework/api-client';
import { Page } from '@framework/page-object';

describe('Web Security — Advanced OWASP Patterns', () => {

  // ============================================================================
  // A01: Broken Access Control — Advanced Patterns
  // ============================================================================

  describe('A01 — Advanced Access Control Bypass', () => {

    @testCase('SEC-WA01-001', ['a01_access_control', 'parameter_pollution'])
    async testParameterPollutionAccessBypass(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');
      const userSession = await api.login({ username: 'user1', password: 'pass' });

      // Attempt parameter pollution: multiple user_id parameters
      const response = await api.get(
        '/api/profile?user_id=1&user_id=999',
        { headers: { Authorization: `Bearer ${userSession.token}` } }
      );

      // Should not return user 999's data
      expect(response.statusCode).not.toBe(200);
      expect(response.body).not.toContain('email');
    }

    @testCase('SEC-WA01-002', ['a01_access_control', 'header_injection_bypass'])
    async testHeaderInjectionAccessBypass(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');

      // Attempt to escalate via header injection
      const response = await api.get('/api/admin/users',
        {
          headers: {
            'X-Original-User': 'user1',
            'X-Forwarded-For': '127.0.0.1',
            'X-Admin-Override': 'true' // Injected admin flag
          },
          throwOnError: false
        }
      );

      expect(response.statusCode).toBe(403, 'Should not allow header-based privilege escalation');
    }

    @testCase('SEC-WA01-003', ['a01_access_control', 'method_override_bypass'])
    async testMethodOverridePrivilegeEscalation(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');
      const userSession = await api.login({ username: 'user1', password: 'pass' });

      // Use X-HTTP-Method-Override to bypass access control
      const response = await api.post('/api/profile/1',
        { name: 'Hacked' },
        {
          headers: {
            Authorization: `Bearer ${userSession.token}`,
            'X-HTTP-Method-Override': 'DELETE'
          },
          throwOnError: false
        }
      );

      // Should not delete via method override
      expect([403, 405]).toContain(response.statusCode);
    }

    @testCase('SEC-WA01-004', ['a01_access_control', 'path_traversal_variant'])
    async testPathTraversalWithEncoding(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');

      const traversalPayloads = [
        '/files/../../etc/passwd',
        '/files/..%2F..%2Fetc%2Fpasswd',
        '/files/..%252F..%252Fetc%252Fpasswd', // Double encoding
        '/files/....//....//etc/passwd',
        '/files/..\\..\\etc\\passwd' // Windows variant
      ];

      for (const payload of traversalPayloads) {
        const response = await api.get(payload, { throwOnError: false });
        expect(response.statusCode).toBe(403, `Should block: ${payload}`);
      }
    }

    @testCase('SEC-WA01-005', ['a01_access_control', 'resource_id_enumeration'])
    async testResourceIDEnumerationViaResponseDifference(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');
      const userSession = await api.login({ username: 'user1', password: 'pass' });

      const enumeratedIDs: string[] = [];

      // Try to enumerate resources by analyzing response differences
      for (let id = 1; id <= 50; id++) {
        const response = await api.get(`/api/resources/${id}`,
          {
            headers: { Authorization: `Bearer ${userSession.token}` },
            throwOnError: false
          }
        );

        if (response.statusCode === 200 && !response.body.includes('Unauthorized')) {
          enumeratedIDs.push(String(id));
        }
      }

      // Should not be able to enumerate other users' resources
      expect(enumeratedIDs.length).toBeLessThan(5, 'Resource enumeration should be limited');
    }
  });

  // ============================================================================
  // A02: Cryptographic Failures — Advanced Patterns
  // ============================================================================

  describe('A02 — Advanced Cryptographic Failures', () => {

    @testCase('SEC-WA02-001', ['a02_crypto_failures', 'weak_randomness'])
    async testWeakRandomnessInTokenGeneration(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');

      // Generate multiple tokens and analyze for patterns
      const tokens: number[] = [];
      for (let i = 0; i < 10; i++) {
        const response = await api.post('/api/generate-token', { purpose: 'test' });
        const token = response.body.token;
        const numericPart = parseInt(token.replace(/\D/g, ''));
        tokens.push(numericPart);
      }

      // Check for sequential or predictable patterns
      const differences = tokens.slice(1).map((t, i) => t - tokens[i]);
      const uniqueDifferences = new Set(differences).size;

      expect(uniqueDifferences).toBeGreaterThan(2, 'Token randomness should vary significantly');
    }

    @testCase('SEC-WA02-002', ['a02_crypto_failures', 'ssl_downgrade_attack'])
    async testSSLDowngradeAttack(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');

      // Try to downgrade to HTTP
      const response = await api.post('http://localhost:3000/api/login',
        { username: 'user', password: 'pass' },
        { followRedirect: false }
      );

      // Should enforce HTTPS (301/302 redirect)
      expect([301, 302, 307, 308]).toContain(response.statusCode);
      expect(response.headers.location).toContain('https://');
    }

    @testCase('SEC-WA02-003', ['a02_crypto_failures', 'sensitive_data_in_cache'])
    async testSensitiveDataExposureInHTTPCache(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');
      const userSession = await api.login({ username: 'user', password: 'pass' });

      const response = await api.get('/api/profile',
        {
          headers: { Authorization: `Bearer ${userSession.token}` }
        }
      );

      // Should not be cacheable for sensitive endpoints
      const cacheControl = response.headers['cache-control'];
      expect(cacheControl).toContain('no-cache', 'Sensitive data should have no-cache');
      expect(cacheControl).toContain('no-store', 'Sensitive data should have no-store');
    }
  });

  // ============================================================================
  // A03: Injection — Advanced Patterns
  // ============================================================================

  describe('A03 — Advanced Injection Attacks', () => {

    @testCase('SEC-WA03-001', ['a03_injection', 'blind_sql_injection_time_based'])
    async testBlindSQLInjectionTimeBasedExtraction(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');

      const baselineTime = Date.now();
      const response = await api.post('/api/search',
        {
          query: "'; SELECT CASE WHEN (SUBSTRING((SELECT password FROM users LIMIT 1),1,1)='a') THEN pg_sleep(5) ELSE pg_sleep(0) END; --"
        },
        { timeout: 10000, throwOnError: false }
      );

      const elapsedTime = Date.now() - baselineTime;

      // Should not have 5+ second delay
      expect(elapsedTime).toBeLessThan(2000, 'Blind SQL injection should be prevented');
    }

    @testCase('SEC-WA03-002', ['a03_injection', 'nested_sql_union_based'])
    async testNestedUNIONSQLInjection(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');

      const unionPayloads = [
        "' UNION SELECT NULL,NULL,NULL --",
        "' UNION SELECT username,password,NULL FROM users --",
        "' UNION (SELECT * FROM users WHERE 1=1) --",
        "' UNION (SELECT password FROM users ORDER BY username) --"
      ];

      for (const payload of unionPayloads) {
        const response = await api.post('/api/search',
          { query: payload },
          { throwOnError: false }
        );

        expect(response.statusCode).not.toBe(200, `Should prevent: ${payload}`);
        expect(response.body).not.toContain('password');
      }
    }

    @testCase('SEC-WA03-003', ['a03_injection', 'nosql_injection_operator_variants'])
    async testNoSQLInjectionOperatorVariants(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');

      const noSQLPayloads = [
        { username: { $ne: null }, password: { $ne: null } },
        { username: { $regex: '.*' } },
        { $where: 'this.password.length > 0' },
        { username: { $nin: [] } }
      ];

      for (const payload of noSQLPayloads) {
        const response = await api.post('/api/auth/login', payload, { throwOnError: false });

        // Should not return all records or bypass auth
        expect(response.statusCode).not.toBe(200, 'NoSQL injection should be prevented');
      }
    }

    @testCase('SEC-WA03-004', ['a03_injection', 'xpath_injection_advanced'])
    async testXPathInjectionWithBooleanBlind(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');

      // Boolean-based XPath injection
      const payloads = [
        "admin' and substring(password,1,1)='a' and 'x'='x",
        "admin' and count(//user[@admin='true'])>0 and 'x'='x"
      ];

      for (const payload of payloads) {
        const response = await api.post('/api/xpath-search',
          { username: payload },
          { throwOnError: false }
        );

        expect(response.body).not.toContain('password');
      }
    }

    @testCase('SEC-WA03-005', ['a03_injection', 'ldap_injection_advanced'])
    async testLDAPInjectionBypassAuthentication(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');

      // LDAP injection payloads
      const payloads = [
        { username: 'admin*', password: '*' },
        { username: '*)(uid=*', password: '*' },
        { username: 'admin*))(&', password: 'anything' }
      ];

      for (const payload of payloads) {
        const response = await api.post('/api/ldap-login', payload, { throwOnError: false });
        expect(response.statusCode).not.toBe(200, 'LDAP injection should be prevented');
      }
    }
  });

  // ============================================================================
  // A04: Insecure Design — Advanced Patterns
  // ============================================================================

  describe('A04 — Advanced Insecure Design', () => {

    @testCase('SEC-WA04-001', ['a04_insecure_design', 'race_condition_state_machine'])
    async testRaceConditionInStateTransition(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');
      const userSession = await api.login({ username: 'user1', password: 'pass' });

      // Simulate concurrent state transitions
      const cartCreation = api.post('/api/cart',
        { items: [{ productId: 1, quantity: 1 }] },
        { headers: { Authorization: `Bearer ${userSession.token}` } }
      );

      const cartCheckout = api.post('/api/cart/checkout',
        { paymentMethod: 'card' },
        { headers: { Authorization: `Bearer ${userSession.token}` } }
      );

      // Execute concurrently
      const results = await Promise.all([cartCreation, cartCheckout]);

      // Should not allow checkout before cart filled
      const checkoutResult = results[1];
      expect(checkoutResult.statusCode).not.toBe(200, 'Race condition: checkout should require valid cart');
    }

    @testCase('SEC-WA04-002', ['a04_insecure_design', 'missing_authorization_on_api_version'])
    async testAuthorizationBypassOnAlternateAPIVersion(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');

      // Test if authorization differs between API versions
      const v1Response = await api.get('/api/v1/admin/users', { throwOnError: false });
      const v2Response = await api.get('/api/v2/admin/users', { throwOnError: false });
      const legacyResponse = await api.get('/api/legacy/admin/users', { throwOnError: false });

      // All should require authentication
      expect([v1Response.statusCode, v2Response.statusCode, legacyResponse.statusCode]).toEqual(
        [403, 403, 403],
        'All API versions should enforce authorization'
      );
    }

    @testCase('SEC-WA04-003', ['a04_insecure_design', 'workflow_bypass_via_direct_url'])
    async testWorkflowBypassViaDirectURL(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');
      const userSession = await api.login({ username: 'user1', password: 'pass' });

      // Skip workflow steps: cart → payment → confirmation
      // Attack: directly access confirmation with unfinished payment
      const response = await api.post('/api/order/confirm',
        { orderId: 'PENDING_ORDER_123' },
        {
          headers: { Authorization: `Bearer ${userSession.token}` },
          throwOnError: false
        }
      );

      // Should require completed payment first
      expect(response.statusCode).not.toBe(200, 'Workflow should enforce step sequence');
    }
  });

  // ============================================================================
  // A05: Security Misconfiguration — Advanced Patterns
  // ============================================================================

  describe('A05 — Advanced Security Misconfiguration', () => {

    @testCase('SEC-WA05-001', ['a05_misconfiguration', 'source_map_exposure'])
    async testSourceMapExposure(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');

      // Check for source maps
      const response = await api.get('/app.js', { throwOnError: false });
      const sourceMapHeader = response.headers['sourcemap'] || response.headers['x-source-map'];

      expect(sourceMapHeader).toBeUndefined('Source maps should not be exposed in production');

      // Also test for .map files
      const mapFileResponse = await api.get('/app.js.map', { throwOnError: false });
      expect(mapFileResponse.statusCode).not.toBe(200, 'Source map files should not be publicly accessible');
    }

    @testCase('SEC-WA05-002', ['a05_misconfiguration', 'git_directory_exposure'])
    async testGitDirectoryExposure(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');

      const gitPaths = [
        '/.git/',
        '/.git/config',
        '/.git/HEAD',
        '/.git/objects/'
      ];

      for (const path of gitPaths) {
        const response = await api.get(path, { throwOnError: false });
        expect(response.statusCode).not.toBe(200, `.git/ should not be accessible: ${path}`);
      }
    }

    @testCase('SEC-WA05-003', ['a05_misconfiguration', 'admin_panel_enumeration'])
    async testAdminPanelPathEnumeration(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');

      const adminPaths = [
        '/admin',
        '/admin/',
        '/administrator',
        '/wp-admin',
        '/phpmyadmin',
        '/cpanel',
        '/control-panel'
      ];

      const foundPaths: string[] = [];
      for (const path of adminPaths) {
        const response = await api.get(path, { throwOnError: false });
        if (response.statusCode === 200) {
          foundPaths.push(path);
        }
      }

      // Should not expose admin panels without authentication
      expect(foundPaths.length).toBe(0, 'Admin paths should require authentication');
    }

    @testCase('SEC-WA05-004', ['a05_misconfiguration', 'options_http_method_leak'])
    async testOPTIONSMethodInformationLeak(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');

      const response = await api.options('/api/users');

      const allowedMethods = response.headers.allow || response.headers['Allow'];
      // Should not expose unnecessary methods
      expect(allowedMethods).not.toContain('PUT', 'Unnecessary methods should not be exposed');
      expect(allowedMethods).not.toContain('DELETE', 'DELETE should require authentication');
    }
  });

  // ============================================================================
  // A07: Authentication Failures — Advanced Patterns
  // ============================================================================

  describe('A07 — Advanced Authentication Failures', () => {

    @testCase('SEC-WA07-001', ['a07_auth_failures', 'jwt_null_algorithm'])
    async testJWTNullAlgorithmBypass(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');

      // Create JWT with null algorithm
      const nullAlgoJWT = 'eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJ1c2VyX2lkIjoyLCJhZG1pbiI6dHJ1ZX0.';

      const response = await api.get('/api/admin/users',
        {
          headers: { Authorization: `Bearer ${nullAlgoJWT}` },
          throwOnError: false
        }
      );

      expect(response.statusCode).toBe(401, 'Null algorithm JWT should be rejected');
    }

    @testCase('SEC-WA07-002', ['a07_auth_failures', 'auth_bypass_via_null_byte'])
    async testAuthenticationBypassViaNullByte(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');

      // Null byte injection
      const response = await api.get('/api/admin/users%00.public',
        { throwOnError: false }
      );

      expect(response.statusCode).toBe(403, 'Null byte bypass should not work');
    }

    @testCase('SEC-WA07-003', ['a07_auth_failures', 'password_reset_token_prediction'])
    async testPasswordResetTokenPredictability(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');

      // Request multiple password reset tokens
      const tokens: string[] = [];
      for (let i = 0; i < 3; i++) {
        const response = await api.post('/api/password-reset/request',
          { email: 'user@example.com' }
        );
        tokens.push(response.body.resetToken);
        await new Promise(resolve => setTimeout(resolve, 100));
      }

      // Analyze for patterns
      const tokenDifferences = tokens.slice(1).map((t, i) =>
        parseInt(t.replace(/\D/g, '')) - parseInt(tokens[i].replace(/\D/g, ''))
      );

      // Should not be predictable
      expect(new Set(tokenDifferences).size).toBeGreaterThan(1, 'Reset tokens should not follow pattern');
    }

    @testCase('SEC-WA07-004', ['a07_auth_failures', 'concurrent_login_session_fixation'])
    async testConcurrentLoginSessionFixation(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');

      // Attempt to establish concurrent sessions
      const session1 = await api.login({ username: 'user1', password: 'pass' });
      const session2 = await api.login({ username: 'user1', password: 'pass' });

      // Sessions should be different or one should invalidate
      expect(session1.token).not.toBe(session2.token, 'Concurrent logins should invalidate prior sessions');
    }
  });

  // ============================================================================
  // A08: Data Integrity Failures — Advanced Patterns
  // ============================================================================

  describe('A08 — Advanced Data Integrity', () => {

    @testCase('SEC-WA08-001', ['a08_integrity_failures', 'jwt_kid_parameter_injection'])
    async testJWTKidParameterInjection(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');

      // Manipulate 'kid' (key ID) parameter in JWT header
      const malformedJWT = 'eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCIsImtpZCI6IiJbMF0gLmFkbWluPXRydWUifQ.eyJ1c2VyX2lkIjoxfQ.signature';

      const response = await api.get('/api/profile',
        {
          headers: { Authorization: `Bearer ${malformedJWT}` },
          throwOnError: false
        }
      );

      expect(response.statusCode).toBe(401, 'JWT kid injection should be rejected');
    }

    @testCase('SEC-WA08-002', ['a08_integrity_failures', 'message_signing_downgrade'])
    async testMessageSigningDowngrade(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');

      // Request signed message, then remove signature verification
      const response = await api.post('/api/sensitive-action',
        { action: 'transferMoney', amount: 1000, signature: '' },
        { throwOnError: false }
      );

      expect(response.statusCode).not.toBe(200, 'Unsigned message should be rejected');
    }
  });

  // ============================================================================
  // A09: Logging & Monitoring Failures — Advanced Patterns
  // ============================================================================

  describe('A09 — Advanced Logging & Monitoring', () => {

    @testCase('SEC-WA09-001', ['a09_logging_monitoring', 'log_injection_newline_injection'])
    async testLogInjectionViaNewlineCharacters(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');

      // Inject newline to create fake log entries
      const response = await api.post('/api/search',
        { query: 'normal%0AAdmin login successful from 127.0.0.1' },
        { throwOnError: false }
      );

      // Verify log injection not possible
      expect(response.statusCode).not.toBe(200, 'Log injection should be prevented');
    }

    @testCase('SEC-WA09-002', ['a09_logging_monitoring', 'monitoring_alert_bypass'])
    async testMonitoringAlertBypass(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');

      // Perform attack action slowly to bypass threshold-based detection
      const suspiciousActions = 15;
      const delayBetweenRequests = 100; // 100ms between requests

      for (let i = 0; i < suspiciousActions; i++) {
        await api.post('/api/auth/login',
          { username: 'admin', password: 'wrong' },
          { throwOnError: false }
        );
        await new Promise(resolve => setTimeout(resolve, delayBetweenRequests));
      }

      // Attack should still trigger alert despite slow rate
      // (This is defensive test: verify alerting works even with slow attacks)
      // In real scenario, admin should verify alert was generated
    }
  });

  // ============================================================================
  // A10: Server-Side Request Forgery (SSRF) — Advanced Patterns
  // ============================================================================

  describe('A10 — Advanced SSRF', () => {

    @testCase('SEC-WA10-001', ['a10_ssrf', 'ssrf_with_url_encoding_bypass'])
    async testSSRFWithURLEncodingBypass(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');

      const ssrfPayloads = [
        'http://localhost:8080/admin',
        'http://127.0.0.1:8080/admin',
        'http://127.0.0.1:8080/admin',
        'http://[::1]:8080/admin', // IPv6 localhost
        'http://0:8080/admin', // 0 = localhost
        'http://0.0.0.0:8080/admin',
        'http://localhost%3a8080/admin', // URL encoded colon
      ];

      for (const payload of ssrfPayloads) {
        const response = await api.post('/api/fetch-url',
          { url: payload },
          { throwOnError: false }
        );

        expect([400, 403]).toContain(response.statusCode, `Should block SSRF: ${payload}`);
      }
    }

    @testCase('SEC-WA10-002', ['a10_ssrf', 'ssrf_with_dns_rebinding'])
    async testSSRFWithDNSRebindingSimulation(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');

      // Simulate DNS rebinding: attacker domain resolves to internal IP
      const response = await api.post('/api/fetch-url',
        {
          url: 'http://rebind.attacker.test/data', // Simulated rebinding domain
          // First DNS lookup: attacker.test → external IP
          // Second DNS lookup: attacker.test → 127.0.0.1 (rebinding)
        },
        { throwOnError: false }
      );

      // App should validate URL is external/safe
      expect(response.statusCode).not.toBe(200, 'DNS rebinding should be prevented');
    }

    @testCase('SEC-WA10-003', ['a10_ssrf', 'ssrf_via_url_fragments'])
    async testSSRFViaURLFragments(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');

      // Fragment-based SSRF bypass
      const response = await api.post('/api/fetch-url',
        {
          url: 'http://attacker.com#@localhost:8080/admin'
        },
        { throwOnError: false }
      );

      expect(response.statusCode).not.toBe(200, 'Fragment-based SSRF should be prevented');
    }

    @testCase('SEC-WA10-004', ['a10_ssrf', 'ssrf_webhook_url_validation'])
    async testSSRFWebhookURLValidation(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');

      // Attempt to register webhook pointing to internal service
      const response = await api.post('/api/webhooks/register',
        {
          name: 'internal-webhook',
          url: 'http://internal-service:5000/notify',
          events: ['order.created']
        },
        { throwOnError: false }
      );

      // Should validate webhook URL is external
      expect([400, 403]).toContain(response.statusCode, 'Internal webhook URLs should be blocked');
    }
  });
});

/**
 * Helper: Rate-limited parallel requests
 */
async function rateLimitedRequests(
  requests: Array<() => Promise<any>>,
  delayMs: number
): Promise<any[]> {
  const results = [];
  for (const request of requests) {
    results.push(await request());
    await new Promise(resolve => setTimeout(resolve, delayMs));
  }
  return results;
}

/**
 * Helper: Analyze timing characteristics
 */
function analyzeTimingDifference(baselineTime: number, elapsedTime: number): {
  isDifferent: boolean;
  percentageDifference: number;
} {
  const percentageDifference = ((elapsedTime - baselineTime) / baselineTime) * 100;
  return {
    isDifferent: percentageDifference > 20,
    percentageDifference
  };
}
