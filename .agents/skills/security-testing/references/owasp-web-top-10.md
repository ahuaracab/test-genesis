# OWASP Top 10 2021 — Web Security Testing Mapping

Testing patterns and vulnerability classes for OWASP Top 10 2021 (web applications).

Ref: https://owasp.org/Top10/

---

## A01: Broken Access Control

**Definition**: Users can act outside their intended permissions. Includes horizontal (user-to-user), vertical (user-to-admin), and context-switching access bypass.

**Risk**: Unauthorized data access, privilege escalation, data theft, compliance violation.

### Vulnerability Examples

- **IDOR** (Indirect Object References): `/api/users/2/profile` accessible by user_id 1
- **Horizontal escalation**: Employee sees peer's salary
- **Vertical escalation**: User accesses admin panel
- **Privilege confusion**: Guest user performs member-only actions
- **Missing access control**: Resource with no auth check
- **Path traversal**: `/download?file=../../../etc/passwd`
- **Mass assignment**: `POST /user {admin: true}` sets admin flag

### Test Patterns

**Pattern 1: IDOR via Numeric ID**
```
1. Create user1 account, retrieve session token
2. Fetch own profile: GET /users/1/profile → 200 OK
3. Manually increment ID: GET /users/2/profile → should be 403/401
4. Verify cross-user access blocked
```

**Pattern 2: Horizontal Privilege Escalation**
```
1. Create user1 (regular) and user2 (admin)
2. Login as user1
3. Try to access admin endpoints: GET /admin/users → should be 403
4. Try to modify another user's data: PATCH /users/2 → should be 403
```

**Pattern 3: Privilege Confusion (Role Bypass)**
```
1. Create user account
2. Modify JWT claims manually (if no signature validation): { "role": "admin" }
3. Send modified token → should fail
4. Verify signature validation active
```

**Pattern 4: Missing ACL on Resource**
```
1. Create resource (e.g., file upload)
2. Obtain direct URL: /files/abc123.pdf
3. Logout or switch to another user
4. Try to access URL → should be 403/401
```

---

## A02: Cryptographic Failures

**Definition**: Sensitive data exposed due to weak/missing encryption, hardcoded secrets, or broken crypto implementations.

**Risk**: PII leakage, credential theft, financial data exposure, compliance breach (PCI-DSS, HIPAA).

### Vulnerability Examples

- **Plaintext transmission**: HTTP instead of HTTPS
- **Weak encryption**: DES, MD5, SHA1 for hashing
- **Hardcoded secrets**: API keys in source code, config files
- **Missing encryption**: Passwords stored as plaintext in database
- **Exposed secrets**: Credentials in logs, error messages, version control
- **Weak key derivation**: Single iteration PBKDF2, no salt

### Test Patterns

**Pattern 1: Unencrypted Transmission**
```
1. Capture network traffic (proxy or wireshark)
2. Login via HTTP (if allowed)
3. Verify credentials sent in plaintext → FAIL
4. Verify HTTPS enforced → should redirect HTTP → HTTPS
```

**Pattern 2: Weak Password Hashing**
```
1. Create user account
2. Retrieve password hash from database (if DB accessible)
3. Check hash algorithm: MD5/SHA1 → FAIL; bcrypt/argon2 → PASS
4. Test rainbow table attack on weak hash
```

**Pattern 3: Hardcoded API Keys**
```
1. Decompile client-side code or inspect network requests
2. Search for hardcoded API keys, DB credentials
3. Try to reverse hardcoded secrets → should be none
4. Verify secrets in .env files excluded from repo
```

**Pattern 4: Exposed Secrets in Error Messages**
```
1. Trigger error conditions (SQL error, DB error)
2. Verify error messages don't leak DB connection strings, API keys
3. Attempt to extract secrets from error stack traces → should fail
```

---

## A03: Injection

**Definition**: Untrusted data interpreted as code/command, leading to execution of unintended operations.

**Risk**: Data breach, authentication bypass, remote code execution, system compromise.

### Vulnerability Examples

