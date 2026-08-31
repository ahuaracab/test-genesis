/**
 * Web Security Testing Examples — OWASP Top 10 2021
 *
 * Framework-agnostic examples using @testCase decorator.
 * Implements A01-A10 vulnerability test patterns.
 *
 * Usage: Copy into tests/security/web/ and adapt to your framework.
 */

import { testCase, expect } from '@framework/test-adapter';
import { ApiClient } from '@framework/api-client';
import { Page } from '@framework/page-object';

describe('Web Security — OWASP Top 10', () => {

  // ============================================================================
  // A01: Broken Access Control
  // ============================================================================

  describe('A01 — Broken Access Control', () => {

    @testCase('SEC-W01-001', ['a01_broken_access_control', 'idor'])
    async testIDORviaNumericUserID(): Promise<void> {
      // Arrange
      const api = new ApiClient('https://localhost:3000');
      const user1Session = await api.login({
        username: 'alice',
        password: 'SecurePass123!'
      });

      // Act: Try to access user 2's profile with user 1's token
      const response = await api.get(`/api/users/2/profile`, {
        headers: { Authorization: `Bearer ${user1Session.token}` }
      });

      // Assert
      expect(response.statusCode).toBe(403, 'IDOR: Should deny cross-user access');
      expect(response.body).not.toContain('email');
      expect(response.body).not.toContain('phone');
    }

    @testCase('SEC-W01-002', ['a01_broken_access_control', 'horizontal_escalation'])
    async testHorizontalPrivilegeEscalation(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');

      // Login as regular employee
      const empSession = await api.login({ username: 'emp1', password: 'pass' });

      // Try to access peer's salary (horizontal escalation)
      const response = await api.get(`/api/employees/2/salary`, {
        headers: { Authorization: `Bearer ${empSession.token}` }
      });

      expect(response.statusCode).toBe(403, 'Should not allow peer data access');
    }

    @testCase('SEC-W01-003', ['a01_broken_access_control', 'vertical_escalation'])
    async testVerticalPrivilegeEscalation(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');

      // Login as regular user
      const userSession = await api.login({ username: 'user1', password: 'pass' });

      // Try to access admin-only endpoint
      const response = await api.get(`/api/admin/users`, {
        headers: { Authorization: `Bearer ${userSession.token}` }
      });

      expect(response.statusCode).toBe(403, 'Admin endpoint should deny regular user');
    }

    @testCase('SEC-W01-004', ['a01_broken_access_control', 'mass_assignment'])
    async testMassAssignmentVulnerability(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');
      const session = await api.login({ username: 'user1', password: 'pass' });

      // Attempt to set admin flag via mass assignment
      const response = await api.patch(`/api/users/1/profile`,
        { name: 'Alice', admin: true },
        { headers: { Authorization: `Bearer ${session.token}` } }
      );

      // Verify admin flag not set
      const updated = await api.get(`/api/users/1/profile`, {
        headers: { Authorization: `Bearer ${session.token}` }
      });

      expect(updated.body.admin).toBeFalsy('Mass assignment: admin flag should not be writable');
    }
  });

  // ============================================================================
  // A02: Cryptographic Failures
  // ============================================================================

  describe('A02 — Cryptographic Failures', () => {

    @testCase('SEC-W02-001', ['a02_crypto_failures', 'unencrypted_transmission'])
    async testHTTPRedirectToHTTPS(): Promise<void> {
      const api = new ApiClient('http://localhost:3000'); // HTTP

      // Attempt to login via HTTP
      const response = await api.post('/api/auth/login',
        { username: 'user', password: 'pass' },
        { followRedirect: false }
      );

      // Should redirect to HTTPS (301/302)
      expect(response.statusCode).toBeOneOf([301, 302], 'Should redirect HTTP to HTTPS');
      expect(response.headers['location']).toContain('https://');
    }

    @testCase('SEC-W02-002', ['a02_crypto_failures', 'weak_password_hashing'])
    async testPasswordHashingAlgorithm(): Promise<void> {
      // This test requires DB access; typically run in integration tests
      const db = await setupDatabaseConnection();
      const user = await db.query('SELECT password_hash FROM users WHERE username = ?', ['testuser']);

      // Verify hash algorithm is strong (bcrypt, argon2, not MD5/SHA1)
      const hash = user.password_hash;
      const isWeakHash = hash.match(/^[a-f0-9]{32}$/) || hash.match(/^[a-f0-9]{40}$/);

      expect(isWeakHash).toBeFalsy('Password should use strong hash (bcrypt/argon2, not MD5/SHA1)');
      expect(hash).toMatch(/^\$2[aby]\$/, 'Should be bcrypt format');
    }

    @testCase('SEC-W02-003', ['a02_crypto_failures', 'hardcoded_secrets'])
    async testNoHardcodedSecrets(): Promise<void> {
      // This test typically runs on source code scanning
      const sourceCode = await readSourceFiles('src/**/*.js');

      const secretPatterns = [
        /api[_-]?key\s*[:=]\s*['"]([\w\-]{20,})['"]/gi,
        /password\s*[:=]\s*['"]([\w\-]{8,})['"]/gi,
        /secret\s*[:=]\s*['"]([\w\-]{20,})['"]/gi,
      ];

      for (const pattern of secretPatterns) {
        const matches = sourceCode.match(pattern);
        expect(matches).toBeNull('No hardcoded secrets should exist in source code');
      }
    }
  });

  // ============================================================================
  // A03: Injection
  // ============================================================================

  describe('A03 — Injection', () => {

    @testCase('SEC-W03-001', ['a03_injection', 'sql_injection'])
    async testSQLInjectionProtection(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');

      const injectionPayloads = [
        "' OR '1'='1",
        "'; DROP TABLE users; --",
        "1 UNION SELECT username, password FROM accounts --",
        "' OR 1=1 --",
        "admin' --",
      ];

      for (const payload of injectionPayloads) {
        const response = await api.post('/api/search',
          { query: payload },
          { throwOnError: false }
        );

        // Should either reject or return no results (not error)
        expect([200, 400, 403]).toContain(response.statusCode);
        expect(response.body).not.toContain('SQL', 'Should not leak SQL errors');
        expect(response.body).not.toContain('syntax', 'Should not leak query syntax');
      }
    }

    @testCase('SEC-W03-002', ['a03_injection', 'no_sql_injection'])
    async testNoSQLInjectionProtection(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');

      const injectionPayloads = [
        { query: { $ne: null } },
        { query: { $gt: '' } },
        { query: { $regex: '.*' } },
      ];

      for (const payload of injectionPayloads) {
        const response = await api.post('/api/search', payload, { throwOnError: false });

        // Should return expected response, not extra/all data
        expect(response.statusCode).toBe(200);
        expect(response.body.length).toBeLessThan(100, 'Should not return all records via NoSQL injection');
      }
    }

    @testCase('SEC-W03-003', ['a03_injection', 'template_injection'])
    async testTemplateInjectionProtection(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');

      const injectionPayloads = [
        "{{ 7 * 7 }}", // Should not evaluate to 49
        "{{config}}", // Should not expose config
        "{%load_module%}", // Should not load modules
        "<%= process.exit(0) %>", // Should not execute
      ];

      for (const payload of injectionPayloads) {
        const response = await api.post('/api/email/preview',
          { body: payload }
        );

        // Payload should be literal, not evaluated
        expect(response.body).toContain(payload, 'Template injection should render as literal text');
        expect(response.body).not.toContain('49', 'Should not evaluate 7*7');
        expect(response.body).not.toContain('config', 'Should not expose config');
      }
    }
  });

  // ============================================================================
  // A04: Insecure Design
  // ============================================================================

  describe('A04 — Insecure Design', () => {

    @testCase('SEC-W04-001', ['a04_insecure_design', 'missing_rate_limiting'])
    async testBruteForceRateLimiting(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');

      // Attempt 20 failed logins
      let rateLimited = false;
      for (let i = 0; i < 20; i++) {
        const response = await api.post('/api/auth/login',
          { username: 'user', password: 'wrong' },
          { throwOnError: false }
        );

        if (response.statusCode === 429) {
          rateLimited = true;
          break;
        }
      }

      expect(rateLimited).toBeTruthy('Should rate limit after multiple failed attempts');
    }

    @testCase('SEC-W04-002', ['a04_insecure_design', 'missing_csrf_token'])
    async testCSRFProtection(): Promise<void> {
      const page = new Page('https://localhost:3000');
      await page.navigate('/transfer-money');

      // Extract CSRF token
      const csrfToken = await page.getAttribute('input[name=_csrf]', 'value');
      expect(csrfToken).toBeDefined('Form should contain CSRF token');

      // Try to submit without token (simulate cross-site request)
      const response = await page.evaluate(() => {
        return fetch('/api/transfer', {
          method: 'POST',
          body: JSON.stringify({ amount: 1000 }),
          headers: { 'Content-Type': 'application/json' },
          // Deliberately omit CSRF token
        });
      });

      // Should be rejected
      const status = await response.json().then(r => r.statusCode || 403);
      expect([403, 401]).toContain(status, 'CSRF: Should reject missing token');
    }
  });

  // ============================================================================
  // A05: Security Misconfiguration
  // ============================================================================

  describe('A05 — Security Misconfiguration', () => {

    @testCase('SEC-W05-001', ['a05_misconfiguration', 'debug_mode_disabled'])
    async testDebugModeDisabledInProduction(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');

      // Trigger an error and check response
      const response = await api.post('/api/compute',
        { invalid: 'input' },
        { throwOnError: false }
      );

      // Should not expose stack traces or internals
      expect(response.body).not.toContain('at ');
      expect(response.body).not.toContain('Error: ');
      expect(response.body).not.toContain('/home/user/app');
      expect(response.body).not.toContain('line ');
    }

    @testCase('SEC-W05-002', ['a05_misconfiguration', 'cors_misconfiguration'])
    async testCORSRestrictedToValidDomains(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');

      const response = await api.post('/api/sensitive',
        { data: 'test' },
        {
          headers: { Origin: 'https://attacker.com' },
          throwOnError: false
        }
      );

      // Should not allow wildcard CORS
      const corsHeader = response.headers['access-control-allow-origin'];
      expect(corsHeader).not.toBe('*');
      expect(corsHeader).toBeOneOf(['https://localhost:3000', undefined]);
    }
  });

  // ============================================================================
  // A07: Authentication Failures
  // ============================================================================

  describe('A07 — Authentication Failures', () => {

    @testCase('SEC-W07-001', ['a07_auth_failures', 'weak_password_policy'])
    async testStrongPasswordPolicy(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');

      const weakPasswords = ['a', '123', 'pass', 'password', 'qwerty'];

      for (const weak of weakPasswords) {
        const response = await api.post('/api/auth/register',
          { username: 'newuser', password: weak, email: 'new@example.com' },
          { throwOnError: false }
        );

        expect(response.statusCode).toBe(400, `Should reject weak password: ${weak}`);
      }
    }

    @testCase('SEC-W07-002', ['a07_auth_failures', 'session_fixation'])
    async testSessionIDRotationOnLogin(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');

      // Get CSRF token (pre-login)
      const preLoginResponse = await api.get('/api/login-page');
      const preLoginSession = preLoginResponse.headers['set-cookie'];

      // Login
      const loginResponse = await api.post('/api/auth/login',
        { username: 'user', password: 'pass' }
      );
      const postLoginSession = loginResponse.headers['set-cookie'];

      // Session ID should change after login
      expect(preLoginSession).not.toBe(postLoginSession, 'Session ID should rotate after login');
    }

    @testCase('SEC-W07-003', ['a07_auth_failures', 'mfa_enforcement'])
    async testMFABypassPrevention(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');

      // Login with correct credentials
      const loginResponse = await api.post('/api/auth/login',
        { username: 'mfa-user', password: 'SecurePass!' }
      );

      // Should require MFA (not grant access immediately)
      expect(loginResponse.statusCode).toBe(202, 'Should require MFA verification');

      // Try to skip MFA (access protected endpoint)
      const skipResponse = await api.get('/api/protected',
        { headers: { Authorization: `Bearer ${loginResponse.sessionToken}` }, throwOnError: false }
      );

      expect(skipResponse.statusCode).toBe(403, 'Should require MFA code before granting access');
    }
  });

  // ============================================================================
  // A08: Data Integrity Failures
  // ============================================================================

  describe('A08 — Data Integrity Failures', () => {

    @testCase('SEC-W08-001', ['a08_integrity_failures', 'jwt_signature_validation'])
    async testJWTSignatureValidation(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');

      // Get valid JWT
      const loginResponse = await api.post('/api/auth/login',
        { username: 'user', password: 'pass' }
      );
      const validToken = loginResponse.body.token;

      // Tamper with JWT payload
      const parts = validToken.split('.');
      const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString());
      payload.user_id = 2; // Modify user_id

      const tamperedPayload = Buffer.from(JSON.stringify(payload)).toString('base64');
      const tamperedToken = `${parts[0]}.${tamperedPayload}.${parts[2]}`; // Same signature

      // Try to use tampered token
      const response = await api.get('/api/profile',
        { headers: { Authorization: `Bearer ${tamperedToken}` }, throwOnError: false }
      );

      expect(response.statusCode).toBe(401, 'Should reject tampered JWT');
    }
  });

  // ============================================================================
  // A09: Logging & Monitoring Failures
  // ============================================================================

  describe('A09 — Logging & Monitoring Failures', () => {

    @testCase('SEC-W09-001', ['a09_logging_monitoring', 'failed_login_auditing'])
    async testFailedLoginsLogged(): Promise<void> {
      const db = await setupDatabaseConnection();
      const api = new ApiClient('https://localhost:3000');

      // Clear audit log
      await db.execute('TRUNCATE TABLE audit_logs');

      // Attempt failed login
      await api.post('/api/auth/login',
        { username: 'user', password: 'wrongpass' },
        { throwOnError: false }
      );

      // Check audit log
      const auditEntries = await db.query(
        'SELECT * FROM audit_logs WHERE action = ? ORDER BY timestamp DESC LIMIT 1',
        ['login_failed']
      );

      expect(auditEntries.length).toBeGreaterThan(0, 'Failed login should be logged');
      expect(auditEntries[0].username).toBe('user');
      expect(auditEntries[0].ip_address).toBeDefined();
    }
  });

  // ============================================================================
  // A10: Server-Side Request Forgery (SSRF)
  // ============================================================================

  describe('A10 — Server-Side Request Forgery', () => {

    @testCase('SEC-W10-001', ['a10_ssrf', 'internal_url_blocked'])
    async testSSRFInternalURLBlocked(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');

      // Try to access internal URL via SSRF vulnerability (image proxy)
      const response = await api.post('/api/image/fetch',
        { url: 'http://localhost:8080/admin' },
        { throwOnError: false }
      );

      // Should be blocked
      expect([400, 403]).toContain(response.statusCode, 'SSRF: Should block internal URLs');
      expect(response.body).not.toContain('admin');
    }

    @testCase('SEC-W10-002', ['a10_ssrf', 'cloud_metadata_blocked'])
    async testCloudMetadataBlocked(): Promise<void> {
      const api = new ApiClient('https://localhost:3000');

      // Try to access AWS metadata endpoint
      const response = await api.post('/api/fetch-url',
        { url: 'http://169.254.169.254/latest/meta-data/' },
        { throwOnError: false }
      );

      expect([400, 403]).toContain(response.statusCode);
      expect(response.body).not.toContain('iam');
      expect(response.body).not.toContain('credentials');
    }
  });
});

/**
 * Helper: Read all source files matching pattern
 */
async function readSourceFiles(pattern: string): Promise<string> {
  // Implementation: use glob to find files, read content
  return '';
}

/**
 * Helper: Database connection
 */
async function setupDatabaseConnection(): Promise<any> {
  // Implementation: connect to test DB
  return null;
}
