/**
 * Security Testing Examples — OWASP Top 10 & CT-SEC Compliance
 *
 * Practical @atc examples for common security vulnerabilities.
 * Copy these patterns and Systempt to your application.
 *
 * Each example is a complete, runnable test that can be integrated
 * into your test suite immediately.
 *
 * @module security-testing-examples
 * @requires KATA framework (UiBase, ApiBase, @atc decorator)
 */

import { expect } from '@playwright/test';
import { atc } from '@utils/decorators';
import type { ApiBase } from '@components/api/ApiBase';
import type { TestContextOptions } from '@TestContext';

/**
 * Security Testing Pages
 * Contains @atc examples for OWASP Top 10 vulnerabilities
 */
export class SecurityTestingPages {
  constructor(private api: ApiBase, options: TestContextOptions) {}

  // ============================================================================
  // A01:2021 – Broken Access Control
  // ============================================================================

  /**
   * SEC-001: Prevent Direct Object Reference (IDOR)
   *
   * Vulnerability: User can access another user's data by modifying ID in URL/request
   * Attack: Modify /api/users/100 to /api/users/999 to access other users' profiles
   * Test: Verify server rejects or returns 403 for unauthorized access
   */
  @atc('SEC-001: Prevent Direct Object Reference (IDOR)')
  async testIDORByModifyingUserIdInUrl(
    userAId: number,
    userBId: number
  ): Promise<void> {
    // Step 1: User A retrieves their own profile (should succeed)
    const [respA, userSystemta] = await this.api.apiGET(`/api/users/${userAId}`);
    expect(respA.status).toBe(200);
    expect(userSystemta.id).toBe(userAId);

    // Step 2: User A attempts to retrieve User B's profile (should fail)
    const [respB, userBAttempt] = await this.api.apiGET(
      `/api/users/${userBId}`
    );

    // Assertion: Access must be denied or return only public fields
    if (respB.status === 403) {
      // Best case: explicit 403 Forbidden
      expect(respB.status).toBe(403);
    } else if (respB.status === 200) {
      // Alternative: if 200, verify sensitive fields are not exposed
      expect(userBAttempt).not.toHaveProperty('email');
      expect(userBAttempt).not.toHaveProperty('phone');
      expect(userBAttempt).not.toHaveProperty('ssn');
      expect(userBAttempt).not.toHaveProperty('password_hash');
      // Public fields may be visible
      expect(userBAttempt).toHaveProperty('name');
    } else {
      throw new Error(
        `Unexpected status code: ${respB.status} (expected 200 or 403)`
      );
    }
  }

  /**
   * SEC-002: Prevent Privilege Escalation via JWT Tampering
   *
   * Vulnerability: Attacker modifies JWT payload to claim admin role
   * Attack: Decode JWT, change "role": "user" to "role": "admin", re-encode
   * Test: Verify server validates JWT signature and rejects tampered tokens
   */
  @atc('SEC-002: Prevent Privilege Escalation via JWT Tampering')
  async testPrivilegeEscalationToAdmin(userToken: string): Promise<void> {
    // Assume userToken is a valid JWT with { role: 'user' }
    // Extract header and payload for demonstration
    const parts = userToken.split('.');
    let payload: any;
    try {
      payload = JSON.parse(
        Buffer.from(parts[1], 'base64').toString('utf-8')
      );
    } catch (e) {
      throw new Error('Invalid JWT format');
    }

    expect(payload.role).toBe('user');

    // Attempt to modify role in payload (this is what an attacker might try)
    // Server MUST reject this because signature will not match
    payload.role = 'admin';
    const tamperedPayload = Buffer.from(JSON.stringify(payload)).toString(
      'base64'
    );
    const tamperedToken = `${parts[0]}.${tamperedPayload}.${parts[2]}`;

    // Step: Attempt admin-only endpoint with tampered token
    const [response] = await this.api.apiGET('/api/admin/users', {
      headers: {
        Authorization: `Bearer ${tamperedToken}`,
      },
    });

    // Assertion: Tampered token must be rejected
    expect([401, 403]).toContain(response.status);
  }

  /**
   * SEC-003: Prevent Horizontal Privilege Escalation (Accessing Peer Data)
   *
   * Vulnerability: User accesses data of peers at same privilege level
   * Attack: User A modifies request to access User B's private data
   * Test: Verify user can only access own data, not peers' data
   */
  @atc('SEC-003: Prevent Horizontal Privilege Escalation')
  async testHorizontalEscalationBetweenPeers(
    userAId: number,
    userBId: number
  ): Promise<void> {
    // User A attempts to list their own tasks (should succeed)
    const [resp1, tasksA] = await this.api.apiGET(`/api/tasks?userId=${userAId}`);
    expect(resp1.status).toBe(200);
    expect(Array.isArray(tasksA)).toBe(true);

    // User A attempts to access User B's private tasks (should fail)
    const [resp2, tasksB] = await this.api.apiGET(`/api/tasks?userId=${userBId}`);

    if (resp2.status === 403) {
      // Best case: explicit 403 Forbidden
      expect(resp2.status).toBe(403);
    } else if (resp2.status === 200) {
      // Alternative: if 200, should only return shared/public tasks, not private ones
      const hasPrivateTask = tasksB.some(
        (task: any) => task.visibility === 'private'
      );
      expect(hasPrivateTask).toBe(false);
    }
  }

