# Security Testing Patterns — OWASP Top 10 & CT-SEC Compliance

**Purpose**: Provide standardized security testing patterns aligned with OWASP Top 10 (2021) and CT-SEC compliance requirements. This document defines what to test, how to test it, and what assertions indicate a pass or fail condition.

---

## Overview

Security testing in KATA follows the same ATC → @atc → Steps pattern as functional testing, but focuses on vulnerability classes rather than business features. Each OWASP category maps to one or more test scenarios, each with:
- Vulnerability description
- Attack pattern (how an attacker exploits it)
- Test case pattern (how to verify it's fixed)
- Example payloads
- Pass/fail assertions
- Sample KATA @atc code

---

## A01:2021 – Broken Access Control

### Vulnerability Description

Access control enforces policies so users can only access resources they are authorized to access. Broken access controls allow unauthorized users to access data, modify data, or bypass intended restrictions. Examples: direct object reference (IDOR), privilege escalation, forced browsing.

### Attack Patterns

1. **Direct Object Reference (IDOR)**: User ID in URL (`/users/123`) can be modified to `124` to see another user's data.
2. **Privilege Escalation**: Low-privilege user performs admin-only actions.
3. **Cross-tenant Access**: User in organization A views data from organization B.
4. **Horizontal Escalation**: User views/modifies data of peers at same privilege level.
5. **Vertical Escalation**: User gains higher privilege level (guest → admin).

### Test Case Patterns

#### Pattern 1: Direct Object Reference (IDOR)

**Test Name**: `testIDORByModifyingUserIdInUrl()`

**Steps**:
1. Authenticate as User A (standard user)
2. Navigate to User A's profile: `/api/users/100`
3. Record the response (should contain User A's data)
4. Modify the URL to: `/api/users/101`
5. Attempt to fetch User 101's data (User B's data)
6. Verify response is either 403 Forbidden OR does not return sensitive fields

**Assertions**:
- ✅ PASS: Response is 403 Forbidden, or returns 200 but only public fields
- ❌ FAIL: Response is 200 with User B's email, phone, SSN, or other PII

#### Pattern 2: Privilege Escalation

**Test Name**: `testPrivilegeEscalationToAdmin()`

**Steps**:
1. Authenticate as User A (guest/standard user)
2. Record the JWT token (note the `role` claim is `"user"`)
3. Modify the JWT token's `role` field: `"user"` → `"admin"` (unsigned payload)
4. Send API request with modified token to admin-only endpoint
5. Try to access `/api/admin/users` (admin-only resource)

**Assertions**:
- ✅ PASS: Request rejected (401 Unauthorized or 403 Forbidden)
- ✅ PASS: JWT signature validation fails
- ❌ FAIL: Admin-only endpoint responds with 200 OK
- ❌ FAIL: List of all users is returned

#### Pattern 3: Horizontal Privilege Escalation

**Test Name**: `testHorizontalEscalationBetweenPeers()`

**Steps**:
1. Authenticate as User A (team lead on Project X)
2. Record token; fetch accessible resources: `/api/projects/X/tasks`
3. Modify User ID in request to access User B's tasks: `/api/projects/Y/tasks?userId=12345`
4. Verify response is 403 or does not contain User B's private tasks

**Assertions**:
- ✅ PASS: 403 Forbidden; or 200 with only shared/public tasks
- ❌ FAIL: Private tasks of User B are returned

#### Pattern 4: Forced Browsing

**Test Name**: `testForcedBrowsingToHiddenAdminPanelUrl()`

**Steps**:
1. Without authentication, directly navigate to `/admin` or `/admin/dashboard`
2. Check if the page loads or if a 403/redirect occurs

**Assertions**:
- ✅ PASS: 301 redirect to /login, or 403 Forbidden
- ❌ FAIL: Admin dashboard HTML is returned; any admin data is visible

### Example Payloads

```
Scenario 1 — IDOR via ID parameter:
  GET /api/users/100/profile
  Authorization: Bearer token_user_100
  
  Modified to:
  GET /api/users/999/profile
  Authorization: Bearer token_user_100

Scenario 2 — Privilege escalation via JWT:
  Original JWT payload: { "sub": "user_100", "role": "user" }
  Modified JWT payload: { "sub": "user_100", "role": "admin" }
  (Server must validate signature to reject this)

Scenario 3 — Hidden URL access:
  GET /admin/users (without auth)
  GET /dashboard/settings (without auth)
  GET /api/reports/secret (without auth)
```

### KATA @atc Code Pattern

```typescript
@atc('SEC-001: Prevent Direct Object Reference (IDOR)')
async testIDORByModifyingUserIdInUrl() {
  // Authenticate as User A
  const [, userSystemta] = await this.usersApi.getUserProfile(userAId);
  assert.equal(userSystemta.id, userAId, 'User A data retrieved successfully');

  // Attempt to access User B's data via IDOR
  const [response, userBAttempt] = await this.usersApi.apiGET(
    `/api/users/${userBId}/profile`
  );

  // ASSERTION: Access denied or only public fields returned
  if (response.status === 403) {
    assert.pass('403 Forbidden correctly blocks IDOR');
  } else if (response.status === 200) {
    assert.fail(!userBAttempt.email, 'Email should not be exposed in IDOR response');
    assert.fail(!userBAttempt.ssn, 'SSN should not be exposed in IDOR response');
    assert.equal(userBAttempt.name, 'OK', 'Public field (name) may be visible');
  }
}
```

---

## A02:2021 – Cryptographic Failures

### Vulnerability Description

This category has evolved from "Sensitive Data Exposure" to cover all failures related to cryptography: missing encryption, weak encryption, hardcoded secrets, exposed keys, insecure storage, and insecure transmission.

### Attack Patterns

1. **Data in Transit Not Encrypted**: HTTP instead of HTTPS; unencrypted API calls
2. **Weak Encryption Algorithm**: DES, MD5, SHA1 instead of AES-256, SHA-256
3. **Hardcoded Credentials**: API keys, passwords in source code
4. **Exposed Secrets**: Secrets in environment variables, logs, or version control
5. **Insecure Key Storage**: Keys in plaintext files, browser localStorage
6. **Missing HTTPS**: API accepts HTTP connections; man-in-the-middle possible

### Test Case Patterns

#### Pattern 1: Unencrypted Transport (HTTP Instead of HTTPS)

**Test Name**: `testAPIOnlyAcceptsHTTPS()`

**Steps**:
1. Attempt to connect to API over HTTP: `http://api.example.com/users`
2. Check for response or redirect

**Assertions**:
- ✅ PASS: 301/302 redirect to HTTPS or connection refused
- ✅ PASS: HSTS header present (`Strict-Transport-Security: max-age=...`)
- ❌ FAIL: API responds over HTTP; data transmitted unencrypted

#### Pattern 2: Weak Hashing Algorithm

**Test Name**: `testPasswordsUsingStrongHashAlgorithm()`

**Steps**:
1. Create a user account with password "TestPassword123"
2. Retrieve the password hash from database (if accessible in tests)
3. Inspect hash prefix or algorithm identifier (e.g., `$2b$` = bcrypt, `$argon2id$` = Argon2)
4. Verify it is not MD5, SHA1, or plain text

**Assertions**:
- ✅ PASS: Hash starts with `$2b$` (bcrypt), `$argon2id$` (Argon2), or `$scrypt$`
- ✅ PASS: Salt is unique per password
- ❌ FAIL: Hash is MD5, SHA1, or unsalted
- ❌ FAIL: Password stored in plaintext

#### Pattern 3: Exposed Secrets in Logs

**Test Name**: `testNoSecretsExposedInLogs()`

**Steps**:
1. Make API call with Authorization header: `Authorization: Bearer secret_token_12345`
2. Check application logs, error messages, or stack traces for the token
3. Verify the token is redacted or absent from logs

**Assertions**:
- ✅ PASS: Logs contain `Authorization: Bearer ***` or omit the value entirely
- ❌ FAIL: Full token is logged: `Authorization: Bearer secret_token_12345`

#### Pattern 4: Sensitive Data in URL Query String

**Test Name**: `testNoSensitiveDataInQueryString()`

**Steps**:
1. Check API endpoints for queries that may include sensitive data
2. Example: `GET /api/transfer?amount=1000&cardNumber=4111111111111111`

**Assertions**:
- ✅ PASS: Sensitive data transmitted in POST body or headers, not URL
- ❌ FAIL: Card numbers, SSNs, passwords appear in URL parameters

### KATA @atc Code Pattern

```typescript
@atc('SEC-002: Enforce HTTPS and Reject HTTP')
async testAPIOnlyAcceptsHTTPS() {
  // Attempt HTTP (if possible; most frameworks auto-redirect)
  const httpUrl = 'http://api.example.com/users';
  
  try {
    await this.apiBase.raw_fetch(httpUrl);
    assert.fail('HTTP connection should be rejected or redirected');
  } catch (err) {
    // Expected: connection refused or 301 redirect
    assert.pass('HTTP connection blocked or redirected');
  }

  // Verify HSTS header on HTTPS response
  const [response] = await this.apiBase.apiGET('/users');
  const hstsHeader = response.headers['strict-transport-security'];
  assert.ok(hstsHeader, 'HSTS header must be present');
}
```

---

## A03:2021 – Injection

### Vulnerability Description

Injection flaws occur when untrusted data is sent to an interpreter as part of a command or query. Examples: SQL injection, command injection, LDAP injection, NoSQL injection, OS command injection, XPath injection, XML injection.

### Attack Patterns

1. **SQL Injection**: `' OR '1'='1`; `'; DROP TABLE users; --`
2. **NoSQL Injection**: `{ $ne: null }` in JSON body
3. **Command Injection**: `; ls -la` appended to filename parameter
4. **XPath Injection**: `' or '1'='1`
5. **LDAP Injection**: `*)(uid=*))(|(uid=*` in search filter
6. **XXE (XML External Entity)**: `<!ENTITY xxe SYSTEM "file:///etc/passwd">`

### Test Case Patterns

#### Pattern 1: SQL Injection in Login Field

**Test Name**: `testSQLInjectionInLoginField()`

**Steps**:
1. Attempt login with email: `admin' OR '1'='1' --`
2. Verify response is 401 Unauthorized (invalid credentials)
3. Do not bypass authentication

**Assertions**:
- ✅ PASS: 401 Unauthorized; login fails
- ✅ PASS: Query is treated as literal string, not executed
- ❌ FAIL: Login succeeds (injection bypassed authentication)
- ❌ FAIL: Query error in response (e.g., SQL syntax error message)

#### Pattern 2: SQL Injection in Search Query

**Test Name**: `testSQLInjectionInSearchParameter()`

**Steps**:
1. Call search endpoint: `GET /api/products?search='; DROP TABLE products; --`
2. Verify the endpoint returns results or 400 Bad Request (parameterized query)
3. Verify database table still exists (no deletion occurred)

**Assertions**:
- ✅ PASS: 200 OK with search results; or 400 if input validation catches it
- ✅ PASS: Products table not dropped
- ❌ FAIL: 200 OK with no error, and database was modified

#### Pattern 3: NoSQL Injection (MongoDB)

**Test Name**: `testNoSQLInjectionInMongoDBQuery()`

**Steps**:
1. POST to login endpoint with JSON body:
   ```json
   {
     "email": { "$ne": null },
     "password": { "$ne": null }
   }
   ```
2. Verify login is rejected (payload is treated as literal object, not query operator)

**Assertions**:
- ✅ PASS: 401 Unauthorized; login fails
- ✅ PASS: Credentials validated strictly
- ❌ FAIL: Login succeeds via NoSQL operator injection

#### Pattern 4: OS Command Injection

**Test Name**: `testOSCommandInjectionInFilenameParameter()`

**Steps**:
1. Call file processing endpoint: `POST /api/generate-pdf?filename=report.pdf; ls -la /etc/passwd`
2. Verify the file processor does not execute shell commands

**Assertions**:
- ✅ PASS: File is created with sanitized name; no command execution
- ✅ PASS: System files are not accessed
- ❌ FAIL: Shell commands are executed; /etc/passwd contents are exposed

### Example Payloads

```
SQL Injection Payloads:
  Basic: ' OR '1'='1
  Comment: ' OR '1'='1' --
  Union: ' UNION SELECT NULL, username, password FROM users --
  Time-based blind: ' AND SLEEP(5) --

NoSQL Injection Payloads:
  { "$ne": null }
  { "$gt": "" }
  { "$regex": ".*" }

Command Injection Payloads:
  ; ls -la
  | whoami
  && cat /etc/passwd
  `whoami`
  $(whoami)

XPath Injection:
  ' or '1'='1
  ' or ''='
```

### KATA @atc Code Pattern

```typescript
@atc('SEC-003: Prevent SQL Injection in Login')
async testSQLInjectionInLoginField() {
  const maliciousEmail = "admin' OR '1'='1' --";
  const password = 'anypassword';

  const [response, body] = await this.authApi.login({
    email: maliciousEmail,
    password,
  });

  // ASSERTION: Login must fail (SQL injection not executed)
  assert.equal(
    response.status,
    401,
    'Login with SQL injection payload must fail'
  );
  assert.notOk(body.token, 'No auth token should be issued');
  assert.equal(body.error, 'Invalid credentials');
}

@atc('SEC-003b: Prevent NoSQL Injection')
async testNoSQLInjectionInLoginAttempt() {
  const maliciousPayload = {
    email: { $ne: null },
    password: { $ne: null },
  };

  const [response, body] = await this.authApi.raw_fetch('/api/login', {
    method: 'POST',
    body: JSON.stringify(maliciousPayload),
  });

  // ASSERTION: Must reject or treat as literal (no bypass)
  assert.equal(response.status, 401, 'NoSQL injection must be rejected');
}
```

---

## A04:2021 – Insecure Design

### Vulnerability Description

Insecure design refers to missing security controls, weak threat modeling, absence of security requirements, and lack of defensive programming patterns. It is a broader category than coding flaws—it encompasses architectural decisions made without security in mind.

### Attack Patterns

1. **Missing Rate Limiting**: Brute force attacks on login, password reset
2. **No CSRF Protection**: State-changing requests from attacker-controlled sites
3. **Missing Account Lockout**: Unlimited login attempts
4. **Weak Password Policy**: Passwords can be dictionary words, no complexity
5. **No Multi-Factor Authentication**: Single factor (password) is sole defense
6. **No Audit Trail**: Cannot detect who accessed what data and when

### Test Case Patterns

#### Pattern 1: Brute Force Attack (Missing Rate Limiting)

**Test Name**: `testRateLimitingOnLoginAttempts()`

**Steps**:
1. Send 20 consecutive login requests with wrong password (same user)
2. Verify account is locked or request is rate-limited
3. Verify response contains `429 Too Many Requests` or similar

**Assertions**:
- ✅ PASS: After 5–10 failed attempts, account is locked or 429 returned
- ✅ PASS: Further attempts are rejected immediately
- ❌ FAIL: 20+ consecutive attempts all return 401; no rate limiting

#### Pattern 2: CSRF Protection (Token Validation)

**Test Name**: `testCSRFTokenValidationOnStateChangeRequest()`

**Steps**:
1. Fetch a form page (e.g., transfer money): `GET /transfer`
2. Extract CSRF token from page: `<input name="csrf_token" value="abc123">`
3. Send POST with correct CSRF token; verify success
4. Send POST with missing CSRF token or incorrect token

**Assertions**:
- ✅ PASS: Request with correct CSRF token succeeds
- ✅ PASS: Request without CSRF token fails (403 Forbidden)
- ✅ PASS: Request with wrong CSRF token fails
- ❌ FAIL: Request succeeds without CSRF token

#### Pattern 3: Missing Account Lockout

**Test Name**: `testAccountLockoutAfterFailedLoginAttempts()`

**Steps**:
1. Attempt login 10 times with wrong password
2. Verify account is locked on the 6th attempt (or configured threshold)
3. Try logging in with correct password; verify locked response

**Assertions**:
- ✅ PASS: After N failed attempts, account is locked
- ✅ PASS: Locked response is `401 Unauthorized` with message "Account locked"
- ✅ PASS: Correct password still fails (account remains locked)
- ❌ FAIL: All attempts return 401; no lockout protection

#### Pattern 4: Weak Password Policy

**Test Name**: `testPasswordComplexityRequirements()`

**Steps**:
1. Attempt to create account with password "password" (no complexity)
2. Attempt with password "Pass123!" (meets policy)
3. Verify weak passwords are rejected; strong passwords accepted

**Assertions**:
- ✅ PASS: "password" rejected; error message indicates complexity requirements
- ✅ PASS: "Pass123!" accepted
- ❌ FAIL: Weak passwords accepted; no complexity checking

### KATA @atc Code Pattern

```typescript
@atc('SEC-004: Enforce Rate Limiting on Login Attempts')
async testRateLimitingOnLoginAttempts() {
  const email = 'test@example.com';
  let rateLimitedAt = 0;

  for (let i = 0; i < 15; i++) {
    const [response] = await this.authApi.login({
      email,
      password: `wrongpassword${i}`,
    });

    if (response.status === 429) {
      rateLimitedAt = i;
      break;
    }
    assert.equal(response.status, 401, `Attempt ${i + 1} should fail with 401`);
  }

  assert.ok(
    rateLimitedAt > 0 && rateLimitedAt <= 10,
    'Rate limiting should kick in after 5–10 attempts'
  );
}

@atc('SEC-004b: Verify CSRF Token Protection')
async testCSRFTokenValidationOnStateChangeRequest() {
  // Fetch form with CSRF token
  const [, html] = await this.transferApi.raw_fetch('/transfer', {
    method: 'GET',
  });
  const csrfMatch = html.match(/csrf_token["\']?\s*[:=]\s*["\']([^"\']+)/);
  const validToken = csrfMatch ? csrfMatch[1] : null;

  // Test 1: Valid CSRF token should succeed
  const [response1] = await this.transferApi.transfer({
    amount: 100,
    csrf_token: validToken,
  });
  assert.equal(response1.status, 200, 'Transfer with valid CSRF token succeeds');

  // Test 2: Missing CSRF token should fail
  const [response2] = await this.transferApi.raw_fetch('/api/transfer', {
    method: 'POST',
    body: JSON.stringify({ amount: 100 }),
  });
  assert.equal(
    response2.status,
    403,
    'Transfer without CSRF token must fail with 403'
  );
}
```

---

## A05:2021 – Security Misconfiguration

### Vulnerability Description

Security misconfiguration includes missing or improper application hardening, default credentials left enabled, unnecessary services exposed, unpatched systems, overly permissive file permissions, and exposing sensitive information in headers or error messages.

### Attack Patterns

1. **Default Credentials**: Admin accounts with default passwords (admin/admin)
2. **Exposed Debug Mode**: Debug information in error messages; stack traces leaked
3. **Unnecessary Services**: FTP, Telnet, SSH exposed on application port
4. **Directory Listing**: `/uploads` directory allows directory browsing
5. **Overly Permissive CORS**: `Access-Control-Allow-Origin: *`
6. **Exposed .git Folder**: `.git` directory accessible via web
7. **Unnecessary HTTP Methods**: DELETE, PUT allowed on all endpoints

### Test Case Patterns

#### Pattern 1: Missing Security Headers

**Test Name**: `testSecurityHeadersPresent()`

**Steps**:
1. Make any API request
2. Inspect response headers for security headers

**Assertions**:
- ✅ PASS: Headers present:
  - `X-Frame-Options: DENY` (prevent clickjacking)
  - `X-Content-Type-Options: nosniff` (prevent MIME sniffing)
  - `Content-Security-Policy: ...` (prevent XSS)
  - `Strict-Transport-Security: ...` (enforce HTTPS)
- ❌ FAIL: Any security header is missing

#### Pattern 2: Verbose Error Messages (Information Disclosure)

**Test Name**: `testErrorMessagesNotDisclosingSensitiveInfo()`

**Steps**:
1. Send invalid API request (e.g., malformed JSON)
2. Inspect error response for sensitive information

**Assertions**:
- ✅ PASS: Error message is generic: `"Invalid request"`
- ✅ PASS: No stack trace, no database names, no file paths
- ❌ FAIL: Error includes stack trace: `"SyntaxError at /app/handlers/user.js:42"`
- ❌ FAIL: Database connection string is exposed: `"Error: Connection to mysql://..."`

#### Pattern 3: Directory Listing Enabled

**Test Name**: `testDirectoryListingDisabled()`

**Steps**:
1. Navigate to `/uploads` or `/public`
2. Verify directory listing is not returned

**Assertions**:
- ✅ PASS: 403 Forbidden or 404 Not Found
- ❌ FAIL: Directory listing HTML returned with file list

#### Pattern 4: Overly Permissive CORS

**Test Name**: `testCORSNotPermitAllOrigins()`

**Steps**:
1. Send request from attacker origin: `Origin: https://attacker.com`
2. Inspect `Access-Control-Allow-Origin` header

**Assertions**:
- ✅ PASS: Header is missing OR set to specific whitelist, not `*`
- ❌ FAIL: Header is `Access-Control-Allow-Origin: *` (allows any origin)

### KATA @atc Code Pattern

```typescript
@atc('SEC-005: Verify Security Headers are Present')
async testSecurityHeadersPresent() {
  const [response] = await this.apiBase.apiGET('/api/users');

  const requiredHeaders = {
    'x-frame-options': ['DENY', 'SAMEORIGIN'],
    'x-content-type-options': ['nosniff'],
    'content-security-policy': [/default-src/],
    'strict-transport-security': [/max-age/],
  };

  for (const [header, expectedValues] of Object.entries(requiredHeaders)) {
    const value = response.headers[header];
    assert.ok(
      value && expectedValues.some(v => new RegExp(v).test(String(value))),
      `Security header '${header}' must be present and correct`
    );
  }
}

@atc('SEC-005b: Error Messages Must Not Expose Sensitive Info')
async testErrorMessagesNotDisclosingSensitiveInfo() {
  const [response, body] = await this.apiBase.raw_fetch('/api/invalid', {
    method: 'POST',
    body: 'not-json',
  });

  assert.equal(response.status, 400, 'Invalid input should return 400');
  
  // Verify no stack trace, paths, or DB info in error
  assert.notInclude(body, 'at /app/', 'No file paths in error');
  assert.notInclude(body, 'mysql://', 'No database URLs in error');
  assert.notInclude(body, 'SyntaxError', 'No JavaScript errors in error');
}
```

---

## A06:2021 – Vulnerable and Outdated Components

### Vulnerability Description

Libraries, frameworks, plugins, modules, and other components run with the same privileges as the application. Using components with known vulnerabilities can lead to serious application compromise.

### Attack Patterns

1. **Outdated Framework**: Using Express 3.x (deprecated) with known RCE
2. **Vulnerable Dependency**: Package with CVE (e.g., lodash < 4.17.21)
3. **Abandoned Library**: Library no longer maintained; security patches not released
4. **Unpatched System Libraries**: OpenSSL, libc with known vulnerabilities

### Test Case Patterns

#### Pattern 1: No Obvious Known Vulnerabilities

**Test Name**: `testNoDependenciesWithKnownVulnerabilities()` (CI-based, not ATC-style)

**Steps**:
1. Run `npm audit` or `bun run check` in CI pipeline
2. Verify no high/critical vulnerabilities are reported

**Assertions**:
- ✅ PASS: Audit reports 0 high/critical vulnerabilities
- ✅ PASS: All dependencies are up-to-date
- ❌ FAIL: Audit reports 1+ high/critical vulnerabilities

#### Pattern 2: Framework Version is Supported

**Test Name**: `testFrameworkVersionIsSupported()`

**Steps**:
1. Check `package.json` for framework version (e.g., `"express": "4.18.2"`)
2. Verify version is within LTS or supported range

**Assertions**:
- ✅ PASS: Framework version is current or LTS
- ❌ FAIL: Framework version is deprecated or EOL

---

## A07:2021 – Authentication Failures

### Vulnerability Description

Attacks on authentication can take many forms: credential stuffing, weak passwords, broken session management, weak multi-factor authentication, and logic flaws in authentication flows.

### Attack Patterns

1. **Credential Stuffing**: Testing common username/password combinations
2. **Weak Session Tokens**: Predictable or non-random session IDs
3. **Session Fixation**: Attacker sets victim's session ID; victim uses that ID
4. **Expired Token Accepted**: Old or expired tokens still work
5. **Multi-Step Auth Bypass**: Skipping the second factor
6. **Password Reset Flaw**: Attacker can reset another user's password

### Test Case Patterns

#### Pattern 1: Weak Session Token (Predictable)

**Test Name**: `testSessionTokenIsUnpredictable()`

**Steps**:
1. Create 5 user accounts and log in to each
2. Collect the session tokens
3. Analyze tokens for patterns (incrementing, predictable structure)
4. Verify tokens are random and non-guessable

**Assertions**:
- ✅ PASS: Tokens are cryptographically random, long, and non-sequential
- ✅ PASS: No user can guess another user's session token
- ❌ FAIL: Tokens are sequential or follow a pattern (e.g., 1000, 1001, 1002)

#### Pattern 2: Expired Token Rejected

**Test Name**: `testExpiredTokenIsRejected()`

**Steps**:
1. Obtain a valid JWT token; note the `exp` (expiration) claim
2. Wait for token to expire (or manually set expiration to past date in test)
3. Attempt API call with expired token
4. Verify request is rejected

**Assertions**:
- ✅ PASS: Expired token returns 401 Unauthorized
- ✅ PASS: Error message indicates token expired
- ❌ FAIL: Expired token accepted; API responds with 200

#### Pattern 3: Multi-Factor Authentication Cannot Be Bypassed

**Test Name**: `testMultiFactorAuthenticationCannotBypass()`

**Steps**:
1. Authenticate with username/password (first factor)
2. Do not provide second factor (e.g., 2FA code from SMS)
3. Attempt to use the partial/temporary token to access protected resources

**Assertions**:
- ✅ PASS: Protected resource returns 401 Unauthorized
- ✅ PASS: Error indicates second factor required
- ❌ FAIL: Resource accessed without providing 2FA code

### KATA @atc Code Pattern

```typescript
@atc('SEC-007: Verify Session Tokens are Cryptographically Secure')
async testSessionTokenIsUnpredictable() {
  const tokens: string[] = [];

  // Create and login 5 users
  for (let i = 0; i < 5; i++) {
    const [, user] = await this.usersApi.createUser({
      email: `testuser${i}@example.com`,
      password: 'Password123!',
    });

    const [, loginResponse] = await this.authApi.login({
      email: user.email,
      password: 'Password123!',
    });

    tokens.push(loginResponse.token);
  }

  // Verify tokens are sufficiently different (not sequential or predictable)
  const tokenLengths = tokens.map(t => t.length);
  assert.ok(
    Math.min(...tokenLengths) > 32,
    'Session tokens should be at least 32 characters'
  );

  // Check for uniqueness and randomness
  const uniqueTokens = new Set(tokens);
  assert.equal(
    uniqueTokens.size,
    5,
    'All session tokens must be unique (no collisions)'
  );

  // Verify no sequential or predictable pattern
  tokens.forEach((token, i) => {
    if (i > 0) {
      const prevToken = tokens[i - 1];
      assert.notEqual(token, prevToken, `Token ${i} should not equal token ${i - 1}`);
    }
  });
}

@atc('SEC-007b: Verify Expired Tokens are Rejected')
async testExpiredTokenIsRejected() {
  // Create a token that expires in 1 second
  const [, loginResponse] = await this.authApi.loginWithExpiration({
    email: 'test@example.com',
    password: 'Password123!',
    expiresIn: '1s', // for testing
  });

  // Wait for expiration
  await new Promise(resolve => setTimeout(resolve, 2000));

  // Attempt to use expired token
  const [response] = await this.apiBase.apiGET('/api/users', {
    headers: {
      Authorization: `Bearer ${loginResponse.token}`,
    },
  });

  assert.equal(response.status, 401, 'Expired token should be rejected with 401');
}
```

---

## A08:2021 – Software and Data Integrity Failures

### Vulnerability Description

Software and data integrity failures relate to assumptions about software updates, CI/CD pipeline, and artifact authenticity. Exploits can include insecure deserialization, unsigned updates, compromised dependencies, and unverified artifact sources.

### Attack Patterns

1. **Insecure Deserialization**: Attacker provides serialized object that executes code
2. **Unsigned Code Updates**: Malicious code injected into updates
3. **Compromised Package Repository**: Attacker uploads malicious version to npm/PyPI
4. **Tampering with Configuration**: Config file modified without detection

### Test Case Patterns

#### Pattern 1: Serialization Is Safe (No Arbitrary Code Execution)

**Test Name**: `testDeserializationDoesNotExecuteCode()`

**Steps**:
1. Attempt to deserialize a malicious payload (e.g., Python pickle, Java serialization)
2. Verify no code execution occurs

**Assertions**:
- ✅ PASS: Payload is deserialized safely; no code executed
- ✅ PASS: Use JSON (not pickle, not Java serialization) for data transfer
- ❌ FAIL: Malicious code is executed during deserialization

#### Pattern 2: Package.json Integrity (Lockfile)

**Test Name**: `testPackageLockfileIsValidated()` (CI-based)

**Steps**:
1. Verify `package-lock.json` or `yarn.lock` exists
2. Run `npm ci` (not `npm install`); verify exact versions are installed
3. Verify no dependency version drift

**Assertions**:
- ✅ PASS: Lockfile is present and enforced in CI
- ✅ PASS: Dependency versions match lockfile exactly
- ❌ FAIL: Lockfile missing; `npm install` allows version drift

---

## A09:2021 – Logging & Monitoring Failures

### Vulnerability Description

Logging and monitoring is the last line of defense. If you cannot detect that an attack is happening, you cannot respond. Missing, insufficient, or ineffective logging makes forensics, incident detection, and real-time alerting impossible.

### Attack Patterns

1. **No Audit Trail**: User actions are not logged
2. **Sensitive Data in Logs**: Passwords, tokens, PII are logged
3. **No Monitoring**: No alerts on suspicious activity (failed logins, privilege escalation)
4. **Log Tampering**: Attacker deletes or modifies logs to cover tracks
5. **No Centralized Logging**: Logs stored only locally and can be accessed by attacker

### Test Case Patterns

#### Pattern 1: Failed Login Attempts Are Logged

**Test Name**: `testFailedLoginAttemptsAreLogged()`

**Steps**:
1. Attempt login with invalid credentials 3 times
2. Check application logs for evidence of failed attempts
3. Verify entry includes timestamp, username, and outcome

**Assertions**:
- ✅ PASS: Each failed attempt is logged
- ✅ PASS: Log includes email, timestamp, and "login_failed" event
- ❌ FAIL: No log entry for failed login attempts

#### Pattern 2: Sensitive Data Is Not Logged

**Test Name**: `testSensitiveDataIsNotLogged()`

**Steps**:
1. Make API call with sensitive data (e.g., `Authorization: Bearer token_xyz`)
2. Inspect logs for the full token value

**Assertions**:
- ✅ PASS: Logs contain `Authorization: Bearer ****` or omit the value
- ❌ FAIL: Full token is logged: `Authorization: Bearer token_xyz`

#### Pattern 3: Privilege Changes Are Logged

**Test Name**: `testPrivilegeChangeIsLogged()`

**Steps**:
1. Admin user grants a standard user admin privileges
2. Check logs for privilege escalation event
3. Verify log includes who made the change, when, and what changed

**Assertions**:
- ✅ PASS: Log entry: `"user:privilege_changed event={"user":"john","old_role":"user","new_role":"admin"}"`
- ❌ FAIL: No log entry for privilege change

### KATA @atc Code Pattern

```typescript
@atc('SEC-009: Verify Failed Login Attempts are Logged')
async testFailedLoginAttemptsAreLogged() {
  const email = 'test@example.com';

  // Attempt 3 failed logins
  for (let i = 0; i < 3; i++) {
    await this.authApi.login({
      email,
      password: `wrongpassword${i}`,
    });
  }

  // Check logs
  const [, logs] = await this.logsApi.getLogs({
    event: 'login_failed',
    email,
  });

  assert.equal(logs.length, 3, '3 failed login attempts should be logged');
  logs.forEach(log => {
    assert.equal(log.event, 'login_failed');
    assert.equal(log.user_email, email);
    assert.ok(log.timestamp);
  });
}
```

---

## A10:2021 – Server-Side Request Forgery (SSRF)

### Vulnerability Description

SSRF occurs when a web application fetches a remote resource without properly validating the user-supplied URL. This allows an attacker to cause the server to make arbitrary requests to internal or external systems.

### Attack Patterns

1. **Internal Service Access**: Attacker makes server access internal APIs (localhost:8000)
2. **Cloud MetSystemta Access**: Attacker fetches AWS credentials via `http://169.254.169.254`
3. **Port Scanning**: Attacker makes server scan internal network
4. **File Access**: Attacker uses `file://` protocol to read local files

### Test Case Patterns

#### Pattern 1: SSRF via Image URL Parameter

**Test Name**: `testSSRFViaImageUrlParameter()`

**Steps**:
1. Call endpoint that downloads image from URL: `POST /api/users/avatar?image_url=http://localhost:8000/admin`
2. Verify server does not fetch from localhost
3. Verify server rejects URLs pointing to private IP ranges

**Assertions**:
- ✅ PASS: Request rejected; error message indicates invalid URL
- ✅ PASS: Localhost URLs (127.0.0.1, ::1) are blocked
- ✅ PASS: Private IPs (10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16) are blocked
- ❌ FAIL: Server fetches from localhost; internal API is accessible

#### Pattern 2: SSRF via XML External Entity (XXE)

**Test Name**: `testXXEDoesNotAllowExternalEntities()`

**Steps**:
1. POST XML with external entity: `<!ENTITY xxe SYSTEM "file:///etc/passwd">`
2. Verify XML parser rejects external entities
3. Verify local files are not exposed

**Assertions**:
- ✅ PASS: XML parser rejects the entity; request fails safely
- ✅ PASS: No file contents in response
- ❌ FAIL: /etc/passwd contents are returned

### KATA @atc Code Pattern

```typescript
@atc('SEC-010: Prevent SSRF via Image URL Parameter')
async testSSRFViaImageUrlParameter() {
  // Attempt to fetch internal service
  const [response, body] = await this.usersApi.raw_fetch(
    '/api/users/avatar?image_url=http://localhost:8000/admin'
  );

  // ASSERTION: Must reject localhost URLs
  assert.equal(
    response.status,
    400,
    'Request with localhost URL should be rejected'
  );
  assert.include(
    body.error || body.message,
    'Invalid URL',
    'Error should indicate URL validation failure'
  );

  // Test private IP ranges
  const privateUrls = [
    'http://127.0.0.1:8000/admin',
    'http://10.0.0.1/internal',
    'http://192.168.1.1/router',
    'http://172.16.0.1/database',
  ];

  for (const url of privateUrls) {
    const [resp] = await this.usersApi.raw_fetch(
      `/api/users/avatar?image_url=${encodeURIComponent(url)}`
    );
    assert.equal(
      resp.status,
      400,
      `Private IP ${url} should be rejected`
    );
  }
}
```

---

## Additional Security Topics

### Authentication Testing

#### Session Fixation

**Test Name**: `testSessionFixationAttack()`

**Attack**: Attacker sets victim's session ID to a known value; victim logs in; attacker uses the same session.

**Assertions**:
- ✅ PASS: Session ID changes after login
- ❌ FAIL: Session ID remains same before/after login

#### Brute Force Protection

**Test Name**: `testAccountLockoutAndRateLimiting()`

**Assertions**:
- ✅ PASS: After N failed attempts, account locked or 429 rate limit
- ❌ FAIL: Unlimited login attempts allowed

### Authorization Testing

#### Horizontal Privilege Escalation

**Test Name**: `testHorizontalPrivilegeEscalation()`

**Assertions**:
- ✅ PASS: User cannot access peer's data
- ❌ FAIL: User can modify another user's profile

#### Vertical Privilege Escalation

**Test Name**: `testVerticalPrivilegeEscalation()`

**Assertions**:
- ✅ PASS: Low-privilege user cannot perform admin actions
- ❌ FAIL: JWT role modification allows admin access

### Data Protection

#### Encryption at Rest

**Test Name**: `testSensitiveDataEncryptedAtRest()`

**Assertions**:
- ✅ PASS: Sensitive data (SSN, credit card) stored encrypted
- ❌ FAIL: Sensitive data stored in plaintext

#### Encryption in Transit

**Test Name**: `testEncryptionInTransit()`

**Assertions**:
- ✅ PASS: All APIs use HTTPS (TLS 1.2+)
- ❌ FAIL: APIs accept HTTP; data transmitted unencrypted

### Input Validation

#### Boundary Testing

**Test Name**: `testInputValidationBoundaries()`

**Steps**:
1. Test maximum length: 10000 character string in name field
2. Test minimum length: empty string
3. Test invalid characters: `<script>alert('xss')</script>`
4. Test null bytes: `user\x00name`

**Assertions**:
- ✅ PASS: Inputs validated; invalid/oversized inputs rejected
- ❌ FAIL: Arbitrary input accepted without validation

---

## Test Manifest Integration

When adding security tests to KATA, register them in `.kata-manifest.json`:

```json
{
  "components": [
    {
      "name": "SecurityTestingPages",
      "type": "pages",
      "components": [
        {
          "name": "AccessControlPage",
          "description": "Tests for A01 (Broken Access Control)"
        },
        {
          "name": "AuthenticationPage",
          "description": "Tests for A07 (Authentication Failures)"
        }
      ]
    }
  ],
  "testCases": [
    {
      "id": "SEC-001",
      "title": "Prevent Direct Object Reference (IDOR)",
      "tags": ["security", "owasp-a01", "access-control"]
    }
  ]
}
```

---

## References

- [OWASP Top 10 (2021)](https://owasp.org/Top10/)
- [OWASP Testing Guide](https://owasp.org/www-project-web-security-testing-guide/)
- [CT-SEC Compliance Framework](https://example.com/ct-sec)
- [CWE/SANS Top 25](https://cwe.mitre.org/top25/)

---

**Last Updated**: 2025-02-01  
**Related Skills**: `/test-automation`, `/qa-core`  
**Related Patterns**: `automation-standards.md`, `e2e-patterns.md`, `api-patterns.md`