- **SQL injection**: `' OR '1'='1`
- **NoSQL injection**: `{"$ne": null}`
- **OS command injection**: `; rm -rf /`
- **Template injection**: `{{7*7}}` rendered as 49
- **LDAP injection**: `*)(uid=*` in directory queries
- **XPath injection**: string(//user[username='admin' or '1'='1']/password)

### Test Patterns

**Pattern 1: SQL Injection**
```
1. Identify input fields connected to SQL (login, search, filters)
2. Test payloads:
   - ' OR '1'='1
   - '; DROP TABLE users; --
   - 1 UNION SELECT username, password FROM accounts --
3. Monitor database behavior (unexpected queries, data leaked)
4. Verify input sanitization: parameterized queries, no concatenation
```

**Pattern 2: NoSQL Injection**
```
1. Identify NoSQL inputs (JSON API parameters)
2. Test payloads:
   - {"$ne": null}
   - {"$gt": ""}
   - {"$regex": ".*"}
3. Verify output is not unintended data
4. Confirm query parameterization (no string concatenation)
```

**Pattern 3: OS Command Injection**
```
1. Find endpoints that execute system commands (file operations, image processing)
2. Test payloads:
   - ; ls -la
   - | cat /etc/passwd
   - && whoami
3. Verify no unintended command output
4. Confirm whitelist of allowed commands + input validation
```

**Pattern 4: Template Injection**
```
1. Identify template rendering (email, PDF generation)
2. Test payloads:
   - {{7*7}}
   - {{config}}
   - {%load_module%}
3. Verify template expressions not evaluated
4. Confirm template sandboxing active
```

---

## A04: Insecure Design

**Definition**: Missing threat model, insufficient control integration, or flawed security workflow architecture.

**Risk**: Security controls insufficient by design, attackers exploit workflow gaps.

### Vulnerability Examples

- **No rate limiting**: Brute-force attack succeeds
- **No account lockout**: Unlimited password attempts
- **No CSRF token**: Form hijacking via cross-site request
- **Missing input validation**: Malformed input accepted
- **No logging**: Attack undetected
- **Flawed recovery flow**: Account takeover via weak recovery

### Test Patterns

**Pattern 1: Missing Rate Limiting**
```
1. Attempt repeated login failures (e.g., 100+ attempts)
2. Verify account lockout or rate limiting → 429 Too Many Requests
3. If no limit → FAIL (can brute-force passwords)
4. Verify lockout duration reasonable (5-15 min)
```

**Pattern 2: CSRF Token Missing**
```
1. Inspect state-changing form (transfer money, change email)
2. Verify CSRF token in form
3. Craft request without token from attacker's site
4. Verify request rejected (403 Forbidden)
```

**Pattern 3: No Account Recovery Validation**
```
1. Initiate password reset for user A
2. Send recovery link to attacker email
3. Try to reset user B's password with same link type
4. Verify recovery bound to original user (token includes user_id, email)
```

---

## A05: Security Misconfiguration

**Definition**: Insecure default settings, incomplete setup, or unnecessary features enabled.

**Risk**: Unauthorized access, information disclosure, system compromise.

### Vulnerability Examples

- **Default credentials**: admin/admin still active
- **Debug mode enabled**: Stack traces leak internals
- **Directory listing enabled**: /uploads/ exposes file list
- **Unnecessary HTTP methods**: DELETE allowed without auth
- **CORS misconfiguration**: Access-Control-Allow-Origin: *
- **Missing security headers**: X-Frame-Options, CSP, HSTS absent

### Test Patterns

**Pattern 1: Default Credentials**
```
1. Attempt login with common defaults (admin/admin, admin/password)
2. Attempt to access admin panel
3. Verify defaults changed + documented
4. Scan for default accounts (postgres/postgres, mysql/mysql)
```

**Pattern 2: Directory Listing**
```
1. Request directory URLs: /uploads/, /files/, /public/
2. Verify response is 403 Forbidden (not 200 with file list)
3. Confirm individual files require authentication
```

**Pattern 3: Debug Mode Enabled**
```
1. Trigger error condition (invalid input)
2. Inspect error response for stack traces, internal paths
3. Verify debug mode disabled in production
4. Confirm error messages generic (no internals exposed)
```

**Pattern 4: CORS Misconfiguration**
```
1. Send cross-origin request with Origin header
2. Verify Access-Control-Allow-Origin set to specific domain (not *)
3. Verify credentials (cookies) sent only to same-origin
4. Confirm wildcard CORS disabled
```

---

## A06: Vulnerable & Outdated Components

**Definition**: Using libraries/frameworks with known vulnerabilities or without security patches.

**Risk**: Remote code execution, privilege escalation via known exploits.

### Vulnerability Examples

- **Unpatched framework**: Log4Shell, Spring4Shell
- **EOL library**: Struts 2 with known RCE
- **Transitive dependency**: Deep dependency tree with vulnerable version

### Test Patterns

**Pattern 1: Dependency Scanning**
```
1. Extract dependencies: npm list, pip freeze, mvn dependency:tree
2. Check CVE databases (NVD, Snyk, GitHub Security)
3. Verify all dependencies have patches available
4. Confirm CI pipeline runs dependency checks
```

**Pattern 2: Known Exploit Testing (if patch available)**
```
1. Identify unpatched version (e.g., Log4Shell in log4j 2.14.x)
2. Test if exploit succeeds (RCE via JNDI injection)
3. Patch and re-test → exploit should fail
```

---

## A07: Authentication Failures

**Definition**: Weak authentication mechanisms allowing attackers to compromise user accounts.

**Risk**: Account takeover, impersonation, unauthorized access.

### Vulnerability Examples

- **Weak password policy**: 3-character passwords allowed
- **Session fixation**: Attacker sets user's session ID
- **No MFA bypass tests**: MFA not required on sensitive operations
- **Credential stuffing**: Leaked password lists bypass checks
- **Weak recovery**: Account recovery via public knowledge (pet name)

### Test Patterns

**Pattern 1: Weak Password Policy**
```
1. Attempt to create account with weak passwords (a, 123, pass)
2. Verify minimum length (≥8 chars), complexity (upper, lower, digit, special)
3. Test common passwords (password, admin, qwerty) → should be rejected
4. Verify zxcvbn score ≥ 2
```

**Pattern 2: Session Fixation**
```
1. Generate session token (or use attacker-known token)
2. Attempt to login → verify new session token issued
3. Verify old token invalidated
4. Confirm session not fixed to attacker's value
```

**Pattern 3: MFA Bypass**
```
1. Enable MFA on account
2. Attempt to skip MFA during login → should fail
3. Attempt to reuse old MFA code → should fail
4. Test MFA bypass via API (if different from web)
```

---

## A08: Data Integrity Failures

**Definition**: Insecure data modification or processing, allowing integrity compromise.

**Risk**: Data tampering, unauthorized state changes, CI/CD pipeline compromise.

### Vulnerability Examples

- **Unsigned JWT**: Attacker modifies token without signature check
- **Insecure deserialization**: Arbitrary object instantiation via pickle/Java deserialization
- **Missing Content-Security-Policy**: XSS payload modifies page behavior
- **CI/CD pipeline bypass**: Attacker merges code without review

### Test Patterns

**Pattern 1: JWT Signature Bypass**
```
1. Capture JWT token
2. Decode and modify payload (e.g., user_id: 1 → 2)
3. Re-encode without signature
4. Send modified token → should be rejected (401 Unauthorized)
5. Verify algorithm not 'none' or symmetric key not exposed
```

**Pattern 2: Insecure Deserialization**
```
1. Identify deserialization points (session storage, RPC, message queues)
2. Craft malicious serialized object (Java gadget chain, Python pickle)
3. Attempt to execute arbitrary code
4. Verify no unsafe deserialization (use JSON, not pickle/Java)
```

---

## A09: Logging & Monitoring Failures

**Definition**: Missing or insufficient logging/monitoring allowing attacks to go undetected.

**Risk**: Attackers operate undetected, incident response delayed, compliance failure.

### Vulnerability Examples

- **Missing audit logs**: Failed logins not logged
- **Insufficient detail**: Log doesn't capture who did what
- **Log tampering**: Attacker deletes audit trail
- **No alerting**: Anomalies not detected

### Test Patterns

**Pattern 1: Audit Log Coverage**
```
1. Perform sensitive operations (login, data access, admin actions)
2. Query audit logs → verify all actions recorded
3. Verify logs include: timestamp, user, action, resource, result
4. Test log retention policy (≥1 year for sensitive data)
```

**Pattern 2: Failed Login Logging**
```
1. Attempt login with wrong password (10+ times)
2. Query audit logs → verify all failures recorded
3. Verify log shows attack pattern (multiple failures from same IP)
4. Confirm alerting triggered (email/Slack notification to admins)
```

---

## A10: Server-Side Request Forgery (SSRF)

**Definition**: Application fetches remote resource without validating URL, allowing internal network access.

**Risk**: Cloud metSystemta leakage, internal port scanning, cache poisoning.

### Vulnerability Examples

- **URL redirect following**: Attacker sets redirect to internal URL
- **Cloud metSystemta leakage**: Request to http://169.254.169.254/latest/meta-data/iam/security-credentials/
- **Webhook SSRF**: Attacker sets webhook URL to internal service
- **Image proxy**: App fetches image from attacker-controlled URL

### Test Patterns

**Pattern 1: Internal URL Access**
```
1. Find feature that fetches URL (image proxy, webhook, link preview)
2. Supply internal URL: http://localhost:8080/admin
3. Verify request blocked or response sanitized
4. Test with various localhost formats: 127.0.0.1, 0.0.0.0, ::1
```

**Pattern 2: Cloud MetSystemta Leakage**
```
1. Find URL fetching feature
2. Request: http://169.254.169.254/latest/meta-data/
3. Verify request blocked (not forwarded to AWS/GCP/Azure metSystemta server)
4. Test with DNS rebinding: attacker.com → 169.254.169.254
```

**Pattern 3: Port Scanning**
```
1. Use URL fetcher to scan internal ports (localhost:22, :3306, :6379)
2. Measure response time or analyze error messages
3. Verify all ports respond identically (no port scanning possible)
```

---

## Test Organization in KATA

All A01-A10 tests organized under:
```
tests/security/web/
├── a01-broken-access-control.test.ts
├── a02-cryptographic-failures.test.ts
├── a03-injection.test.ts
├── a04-insecure-design.test.ts
├── a05-security-misconfiguration.test.ts
├── a06-vulnerable-outdated-components.test.ts
├── a07-authentication-failures.test.ts
├── a08-data-integrity-failures.test.ts
├── a09-logging-monitoring.test.ts
├── a10-ssrf.test.ts
└── fixtures/
    ├── payloads.ts
    ├── users.fixtures.ts
    └── sensitive-data.fixtures.ts
```

Each test file uses `@atc('SEC-WXX-NNN', ['aXX_vulnerability_name'])` decorator for traceability.