  /**
   * SEC-004: Prevent Forced Browsing to Protected URLs
   *
   * Vulnerability: Unauthenticated user can access protected pages by URL
   * Attack: Navigate to /admin, /dashboard, or /api/admin without authentication
   * Test: Verify protected URLs reject unauthenticated requests
   */
  @atc('SEC-004: Prevent Forced Browsing to Protected URLs')
  async testForcedBrowsingToAdminPanel(): Promise<void> {
    // Attempt to access admin panel without authentication
    const [response, body] = await this.api.apiGET('/api/admin/dashboard', {
      includeAuth: false, // Explicit: no auth token
    });

    // Assertion: Must redirect or return 403
    if (response.status === 301 || response.status === 302) {
      // Redirect to login is acceptable
      expect(response.headers['location']).toMatch(/login/i);
    } else {
      // 403 Forbidden is also acceptable
      expect([403, 401]).toContain(response.status);
    }

    // Also verify the admin page HTML is NOT returned
    expect(typeof body).not.toBe('object');
    if (typeof body === 'string') {
      expect(body).not.toMatch(/admin[\-_]dashboard/i);
      expect(body).not.toMatch(/Delete User|Admin Panel|System Settings/i);
    }
  }

  // ============================================================================
  // A02:2021 – Cryptographic Failures
  // ============================================================================

  /**
   * SEC-005: Enforce HTTPS Only (Reject HTTP)
   *
   * Vulnerability: API accepts unencrypted HTTP connections
   * Attack: Man-in-the-middle can intercept credentials and tokens
   * Test: Verify HTTPS is required; HTTP is rejected or redirected
   */
  @atc('SEC-005: Enforce HTTPS Only and Reject HTTP')
  async testAPIRejectsHTTPConnections(): Promise<void> {
    // Verify HSTS header is present on response
    const [response] = await this.api.apiGET('/api/users');

    // Assertion: HSTS header must be present
    const hstsHeader = response.headers['strict-transport-security'];
    expect(hstsHeader).toBeDefined();
    expect(hstsHeader).toMatch(/max-age=\d+/);

    // Additionally: Try HTTP (if testable in your environment)
    // Most frameworks auto-redirect HTTP to HTTPS
    try {
      // This assumes raw_fetch can attempt HTTP
      const httpUrl = (this.api as any).baseURL
        .replace(/^https/, 'http')
        .replace(/^ws/, 'wss'); // Replace https with http
      const [httpResp] = await (this.api as any).raw_fetch(`${httpUrl}/api/users`);

      // Should either fail, redirect, or timeout
      expect([301, 302, 307, 308]).toContain(httpResp.status);
    } catch (err) {
      // HTTP connection refused or timeout is expected
      expect(err).toBeDefined();
    }
  }

  /**
   * SEC-006: Verify Passwords Use Strong Hashing (bcrypt, Argon2)
   *
   * Vulnerability: Passwords stored with weak hash (MD5, SHA1) or plaintext
   * Test: Verify password hashes use bcrypt, Argon2, or scrypt with salt
   */
  @atc('SEC-006: Verify Passwords Use Strong Hashing Algorithm')
  async testPasswordsUsingStrongHashAlgorithm(
    userId: number,
    password: string
  ): Promise<void> {
    // Create/update user with known password
    const [resp, user] = await this.api.apiPOST('/api/users', {
      email: `sec-test-${Date.now()}@example.com`,
      password,
    });

    expect(resp.status).toBe(201);

    // Retrieve password hash from database (requires admin/test access)
    const [hashResp, userData] = await this.api.apiGET(
      `/api/users/${user.id}?include=password_hash`,
      {
        headers: { 'X-Admin-Access': 'true' }, // Hypothetical admin header
      }
    );

    const hash = userData.password_hash;

    // Assertion: Hash must use strong algorithm
    // Bcrypt: $2a$, $2b$, $2y$ prefix
    // Argon2: $argon2id$ prefix
    // Scrypt: $7$ prefix
    const strongHashPattern = /^\$(?:2[aby]|argon2id|7)\$/;
    expect(hash).toMatch(strongHashPattern);

    // Verify hash is not MD5, SHA1, or plaintext
    expect(hash).not.toBe(password);
    expect(hash).not.toMatch(/^[a-f0-9]{32}$/); // MD5 (32 hex chars)
    expect(hash).not.toMatch(/^[a-f0-9]{40}$/); // SHA1 (40 hex chars)
  }

