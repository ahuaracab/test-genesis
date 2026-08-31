/**
 * API Security Testing Examples — OWASP API Top 10
 *
 * Framework-agnostic examples using @testCase decorator.
 * Implements API01-API10 vulnerability test patterns.
 *
 * Usage: Copy into tests/security/api/ and adapt to your framework.
 */

import { testCase, expect } from '@framework/test-adapter';
import { ApiClient, HttpResponse } from '@framework/api-client';
import jwt from 'jsonwebtoken';

describe('API Security — OWASP API Top 10', () => {

  // ============================================================================
  // API01: Broken Object Level Authorization (BOLA)
  // ============================================================================

  describe('API01 — Broken Object Level Authorization (BOLA)', () => {

    @testCase('SEC-API01-001', ['api01_bola', 'idor_numeric_id'])
    async testIDORViaNumericalUserID(): Promise<void> {
      const api = new ApiClient('https://api.localhost:3000');

      // Login as user 1
      const user1Auth = await api.post('/auth/login',
        { email: 'user1@example.com', password: 'Pass123!' }
      );
      const user1Token = user1Auth.body.token;

      // Attempt to access user 2's profile
      const user2Response = await api.get('/api/users/2/profile',
        { headers: { Authorization: `Bearer ${user1Token}` }, throwOnError: false }
      );

      expect(user2Response.statusCode).toBe(403, 'BOLA: Should deny access to other user');
    }

    @testCase('SEC-API01-002', ['api01_bola', 'uuid_enumeration'])
    async testUUIDEnumeration(): Promise<void> {
      const api = new ApiClient('https://api.localhost:3000');
      const session = await api.post('/auth/login',
        { email: 'user@example.com', password: 'Pass123!' }
      );

      // Collect valid UUIDs by requesting resources
      const validUUIDs: string[] = [];

      for (let i = 0; i < 100; i++) {
        // Generate sequential UUIDs (weak randomness test)
        const testUUID = `00000000-0000-0000-0000-${String(i).padStart(12, '0')}`;

        const response = await api.get(`/api/orders/${testUUID}`,
          { headers: { Authorization: `Bearer ${session.body.token}` }, throwOnError: false }
        );

        if (response.statusCode === 200) {
          validUUIDs.push(testUUID);
        }
      }

      // Should not find predictable UUIDs
      expect(validUUIDs.length).toBeLessThan(5, 'UUIDs should not be sequential/predictable');
    }
  });

  // ============================================================================
  // API02: Broken Authentication
  // ============================================================================

  describe('API02 — Broken Authentication', () => {

    @testCase('SEC-API02-001', ['api02_broken_auth', 'unauthenticated_access'])
    async testUnprotectedEndpoint(): Promise<void> {
      const api = new ApiClient('https://api.localhost:3000');

      // Access protected endpoint without token
      const response = await api.get('/api/users/me',
        { headers: {}, throwOnError: false }
      );

      expect(response.statusCode).toBe(401, 'Endpoint should require authentication');
      expect(response.body.error).toContain('Unauthorized');
    }

    @testCase('SEC-API02-002', ['api02_broken_auth', 'jwt_signature_bypass'])
    async testJWTSignatureValidation(): Promise<void> {
      const api = new ApiClient('https://api.localhost:3000');

      // Get valid token
      const loginResponse = await api.post('/auth/login',
        { email: 'user@example.com', password: 'Pass123!' }
      );
      const validToken = loginResponse.body.token;

      // Decode and modify payload
      const decoded = jwt.decode(validToken);
      (decoded as any).user_id = 999; // Escalate privileges
      (decoded as any).role = 'admin';

      // Re-encode WITHOUT signing (attack: algorithm: 'none')
      const tamperedToken = jwt.sign(decoded, '', { algorithm: 'none' });

      // Try to use tampered token
      const response = await api.get('/api/admin/users',
        { headers: { Authorization: `Bearer ${tamperedToken}` }, throwOnError: false }
      );

      expect(response.statusCode).toBe(401, 'Should reject unsigned token');
    }

    @testCase('SEC-API02-003', ['api02_broken_auth', 'token_expiry_bypass'])
    async testTokenExpiryEnforcement(): Promise<void> {
      const api = new ApiClient('https://api.localhost:3000');

      // Get token with short expiry (1 second)
      const loginResponse = await api.post('/auth/login',
        { email: 'user@example.com', password: 'Pass123!' },
        { headers: { 'X-Token-Expiry': '1s' } }
      );
      const expiredToken = loginResponse.body.token;

      // Wait for expiry
      await new Promise(r => setTimeout(r, 2000));

      // Try to use expired token
      const response = await api.get('/api/users/me',
        { headers: { Authorization: `Bearer ${expiredToken}` }, throwOnError: false }
      );

      expect(response.statusCode).toBe(401, 'Expired token should be rejected');
    }
  });

  // ============================================================================
  // API03: Broken Object Property Level Authorization (BOPLA)
  // ============================================================================

  describe('API03 — Broken Object Property Level Authorization', () => {

    @testCase('SEC-API03-001', ['api03_bopla', 'property_level_read'])
    async testUnauthorizedPropertyExposure(): Promise<void> {
      const api = new ApiClient('https://api.localhost:3000');
      const session = await api.post('/auth/login',
        { email: 'user@example.com', password: 'Pass123!' }
      );

      // Fetch own profile
      const response = await api.get('/api/users/me',
        { headers: { Authorization: `Bearer ${session.body.token}` } }
      );

      // Verify sensitive properties not exposed
      expect(response.body).not.toHaveProperty('password_hash');
      expect(response.body).not.toHaveProperty('api_key');
      expect(response.body).not.toHaveProperty('salary');
      expect(response.body).not.toHaveProperty('ssn');
    }

    @testCase('SEC-API03-002', ['api03_bopla', 'property_level_write'])
    async testUnauthorizedPropertyModification(): Promise<void> {
      const api = new ApiClient('https://api.localhost:3000');
      const session = await api.post('/auth/login',
        { email: 'user@example.com', password: 'Pass123!' }
      );

      // Try to modify read-only and privileged properties
      const response = await api.patch('/api/users/me',
        {
          name: 'Alice',
          admin: true, // Try to escalate
          role: 'admin',
          created_at: '2020-01-01T00:00:00Z' // Try to modify read-only
        },
        { headers: { Authorization: `Bearer ${session.body.token}` } }
      );

      // Verify properties were not modified
      const updated = await api.get('/api/users/me',
        { headers: { Authorization: `Bearer ${session.body.token}` } }
      );

      expect(updated.body.admin).toBeFalsy('admin property should not be writable');
      expect(updated.body.role).not.toBe('admin', 'role should not be escalated');
    }
  });

  // ============================================================================
  // API04: Unrestricted Resource Consumption
  // ============================================================================

  describe('API04 — Unrestricted Resource Consumption', () => {

    @testCase('SEC-API04-001', ['api04_consumption', 'rate_limiting'])
    async testRateLimitingEnforcement(): Promise<void> {
      const api = new ApiClient('https://api.localhost:3000');
      const session = await api.post('/auth/login',
        { email: 'user@example.com', password: 'Pass123!' }
      );

      let rateLimited = false;

      // Send 100 rapid requests
      for (let i = 0; i < 100; i++) {
        const response = await api.get('/api/data',
          { headers: { Authorization: `Bearer ${session.body.token}` }, throwOnError: false }
        );

        if (response.statusCode === 429) {
          rateLimited = true;
          expect(response.headers['retry-after']).toBeDefined();
          break;
        }
      }

      expect(rateLimited).toBeTruthy('Should rate limit after threshold');
    }

    @testCase('SEC-API04-002', ['api04_consumption', 'pagination_abuse'])
    async testPaginationLimitEnforcement(): Promise<void> {
      const api = new ApiClient('https://api.localhost:3000');
      const session = await api.post('/auth/login',
        { email: 'user@example.com', password: 'Pass123!' }
      );

      // Try to fetch excessive records in one request
      const response = await api.get('/api/users?limit=1000000',
        { headers: { Authorization: `Bearer ${session.body.token}` } }
      );

      // Should cap at reasonable limit (e.g., 1000)
      expect(response.body.length).toBeLessThanOrEqual(1000, 'Limit should be capped');

      // Verify limit header present
      expect(response.headers['x-ratelimit-remaining']).toBeDefined();
    }

    @testCase('SEC-API04-003', ['api04_consumption', 'file_upload_bomb'])
    async testFileUploadSizeLimit(): Promise<void> {
      const api = new ApiClient('https://api.localhost:3000');
      const session = await api.post('/auth/login',
        { email: 'user@example.com', password: 'Pass123!' }
      );

      // Try to upload 1GB file
      const largeBuffer = Buffer.alloc(1024 * 1024 * 1024, 'a');

      const response = await api.post('/api/files/upload',
        { file: largeBuffer },
        {
          headers: { Authorization: `Bearer ${session.body.token}` },
          throwOnError: false
        }
      );

      expect(response.statusCode).toBe(413, 'Should reject oversized file');
    }

    @testCase('SEC-API04-004', ['api04_consumption', 'batch_operation_limit'])
    async testBatchOperationSizeLimit(): Promise<void> {
      const api = new ApiClient('https://api.localhost:3000');
      const session = await api.post('/auth/login',
        { email: 'user@example.com', password: 'Pass123!' }
      );

      // Try to batch delete 1M records
      const largeIDs = Array.from({ length: 1000000 }, (_, i) => i + 1);

      const response = await api.post('/api/bulk/delete',
        { ids: largeIDs },
        {
          headers: { Authorization: `Bearer ${session.body.token}` },
          throwOnError: false
        }
      );

      // Should either reject or cap batch size
      if (response.statusCode === 200) {
        expect(response.body.deleted).toBeLessThanOrEqual(10000, 'Batch should be limited');
      } else {
        expect(response.statusCode).toBe(413, 'Should reject oversized batch');
      }
    }
  });

  // ============================================================================
  // API05: Broken Function Level Authorization (BFLA)
  // ============================================================================

  describe('API05 — Broken Function Level Authorization', () => {

    @testCase('SEC-API05-001', ['api05_bfla', 'admin_endpoint_access'])
    async testAdminEndpointAccess(): Promise<void> {
      const api = new ApiClient('https://api.localhost:3000');

      // Login as regular user
      const userSession = await api.post('/auth/login',
        { email: 'user@example.com', password: 'Pass123!' }
      );

      // Try to access admin-only endpoint
      const response = await api.get('/api/admin/users',
        { headers: { Authorization: `Bearer ${userSession.body.token}` }, throwOnError: false }
      );

      expect(response.statusCode).toBe(403, 'Regular user should not access admin endpoints');
    }

    @testCase('SEC-API05-002', ['api05_bfla', 'http_method_override'])
    async testHTTPMethodOverrideBypass(): Promise<void> {
      const api = new ApiClient('https://api.localhost:3000');
      const session = await api.post('/auth/login',
        { email: 'user@example.com', password: 'Pass123!' }
      );

      // Try to bypass method restrictions
      const response = await api.post('/api/data/1',
        {},
        {
          headers: {
            Authorization: `Bearer ${session.body.token}`,
            'X-HTTP-Method-Override': 'DELETE' // Try to DELETE via POST
          },
          throwOnError: false
        }
      );

      // Should reject method override
      expect([405, 403]).toContain(response.statusCode, 'Should reject method override');
    }

    @testCase('SEC-API05-003', ['api05_bfla', 'undocumented_endpoints'])
    async testNoShadowAPIs(): Promise<void> {
      const api = new ApiClient('https://api.localhost:3000');
      const session = await api.post('/auth/login',
        { email: 'user@example.com', password: 'Pass123!' }
      );

      // Try common hidden endpoints
      const shadowEndpoints = [
        '/api/v0/admin', // Old version
        '/api/debug/status',
        '/api/_internal/health',
        '/api/admin_bypass',
        '/api/test/reset',
      ];

      for (const endpoint of shadowEndpoints) {
        const response = await api.get(endpoint,
          { headers: { Authorization: `Bearer ${session.body.token}` }, throwOnError: false }
        );

        expect(response.statusCode).toBeOneOf([403, 404], `Shadow API should not exist: ${endpoint}`);
      }
    }
  });

  // ============================================================================
  // API06: Unrestricted Access to Sensitive Business Logic
  // ============================================================================

  describe('API06 — Unrestricted Access to Sensitive Business Logic', () => {

    @testCase('SEC-API06-001', ['api06_business_logic', 'workflow_bypass'])
    async testOrderApprovalWorkflow(): Promise<void> {
      const api = new ApiClient('https://api.localhost:3000');
      const session = await api.post('/auth/login',
        { email: 'user@example.com', password: 'Pass123!' }
      );

      // Proper workflow: status progression Order → Approved → Shipped
      // Try to skip Approved step
      const response = await api.post('/api/orders',
        {
          items: [{ id: 1, qty: 1 }],
          status: 'shipped' // Skip approval
        },
        { headers: { Authorization: `Bearer ${session.body.token}` }, throwOnError: false }
      );

      // Should reject invalid status transition
      expect([400, 403]).toContain(response.statusCode, 'Should enforce workflow');
    }

    @testCase('SEC-API06-002', ['api06_business_logic', 'race_condition'])
    async testConcurrentBookingRaceCondition(): Promise<void> {
      const api = new ApiClient('https://api.localhost:3000');
      const session = await api.post('/auth/login',
        { email: 'user@example.com', password: 'Pass123!' }
      );

      // Only 1 seat available
      const bookRequests = Array.from({ length: 5 }, () =>
        api.post('/api/events/1/book',
          { quantity: 1 },
          { headers: { Authorization: `Bearer ${session.body.token}` }, throwOnError: false }
        )
      );

      const results = await Promise.all(bookRequests);
      const successCount = results.filter(r => r.statusCode === 200).length;

      // Only 1 should succeed
      expect(successCount).toBeLessThanOrEqual(1, 'Should not allow overbooking');
    }

    @testCase('SEC-API06-003', ['api06_business_logic', 'coupon_stacking'])
    async testCouponStackingPrevention(): Promise<void> {
      const api = new ApiClient('https://api.localhost:3000');
      const session = await api.post('/auth/login',
        { email: 'user@example.com', password: 'Pass123!' }
      );

      // Create order and apply coupon
      const order = await api.post('/api/orders',
        { items: [{ id: 1, qty: 1 }] },
        { headers: { Authorization: `Bearer ${session.body.token}` } }
      );

      // Apply coupon once
      await api.post(`/api/orders/${order.body.id}/apply-coupon`,
        { code: 'SAVE10' },
        { headers: { Authorization: `Bearer ${session.body.token}` } }
      );

      // Try to apply same coupon again
      const response = await api.post(`/api/orders/${order.body.id}/apply-coupon`,
        { code: 'SAVE10' },
        { headers: { Authorization: `Bearer ${session.body.token}` }, throwOnError: false }
      );

      expect(response.statusCode).toBe(400, 'Should prevent coupon stacking');
    }
  });

  // ============================================================================
  // API07: Server-Side Request Forgery (SSRF)
  // ============================================================================

  describe('API07 — Server-Side Request Forgery', () => {

    @testCase('SEC-API07-001', ['api07_ssrf', 'webhook_ssrf'])
    async testWebhookSSRFProtection(): Promise<void> {
      const api = new ApiClient('https://api.localhost:3000');
      const session = await api.post('/auth/login',
        { email: 'user@example.com', password: 'Pass123!' }
      );

      // Try to register webhook to internal service
      const response = await api.post('/api/webhooks',
        { url: 'http://localhost:8080/internal/admin' },
        {
          headers: { Authorization: `Bearer ${session.body.token}` },
          throwOnError: false
        }
      );

      expect([400, 403]).toContain(response.statusCode, 'Should block internal webhook URLs');
    }

    @testCase('SEC-API07-002', ['api07_ssrf', 'cloud_metadata_access'])
    async testCloudMetadataSSRFProtection(): Promise<void> {
      const api = new ApiClient('https://api.localhost:3000');
      const session = await api.post('/auth/login',
        { email: 'user@example.com', password: 'Pass123!' }
      );

      // Try to access AWS metadata
      const response = await api.post('/api/fetch-url',
        { url: 'http://169.254.169.254/latest/meta-data/iam/security-credentials/' },
        {
          headers: { Authorization: `Bearer ${session.body.token}` },
          throwOnError: false
        }
      );

      expect([400, 403]).toContain(response.statusCode);
      expect(response.body).not.toContain('credentials');
    }
  });

  // ============================================================================
  // API08: Lack of Protection from Automated Attacks
  // ============================================================================

  describe('API08 — Lack of Protection from Automated Attacks', () => {

    @testCase('SEC-API08-001', ['api08_automated_attacks', 'credential_stuffing'])
    async testCredentialStuffingProtection(): Promise<void> {
      const api = new ApiClient('https://api.localhost:3000');

      // Simulate credential stuffing attack
      const passwords = ['pass1', 'pass2', 'pass3', 'password', '123456'];

      for (const password of passwords) {
        const response = await api.post('/auth/login',
          { email: 'victim@example.com', password },
          { throwOnError: false }
        );

        if (response.statusCode === 429) {
          // Rate limited, which is good
          return;
        }
      }

      throw new Error('Should rate limit credential stuffing');
    }

    @testCase('SEC-API08-002', ['api08_automated_attacks', 'account_enumeration'])
    async testAccountEnumerationPrevention(): Promise<void> {
      const api = new ApiClient('https://api.localhost:3000');

      // Test for timing differences between valid/invalid users
      const validUserStart = Date.now();
      const validUserResponse = await api.post('/auth/login',
        { email: 'existing@example.com', password: 'wrongpass' },
        { throwOnError: false }
      );
      const validUserTime = Date.now() - validUserStart;

      const invalidUserStart = Date.now();
      const invalidUserResponse = await api.post('/auth/login',
        { email: 'nonexistent@example.com', password: 'wrongpass' },
        { throwOnError: false }
      );
      const invalidUserTime = Date.now() - invalidUserStart;

      // Should have similar response times (no enumeration)
      const timeDiff = Math.abs(validUserTime - invalidUserTime);
      expect(timeDiff).toBeLessThan(100, 'Should not enumerate users via timing');

      // Error messages should be identical
      expect(validUserResponse.body.error).toBe(invalidUserResponse.body.error);
    }
  });

  // ============================================================================
  // API09: Improper Inventory Management
  // ============================================================================

  describe('API09 — Improper Inventory Management', () => {

    @testCase('SEC-API09-001', ['api09_inventory', 'versioning_bypass'])
    async testAPIVersioningBypass(): Promise<void> {
      const api = new ApiClient('https://api.localhost:3000');
      const session = await api.post('/auth/login',
        { email: 'user@example.com', password: 'Pass123!' }
      );

      // Try to access old unpatched versions
      const versions = ['v0', 'v1', 'v2'];

      for (const version of versions) {
        const response = await api.get(`/api/${version}/admin/users`,
          { headers: { Authorization: `Bearer ${session.body.token}` }, throwOnError: false }
        );

        expect(response.statusCode).toBe(403, `Old API version should also enforce auth: ${version}`);
      }
    }

    @testCase('SEC-API09-002', ['api09_inventory', 'openapi_exposure'])
    async testOpenAPIDocumentationExposure(): Promise<void> {
      const api = new ApiClient('https://api.localhost:3000');

      // Check for exposed OpenAPI/Swagger docs
      const endpoints = [
        '/openapi.json',
        '/api/openapi.json',
        '/swagger.json',
        '/api/docs',
        '/.well-known/openapi.json',
      ];

      for (const endpoint of endpoints) {
        const response = await api.get(endpoint, { throwOnError: false });

        if (response.statusCode === 200) {
          // Should require authentication or not expose admin endpoints
          expect(response.body).not.toContain('/admin');
        }
      }
    }
  });

  // ============================================================================
  // API10: Unsafe Consumption of APIs
  // ============================================================================

  describe('API10 — Unsafe Consumption of APIs', () => {

    @testCase('SEC-API10-001', ['api10_unsafe_consumption', 'xxe_via_external_api'])
    async testXXEViaExternalAPI(): Promise<void> {
      // This test would require a controlled external API endpoint
      // demonstrating XXE injection via response parsing
      const api = new ApiClient('https://api.localhost:3000');

      const response = await api.post('/api/feed/import',
        { feed_url: 'https://attacker.com/malicious.xml' },
        { throwOnError: false }
      );

      // Should safely parse XML (XXE disabled)
      expect(response.statusCode).not.toBe(500, 'Should not crash on XXE');
    }
  });

});