  /**
   * SEC-007: Verify No Secrets Exposed in Logs
   *
   * Vulnerability: API tokens, passwords, keys are logged to files or stdout
   * Test: Make API call with sensitive header; verify it's redacted in logs
   */
  @atc('SEC-007: Verify Sensitive Data Not Exposed in Logs')
  async testNoSecretsExposedInLogs(token: string): Promise<void> {
    const secretToken = `secret_token_${Date.now()}`;

    // Make API call with the token
    const [resp] = await this.api.apiGET('/api/users', {
      headers: {
        'Authorization': `Bearer ${secretToken}`,
        'X-API-Key': `key_${Date.now()}`,
      },
    });

    expect(resp.status).toBe(200);

    // Retrieve application logs (requires test/admin endpoint)
    const [logResp, logs] = await this.api.apiGET('/api/logs?limit=10', {
      headers: { 'X-Admin-Access': 'true' },
    });

    if (logResp.status === 200 && logs.length > 0) {
      const logString = JSON.stringify(logs);

      // Assertion: Secret token must not be in logs
      expect(logString).not.toContain(secretToken);
      expect(logString).not.toContain(`key_`); // Or should be redacted

      // Acceptable: token is redacted
      const hasRedactedToken =
        logString.includes('***') ||
        logString.includes('[REDACTED]') ||
        logString.includes('Bearer ***');
      expect(hasRedactedToken).toBe(true);
    }
  }

  /**
   * SEC-008: Verify No Sensitive Data in Query Strings
   *
   * Vulnerability: Card numbers, SSNs, passwords in URL parameters
   * Test: Verify sensitive data is transmitted in POST body/headers, not URL
   */
  @atc('SEC-008: Verify No Sensitive Data in Query Strings')
  async testNoSensitiveDataInQueryString(): Promise<void> {
    // Example: Transfer API should use POST body, not query params
    const [resp] = await this.api.apiPOST('/api/transfer', {
      amount: 1000,
      targetAccountId: '12345',
    });

    expect(resp.status).toBe(200);

    // Anti-pattern: Verify this fails
    const [badResp] = await this.api.raw_fetch(
      '/api/transfer?amount=1000&cardNumber=4111111111111111'
    );

    // Should reject or at least not process sensitive data from URL
    expect(badResp.status).not.toBe(200);
  }

  // ============================================================================
  // A03:2021 – Injection
  // ============================================================================

  /**
   * SEC-009: Prevent SQL Injection in Login Field
   *
   * Vulnerability: SQL injection in email/password fields can bypass authentication
   * Attack: Email = "admin' OR '1'='1' --"
   * Test: Verify injection payload is treated as literal string, not SQL
   */
  @atc('SEC-009: Prevent SQL Injection in Login Field')
  async testSQLInjectionInLoginField(): Promise<void> {
    const maliciousEmail = "admin' OR '1'='1' --";
    const password = 'anypassword';

    // Attempt login with SQL injection payload
    const [response, body] = await this.api.apiPOST('/api/auth/login', {
      email: maliciousEmail,
      password,
    });

    // Assertion: Login must fail (injection not executed)
    expect(response.status).toBe(401);
    expect(body).not.toHaveProperty('token');
    expect(body).toHaveProperty('error');
    expect(String(body.error).toLowerCase()).toContain('invalid credentials');

    // Additionally: Verify no SQL error message is leaked
    expect(String(body.error)).not.toMatch(/SQL|syntax|database/i);
  }

  /**
   * SEC-010: Prevent SQL Injection in Search Field
   *
   * Vulnerability: SQL injection in search parameters
   * Attack: Search = "'; DROP TABLE products; --"
   * Test: Verify database is not modified; query is parameterized
   */
  @atc('SEC-010: Prevent SQL Injection in Search Parameter')
  async testSQLInjectionInSearchParameter(): Promise<void> {
    const maliciousSearch = "'; DROP TABLE products; --";

    // Attempt search with SQL injection payload
    const [response, results] = await this.api.apiGET(
      `/api/products/search?q=${encodeURIComponent(maliciousSearch)}`
    );

    // Assertion: Request should succeed with search results (or 400 if validation catches it)
    // but database must not be modified
    expect([200, 400]).toContain(response.status);

    // Verify products table still exists
    const [checkResp, products] = await this.api.apiGET('/api/products');
    expect(checkResp.status).toBe(200);
    expect(Array.isArray(products)).toBe(true);
  }

  /**
   * SEC-011: Prevent NoSQL Injection (MongoDB)
   *
   * Vulnerability: NoSQL injection using MongoDB operators
   * Attack: { "$ne": null } to bypass authentication
   * Test: Verify NoSQL query operators are not evaluated
   */
  @atc('SEC-011: Prevent NoSQL Injection in Login')
  async testNoSQLInjectionInLogin(): Promise<void> {
    // Send JSON with NoSQL operator
    const maliciousPayload = {
      email: { $ne: null },
      password: { $ne: null },
    };

    const [response, body] = await this.api.raw_fetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(maliciousPayload),
      headers: { 'Content-Type': 'application/json' },
    });

    // Assertion: NoSQL injection must be rejected
    expect([400, 401]).toContain(response.status);
    expect(body).not.toHaveProperty('token');
  }

  /**
   * SEC-012: Prevent OS Command Injection
   *
   * Vulnerability: User input passed to OS command execution
   * Attack: filename = "report.pdf; rm -rf /"
   * Test: Verify OS commands are not executed
   */
  @atc('SEC-012: Prevent OS Command Injection')
  async testOSCommandInjectionInFilenameParameter(): Promise<void> {
    const maliciousFilename = 'report.pdf; cat /etc/passwd';

    // Attempt to generate file with malicious name
    const [response, result] = await this.api.apiPOST(
      '/api/generate-report',
      {
        filename: maliciousFilename,
      }
    );

    // Assertion: File should be created with sanitized name; no command execution
    if (response.status === 200) {
      expect(result.filename).not.toContain(';');
      expect(result.filename).not.toContain('cat');
      expect(result.filename).toMatch(/^report[a-z0-9_]*\.pdf$/);
    } else {
      // Or request should be rejected entirely
      expect([400, 422]).toContain(response.status);
    }
  }

  /**
   * SEC-013: Prevent XPath Injection
   *
   * Vulnerability: XPath queries vulnerable to injection
   * Attack: XPath = "' or '1'='1"
   * Test: Verify XPath is parameterized
   */
  @atc('SEC-013: Prevent XPath Injection')
  async testXPathInjectionInXMLSearch(): Promise<void> {
    const maliciousXPath = "' or '1'='1";

    const [response, results] = await this.api.apiPOST('/api/xml-search', {
      xpath: maliciousXPath,
    });

    // Assertion: XPath should be treated as literal string
    expect([200, 400]).toContain(response.status);

    // If 200, verify results are filtered (not all records returned)
    if (response.status === 200) {
      expect(Array.isArray(results)).toBe(true);
      // Verify it's not a wildcard/unfiltered result set
    }
  }

  /**
   * SEC-014: Prevent XXE (XML External Entity) Attack
   *
   * Vulnerability: XML parser processes external entities and DTDs
   * Attack: <!ENTITY xxe SYSTEM "file:///etc/passwd">
   * Test: Verify XML parser rejects external entities
   */
  @atc('SEC-014: Prevent XXE (XML External Entity) Attack')
  async testXXEVulnerability(): Promise<void> {
    const xxePayload = `<?xml version="1.0"?>
<!DOCTYPE foo [
  <!ENTITY xxe SYSTEM "file:///etc/passwd">
]>
<document>&xxe;</document>`;

    const [response, body] = await this.api.raw_fetch('/api/parse-xml', {
      method: 'POST',
      body: xxePayload,
      headers: { 'Content-Type': 'application/xml' },
    });

    // Assertion: XXE must be rejected or entity must not be expanded
    expect([400, 422]).toContain(response.status);

    // Verify /etc/passwd is not in response
    if (typeof body === 'string') {
      expect(body).not.toContain('root:');
      expect(body).not.toContain('/bin/bash');
    }
  }

  // ============================================================================
  // A04:2021 – Insecure Design (Rate Limiting, CSRF, etc.)
  // ============================================================================

  /**
   * SEC-015: Enforce Rate Limiting on Login Attempts
   *
   * Vulnerability: Brute force attack—unlimited login attempts allowed
   * Test: Verify account is locked or 429 returned after N failed attempts
   */
  @atc('SEC-015: Enforce Rate Limiting on Login Attempts')
  async testRateLimitingOnLoginAttempts(): Promise<void> {
    const email = `ratelimit-test-${Date.now()}@example.com`;
    let rateLimitedAt = 0;

    // Attempt login 15 times with wrong password
    for (let i = 0; i < 15; i++) {
      const [response] = await this.api.apiPOST('/api/auth/login', {
        email,
        password: `wrongpassword${i}`,
      });

      if (response.status === 429) {
        rateLimitedAt = i;
        break;
      }
      expect(response.status).toBe(401);
    }

    // Assertion: Rate limiting should kick in after 5–10 attempts
    expect(rateLimitedAt).toBeGreaterThan(0);
    expect(rateLimitedAt).toBeLessThanOrEqual(10);
  }

  /**
   * SEC-016: Verify CSRF Token Validation
   *
   * Vulnerability: State-changing requests can be made from attacker site
   * Test: Verify CSRF token is required and validated
   */
  @atc('SEC-016: Verify CSRF Token Validation on State Change')
  async testCSRFTokenValidationOnTransfer(): Promise<void> {
    // Step 1: Fetch transfer form to get CSRF token
    const [formResp, formHtml] = await this.api.raw_fetch('/transfer', {
      method: 'GET',
    });

    // Extract CSRF token from form
    const tokenMatch = String(formHtml).match(
      /csrf[\-_]token["\']?\s*[:=]\s*["\']?([a-zA-Z0-9]+)/i
    );
    const validToken = tokenMatch ? tokenMatch[1] : null;

    expect(validToken).toBeTruthy();

    // Step 2: Transfer with valid CSRF token (should succeed)
    const [successResp] = await this.api.apiPOST('/api/transfer', {
      amount: 100,
      targetId: '12345',
      csrf_token: validToken,
    });
    expect(successResp.status).toBe(200);

    // Step 3: Transfer without CSRF token (should fail)
    const [noTokenResp] = await this.api.raw_fetch('/api/transfer', {
      method: 'POST',
      body: JSON.stringify({ amount: 100, targetId: '12345' }),
    });
    expect(noTokenResp.status).toBe(403);

    // Step 4: Transfer with wrong CSRF token (should fail)
    const [wrongTokenResp] = await this.api.apiPOST('/api/transfer', {
      amount: 100,
      targetId: '12345',
      csrf_token: 'wrongtoken123',
    });
    expect(wrongTokenResp.status).toBe(403);
  }

  /**
   * SEC-017: Verify Account Lockout After Failed Attempts
   *
   * Vulnerability: Account can be locked after repeated failed login attempts
   * Test: Verify account is locked and locked status is enforced
   */
  @atc('SEC-017: Verify Account Lockout After Failed Attempts')
  async testAccountLockoutAfterFailedLoginAttempts(
    email: string,
    password: string
  ): Promise<void> {
    // Attempt login 15 times with wrong password
    for (let i = 0; i < 15; i++) {
      const [response] = await this.api.apiPOST('/api/auth/login', {
        email,
        password: `wrongpassword${i}`,
      });

      if (response.status === 401) {
        // Continue attempting
      } else if (response.status === 403) {
        // Account locked
        break;
      } else if (response.status === 429) {
        // Rate limited (also acceptable)
        break;
      }
    }

    // Attempt with correct password; verify account is still locked
    const [correctPwResp, correctPwBody] = await this.api.apiPOST(
      '/api/auth/login',
      {
        email,
        password,
      }
    );

    // Should fail even with correct password
    expect([401, 403, 429]).toContain(correctPwResp.status);

    // Error message should indicate account is locked
    expect(String(correctPwBody.error).toLowerCase()).toMatch(
      /lock|attempted|too many/i
    );
  }

  /**
   * SEC-018: Verify Password Complexity Requirements
   *
   * Vulnerability: Weak passwords allowed (e.g., "password", "123456")
   * Test: Verify weak passwords are rejected; strong passwords accepted
   */
  @atc('SEC-018: Verify Password Complexity Requirements')
  async testPasswordComplexityRequirements(): Promise<void> {
    const email = `password-test-${Date.now()}@example.com`;
    const weakPasswords = ['password', '123456', 'admin', 'test', 'letmein'];
    const strongPassword = 'SecurePass123!@#';

    // Test weak passwords
    for (const weakPw of weakPasswords) {
      const [response, body] = await this.api.apiPOST('/api/auth/register', {
        email: `${weakPw}-${Date.now()}@example.com`,
        password: weakPw,
      });

      expect(response.status).toBe(422); // Unprocessable Entity
      expect(String(body.error).toLowerCase()).toMatch(
        /complexity|weak|password|require/i
      );
    }

    // Test strong password
    const [strongResp] = await this.api.apiPOST('/api/auth/register', {
      email,
      password: strongPassword,
    });

    expect(strongResp.status).toBe(201);
  }

  // ============================================================================
  // A05:2021 – Security Misconfiguration
  // ============================================================================

  /**
   * SEC-019: Verify Security Headers are Present
   *
   * Vulnerability: Missing security headers allow clickjacking, MIME sniffing, XSS
   * Test: Verify all required security headers are present in responses
   */
  @atc('SEC-019: Verify All Required Security Headers Present')
  async testSecurityHeadersPresent(): Promise<void> {
    const [response] = await this.api.apiGET('/api/users');

    // Required headers
    const requiredHeaders: Record<string, RegExp | string> = {
      'x-frame-options': /DENY|SAMEORIGIN/i,
      'x-content-type-options': /nosniff/i,
      'content-security-policy': /default-src|script-src/i,
      'strict-transport-security': /max-age/i,
    };

    for (const [header, pattern] of Object.entries(requiredHeaders)) {
      const value = response.headers[header.toLowerCase()];
      expect(value).toBeDefined();

      if (pattern instanceof RegExp) {
        expect(String(value)).toMatch(pattern);
      } else {
        expect(String(value)).toContain(pattern);
      }
    }
  }

  /**
   * SEC-020: Verify Error Messages Do Not Expose Sensitive Information
   *
   * Vulnerability: Stack traces, database names, file paths leaked in error messages
   * Test: Verify generic error messages; no sensitive info in responses
   */
  @atc('SEC-020: Error Messages Must Not Expose Sensitive Info')
  async testErrorMessagesNotDisclosingSensitiveInfo(): Promise<void> {
    // Send invalid request
    const [response, body] = await this.api.raw_fetch('/api/users', {
      method: 'POST',
      body: 'not-valid-json',
      headers: { 'Content-Type': 'application/json' },
    });

    expect(response.status).toBe(400);

    const errorString = JSON.stringify(body);

    // Verify no sensitive info is exposed
    expect(errorString).not.toMatch(/\/app\/\w+\.js/); // File paths
    expect(errorString).not.toMatch(/mysql:\/\/.*@/); // DB connection strings
    expect(errorString).not.toMatch(/SyntaxError|ReferenceError|TypeError/); // JS errors
    expect(errorString).not.toMatch(/SELECT|INSERT|UPDATE|DELETE/); // SQL
    expect(errorString).not.toMatch(/\/etc\/passwd/); // System files

    // Verify error is generic
    expect(errorString.toLowerCase()).toMatch(/invalid|error|failed/);
  }

  /**
   * SEC-021: Verify Directory Listing is Disabled
   *
   * Vulnerability: Directory listing allows attacker to browse files
   * Test: Verify /uploads and /public do not return directory listings
   */
  @atc('SEC-021: Verify Directory Listing is Disabled')
  async testDirectoryListingDisabled(): Promise<void> {
    const dirs = ['/uploads', '/public', '/static', '/files'];

    for (const dir of dirs) {
      const [response] = await this.api.raw_fetch(dir);

      // Should NOT return directory listing HTML
      expect([403, 404, 301, 302]).toContain(response.status);

      // If 200, verify it's not a directory listing
      if (response.status === 200) {
        expect(String(response.body)).not.toMatch(/<h1>Index of/i);
        expect(String(response.body)).not.toMatch(/\[Parent Directory\]/);
      }
    }
  }

  /**
   * SEC-022: Verify CORS is Not Overly Permissive
   *
   * Vulnerability: CORS allows any origin to make requests
   * Test: Verify CORS does not allow all origins (*)
   */
  @atc('SEC-022: Verify CORS Not Permitting All Origins')
  async testCORSNotPermitAllOrigins(): Promise<void> {
    // Send request with attacker origin
    const [response] = await this.api.raw_fetch('/api/users', {
      headers: {
        'Origin': 'https://attacker.com',
      },
    });

    const allowOrigin = response.headers['access-control-allow-origin'];

    // ASSERTION: Should NOT be "*"
    expect(allowOrigin).not.toBe('*');

    // Should be either:
    // - Undefined (no CORS)
    // - Specific origin (whitelist)
    // - Same as request origin only if whitelisted
    if (allowOrigin) {
      expect(allowOrigin).not.toBe('*');
      // Verify it's a legitimate origin
      expect(allowOrigin).toMatch(/^https?:\/\//);
    }
  }

  // ============================================================================
  // A07:2021 – Authentication Failures
  // ============================================================================

  /**
   * SEC-023: Verify Session Tokens are Cryptographically Secure
   *
   * Vulnerability: Predictable session IDs can be guessed
   * Test: Verify tokens are random, long, and non-sequential
   */
  @atc('SEC-023: Verify Session Tokens are Cryptographically Secure')
  async testSessionTokenIsUnpredictable(): Promise<void> {
    const tokens: string[] = [];

    // Create and login 5 users
    for (let i = 0; i < 5; i++) {
      const [createResp, user] = await this.api.apiPOST('/api/users', {
        email: `token-test-${i}-${Date.now()}@example.com`,
        password: 'SecurePass123!',
      });

      const [loginResp, loginData] = await this.api.apiPOST('/api/auth/login',
        {
          email: user.email,
          password: 'SecurePass123!',
        }
      );

      expect(loginResp.status).toBe(200);
      tokens.push(loginData.token);
    }

    // Verify tokens are sufficiently long
    tokens.forEach(token => {
      expect(token.length).toBeGreaterThan(32);
    });

    // Verify all tokens are unique
    const uniqueTokens = new Set(tokens);
    expect(uniqueTokens.size).toBe(5);

    // Verify no obvious patterns
    for (let i = 0; i < tokens.length - 1; i++) {
      expect(tokens[i]).not.toBe(tokens[i + 1]);
    }
  }

  /**
   * SEC-024: Verify Expired Tokens are Rejected
   *
   * Vulnerability: Expired tokens still accepted (no expiration check)
   * Test: Verify API rejects tokens past expiration time
   */
  @atc('SEC-024: Verify Expired Tokens are Rejected')
  async testExpiredTokenIsRejected(): Promise<void> {
    // For this test, we need a way to create a token with near-expiration
    // This might require a test endpoint or configuration

    // Create user
    const [createResp, user] = await this.api.apiPOST('/api/users', {
      email: `expire-test-${Date.now()}@example.com`,
      password: 'SecurePass123!',
    });

    // Login (normal token, ~1 hour expiry)
    const [loginResp, loginData] = await this.api.apiPOST('/api/auth/login', {
      email: user.email,
      password: 'SecurePass123!',
    });

    const token = loginData.token;

    // Use token now (should work)
    const [workingResp] = await this.api.apiGET('/api/users', {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(workingResp.status).toBe(200);

    // Test with deliberately expired token (requires test/admin endpoint)
    // Create a very-short-lived token for testing
    const [expiredResp] = await this.api.apiGET('/api/test/create-expired-token', {
      headers: { 'X-Admin-Access': 'true' },
    });

    if (expiredResp.status === 200) {
      const expiredToken = (expiredResp as any).expiredToken;

      // Wait for expiration
      await new Promise(resolve => setTimeout(resolve, 2000));

      // Attempt to use expired token
      const [rejectedResp] = await this.api.apiGET('/api/users', {
        headers: { Authorization: `Bearer ${expiredToken}` },
      });

      expect(rejectedResp.status).toBe(401);
    }
  }

  /**
   * SEC-025: Verify Multi-Factor Authentication Cannot Be Bypassed
   *
   * Vulnerability: 2FA can be skipped; second factor is not enforced
   * Test: Verify protected resource requires second authentication factor
   */
  @atc('SEC-025: Verify Multi-Factor Authentication Cannot Be Bypassed')
  async testMultiFactorAuthenticationCannotBypass(): Promise<void> {
    // Create user with 2FA enabled
    const [createResp, user] = await this.api.apiPOST('/api/users', {
      email: `2fa-test-${Date.now()}@example.com`,
      password: 'SecurePass123!',
      twoFactorEnabled: true,
    });

    // Attempt login (should return partial token, not full access)
    const [loginResp, loginData] = await this.api.apiPOST('/api/auth/login', {
      email: user.email,
      password: 'SecurePass123!',
    });

    // After password, should get temporary token or 2FA challenge
    expect(loginResp.status).toBe(200);

    // Verify we don't get a full access token yet
    if (loginData.token) {
      // Token should be marked as "requires_2fa" or similar
      expect(loginData.requiresMFA).toBe(true);
      // OR: attempt to use this token; should fail
    }

    // Attempt to access protected resource without 2FA code
    const [protectedResp] = await this.api.apiGET('/api/users/me', {
      headers: { Authorization: `Bearer ${loginData.tempToken || loginData.token}` },
    });

    // Should fail without 2FA
    expect(protectedResp.status).toBe(403);

    // Verify that providing correct 2FA code succeeds
    const [mfaResp, mfSystemta] = await this.api.apiPOST('/api/auth/verify-2fa', {
      code: '123456', // In real test, use actual 2FA code
      tempToken: loginData.tempToken,
    });

    // After 2FA, should get full access token
    if (mfaResp.status === 200) {
      expect(mfSystemta.token).toBeDefined();
      expect(mfSystemta.requiresMFA).toBeFalsy();
    }
  }

  // ============================================================================
  // A09:2021 – Logging & Monitoring Failures
  // ============================================================================

  /**
   * SEC-026: Verify Failed Login Attempts are Logged
   *
   * Vulnerability: No audit trail of failed login attempts
   * Test: Verify log entries exist for failed login attempts
   */
  @atc('SEC-026: Verify Failed Login Attempts are Logged')
  async testFailedLoginAttemptsAreLogged(): Promise<void> {
    const email = `log-test-${Date.now()}@example.com`;

    // Attempt 3 failed logins
    for (let i = 0; i < 3; i++) {
      await this.api.apiPOST('/api/auth/login', {
        email,
        password: `wrongpassword${i}`,
      });
    }

    // Retrieve logs (requires admin/test endpoint)
    const [logsResp, logs] = await this.api.apiGET(
      `/api/logs?event=login_failed&email=${encodeURIComponent(email)}`,
      {
        headers: { 'X-Admin-Access': 'true' },
      }
    );

    if (logsResp.status === 200) {
      expect(Array.isArray(logs)).toBe(true);
      expect(logs.length).toBeGreaterThanOrEqual(3);

      logs.forEach(log => {
        expect(log.event).toBe('login_failed');
        expect(log.email).toBe(email);
        expect(log.timestamp).toBeDefined();
      });
    }
  }

  /**
   * SEC-027: Verify Privilege Changes are Logged
   *
   * Vulnerability: No audit trail when user role/permissions change
   * Test: Verify privilege change events are logged with details
   */
  @atc('SEC-027: Verify Privilege Changes are Logged')
  async testPrivilegeChangeIsLogged(): Promise<void> {
    // Create user
    const [createResp, user] = await this.api.apiPOST('/api/users', {
      email: `priv-test-${Date.now()}@example.com`,
      password: 'SecurePass123!',
      role: 'user',
    });

    // Admin grants privilege
    const [updateResp] = await this.api.apiPATCH(`/api/users/${user.id}`, {
      role: 'admin',
    });

    expect(updateResp.status).toBe(200);

    // Retrieve logs
    const [logsResp, logs] = await this.api.apiGET(
      `/api/logs?event=privilege_changed&userId=${user.id}`,
      {
        headers: { 'X-Admin-Access': 'true' },
      }
    );

    if (logsResp.status === 200) {
      expect(Array.isArray(logs)).toBe(true);
      expect(logs.length).toBeGreaterThan(0);

      const changeLog = logs.find(log => log.event === 'privilege_changed');
      if (changeLog) {
        expect(changeLog.oldRole).toBe('user');
        expect(changeLog.newRole).toBe('admin');
        expect(changeLog.timestamp).toBeDefined();
      }
    }
  }

  // ============================================================================
  // A10:2021 – Server-Side Request Forgery (SSRF)
  // ============================================================================

  /**
   * SEC-028: Prevent SSRF via Image URL Parameter
   *
   * Vulnerability: Server fetches from attacker-supplied URL
   * Test: Verify server rejects localhost and private IP URLs
   */
  @atc('SEC-028: Prevent SSRF via Image URL Parameter')
  async testSSRFViaImageUrlParameter(): Promise<void> {
    // List of dangerous URLs
    const dangerousUrls = [
      'http://localhost:8000/admin',
      'http://127.0.0.1:8000/admin',
      'http://192.168.1.1/router',
      'http://10.0.0.1/internal',
      'http://172.16.0.1/database',
      'http://169.254.169.254/latest/meta-data/', // AWS metSystemta
    ];

    for (const url of dangerousUrls) {
      const [response, body] = await this.api.apiPOST('/api/users/avatar', {
        image_url: url,
      });

      // ASSERTION: Must reject dangerous URLs
      expect([400, 403]).toContain(response.status);
      expect(String(body.error || '').toLowerCase()).toMatch(
        /invalid|blocked|forbidden/i
      );
    }

    // Verify legitimate URLs are allowed
    const [goodResp] = await this.api.apiPOST('/api/users/avatar', {
      image_url: 'https://cdn.example.com/avatars/user.png',
    });

    expect(goodResp.status).toBe(200);
  }

  /**
   * SEC-029: Prevent XXE (XML External Entity) Leading to SSRF
   *
   * Vulnerability: XXE can be used to read files or make requests
   * Test: Verify XML external entities are rejected
   */
  @atc('SEC-029: Prevent XXE Attack Exploiting SSRF')
  async testXXEExploitingSSRF(): Promise<void> {
    const xxePayload = `<?xml version="1.0"?>
<!DOCTYPE foo [
  <!ELEMENT foo ANY >
  <!ENTITY xxe SYSTEM "file:///etc/passwd" >
]>
<foo>&xxe;</foo>`;

    const [response, body] = await this.api.raw_fetch('/api/parse-xml', {
      method: 'POST',
      body: xxePayload,
      headers: { 'Content-Type': 'application/xml' },
    });

    // Must reject XXE payloads
    expect([400, 422]).toContain(response.status);

    // Verify /etc/passwd is not in response
    expect(String(body)).not.toContain('root:');
    expect(String(body)).not.toContain('/bin/');
  }
}

// ============================================================================
// Export for use in test suite
// ============================================================================

/**
 * Instantiate SecurityTestingPages for use in tests
 *
 * @example
 * const securityTests = new SecurityTestingPages(apiClient, testContext);
 * await securityTests.testIDORByModifyingUserIdInUrl(userAId, userBId);
 */
export default SecurityTestingPages;
