# OWASP API Top 10 — API Security Testing Mapping

Testing patterns and vulnerability classes for OWASP API Top 10 (REST, GraphQL, gRPC, WebSocket).

Ref: https://owasp.org/www-project-api-security/

---

## API01: Broken Object Level Authorization (BOLA)

**Definition**: Access to objects (users, resources, data) not properly validated; attacker can access other users' objects via direct reference.

**Risk**: Data breach, privacy violation, unauthorized modification.

### Vulnerability Examples

- **IDOR via user_id**: GET /api/users/2/profile accessible by user_id 1
- **Direct object reference**: /api/accounts/abc123 accessible without account ownership check
- **Numeric ID enumeration**: Sequential IDs allow scanning all resources
- **UUIDs with weak randomness**: Attacker guesses valid UUIDs

### Test Patterns

**Pattern 1: IDOR via User Parameter**
```
1. Create user1 and user2 accounts
2. Login as user1, retrieve session token
3. Fetch own profile: GET /api/users/1/profile → 200 OK
4. Enumerate other user: GET /api/users/2/profile → should be 403/404
5. Verify each user can only access own data
```

**Pattern 2: Numeric ID Enumeration**
```
1. Identify resource with numeric ID: GET /api/orders/1001/details
2. Systematically increment: 1002, 1003, ... 2000
3. Count successful requests → if high, BOLA vulnerability
4. Verify access denied for non-owned resources
```

**Pattern 3: Object Reference via UUIDs**
```
1. Create resource as user1, note UUID (e.g., /api/files/a1b2c3d4-e5f6-7890-abcd)
2. Generate similar UUIDs via weak randomness
3. Test if attacker can guess valid UUIDs
4. Verify UUID not predictable (use cryptographically random UUIDs)
```

---

## API02: Broken Authentication

**Definition**: Weak or missing authentication mechanisms; attackers impersonate users or bypass auth entirely.

**Risk**: Account takeover, unauthorized access, API abuse.

### Vulnerability Examples

- **No API authentication**: Endpoint requires no token/API key
- **Hardcoded API keys**: Keys in client-side code
- **Token not validated**: Invalid signature accepted
- **Token expiry bypass**: Expired tokens still valid
- **JWT secret leaked**: Attacker signs own tokens

### Test Patterns

**Pattern 1: Unauthenticated Endpoint Access**
```
1. Identify API endpoint requiring authentication
2. Attempt request without Authorization header
3. Verify 401 Unauthorized returned (not 200)
4. Confirm no sensitive data leaked in unauthenticated response
```

**Pattern 2: Token Signature Bypass**
```
1. Capture JWT token from authenticated request
2. Decode and modify payload (user_id, role)
3. Re-encode with invalid/no signature
4. Send modified token → should be rejected (401)
5. Verify HS256 not used with default secret (use RS256)
```

**Pattern 3: Token Expiry Bypass**
```
1. Capture valid token with expiration timestamp
2. Wait until token expires (or set clock forward)
3. Retry request with expired token
4. Verify 401 Unauthorized (not 200)
5. Confirm token not extended without re-authentication
```

**Pattern 4: API Key Hardcoding**
```
1. Inspect client-side code (JavaScript, compiled binary)
2. Search for hardcoded API keys / credentials
3. Attempt to use key from different IP/user context
4. Verify API keys scoped to specific IP/user (not global)
```

---

## API03: Broken Object Property Level Authorization (BOPLA)

**Definition**: At least one property of an object is not properly authorized; attacker can read/modify unauthorized fields.

**Risk**: Data privacy violation, unauthorized modification, privilege escalation.

### Vulnerability Examples

- **Admin flag visible**: User can see `"admin": true` in profile
- **Salary field writable**: Employee can modify own salary via PATCH
- **PII fields exposed**: Email/phone visible in public API
- **Role modification**: User can set `role: admin` in PUT request

### Test Patterns

**Pattern 1: Property-Level Read Bypass**
```
1. Create user account
2. Fetch profile: GET /api/users/1
3. Inspect response for unauthorized properties:
   - admin: true/false
   - password_hash
   - salary
   - api_key
4. Verify sensitive properties omitted (or null if user not admin)
```

**Pattern 2: Property-Level Write Bypass**
```
1. Send PATCH to update own profile:
   PATCH /api/users/1 {"name": "Alice", "admin": true}
2. Verify admin property ignored (not set to true)
3. Try to modify read-only fields (created_at, id)
4. Verify read-only fields unchanged
```

**Pattern 3: Role Escalation via Property**
```
1. Login as regular user
2. Update profile with role property:
   PATCH /api/users/1 {"role": "admin"}
3. Verify role remains unchanged (not escalated)
4. Attempt admin operations → should fail (403)
```

---

## API04: Unrestricted Resource Consumption

**Definition**: Attacker overwhelms system by consuming excessive resources (requests, bandwidth, storage).

**Risk**: Denial of service, cost explosion, system crash.

### Vulnerability Examples

- **No rate limiting**: Unlimited API requests from single IP
- **Pagination bypass**: Fetch 1M records via large page size
- **File upload bombs**: 1GB file upload crashes storage
- **Batch operation abuse**: Delete 1M records in single batch request

### Test Patterns

**Pattern 1: Rate Limiting Bypass**
```
1. Send repeated requests rapidly (100+ per second)
2. Verify 429 Too Many Requests after threshold
3. Test from same IP: limited
4. Test from different IPs: should also be limited (global rate limit)
5. Verify rate limit headers present (X-RateLimit-Remaining)
```

**Pattern 2: Pagination Abuse**
```
1. Normal pagination: GET /api/users?page=1&limit=20 → 20 records
2. Large limit: GET /api/users?limit=1000000
3. Verify limit capped (max 100 or 1000)
4. Measure response time → should fail or timeout gracefully
```

**Pattern 3: File Upload Bomb**
```
1. Upload large file (1GB, 10GB)
2. Verify upload rejected (413 Payload Too Large)
3. Verify disk space quota enforced per user
4. Test concurrent uploads → verify cumulative quota enforced
```

**Pattern 4: Batch Operation Abuse**
```
1. Send batch request: DELETE /api/bulk {"ids": [1, 2, ..., 1000000]}
2. Verify batch size limited (max 1000 records)
3. Verify operation timeout (long-running batches timeout after 60s)
4. Test idempotency: retry same batch → not duplicated
```

---

## API05: Broken Function Level Authorization (BFLA)

**Definition**: Attacker performs functions allowed only for higher privilege roles (e.g., admin functions as guest).

**Risk**: Privilege escalation, unauthorized data modification, system compromise.

### Vulnerability Examples

- **Admin endpoint accessible**: GET /api/admin/users as regular user
- **Method override**: DELETE /api/users/1 when only GET allowed
- **HTTP verb confusion**: PUT allowed when only POST/GET defined
- **Hidden admin functions**: Undocumented /api/admin/delete_all endpoint

### Test Patterns

**Pattern 1: Admin Endpoint as Guest**
```
1. Identify admin endpoint: GET /api/admin/users
2. Attempt access as unauthenticated user → 401 Unauthorized
3. Attempt as regular user → 403 Forbidden
4. Attempt as admin user → 200 OK
5. Verify authorization checked before endpoint execution
```

**Pattern 2: HTTP Method Override**
```
1. Endpoint allows GET: GET /api/data/123 → 200 OK
2. Try POST, PUT, DELETE: POST /api/data/123 → should be 405 Method Not Allowed
3. Test X-HTTP-Method-Override header:
   POST /api/data/123 -H "X-HTTP-Method-Override: DELETE"
4. Verify method override disabled or verified
```

**Pattern 3: VERB Confusion (POST vs GET)**
```
1. Action allowed via POST: POST /api/submit {"action": "delete"}
2. Try via GET: GET /api/submit?action=delete
3. Verify state-changing operations not allowed via GET (idempotent)
4. Confirm only POST/PATCH/DELETE allow state changes
```

**Pattern 4: Undocumented Endpoints**
```
1. Fuzz API for hidden endpoints (common patterns: /admin, /debug, /internal)
2. Test hidden functions: /api/admin/truncate_database
3. Verify access denied
4. Scan for .well-known, openapi.json, swagger.json leaks
```

---

## API06: Unrestricted Access to Sensitive Business Logic

**Definition**: Attacker bypasses intended workflow restrictions or exploits timing/race conditions.

**Risk**: Business logic bypass, financial loss, data integrity violation.

### Vulnerability Examples

- **Workflow bypass**: Bypass order approval workflow
- **Race condition**: Process same order twice concurrently
- **Coupon abuse**: Apply same discount multiple times
- **Timezone trick**: Exploit date boundaries for double-booking

### Test Patterns

**Pattern 1: Workflow Bypass**
```
1. Normal workflow: Order → Approve → Ship → Deliver
2. Skip approval: POST /api/orders {"status": "approved"} directly
3. Verify status transitions validated (not client-set)
4. Verify approval gate enforced server-side
```

**Pattern 2: Race Condition**
```
1. Identify operation with limited resource (e.g., seat booking)
2. Send concurrent requests from multiple clients (same order, simultaneous)
3. Verify only 1 succeeds (idempotent)
4. Verify transaction isolation (database lock, optimistic lock)
```

**Pattern 3: Coupon/Discount Stacking**
```
1. Apply coupon to order: order_total = $100, discount = -$10 → $90
2. Apply same coupon again in same order → verify rejected
3. Try with different coupon instances → verify only 1 valid per order
```

**Pattern 4: Timezone Exploitation**
```
1. Identify time-based limit (e.g., daily withdrawal limit)
2. Exploit timezone offset: withdraw at 11:59 PM in one timezone, 12:01 AM in another
3. Verify limit enforced consistently (server timezone, not client)
```

---

## API07: Server-Side Request Forgery (SSRF)

**Definition**: API fetches remote resource without validating URL, allowing internal network access.

**Risk**: Internal service compromise, cloud metSystemta leakage, cache poisoning.

### Vulnerability Examples

- **Webhook SSRF**: Attacker sets webhook URL to internal service
- **Cloud metSystemta**: Request to http://169.254.169.254/latest/meta-data/
- **Internal service access**: Fetch http://internal-api.local:8080/admin
- **DNS rebinding**: attacker.com resolves to 127.0.0.1

### Test Patterns

**Pattern 1: Internal URL Access via Webhook**
```
1. Create webhook pointing to internal service: http://localhost:8080/internal
2. Trigger webhook → verify request blocked (not forwarded)
3. Test with 127.0.0.1, ::1, 0.0.0.0 variants
4. Verify whitelist of allowed domains enforced
```

**Pattern 2: Cloud MetSystemta Leakage**
```
1. Supply metSystemta URL to fetcher: http://169.254.169.254/latest/meta-data/
2. Verify request blocked
3. Test DNS rebinding: attacker.com → 169.254.169.254
4. Confirm metSystemta server not accessible via API
```

**Pattern 3: Port Scanning via Timing**
```
1. Use SSRF to scan internal ports (localhost:22, :3306, :6379)
2. Measure response time → open ports respond differently
3. Verify timing attack prevented (consistent response time)
```

---

## API08: Lack of Protection from Automated Attacks

**Definition**: Missing bot detection, rate limiting, or credential validation allowing automated abuse.

**Risk**: Credential stuffing, brute-force attacks, data scraping.

### Vulnerability Examples

- **No bot detection**: Attacker scrapes all data via scripted requests
- **Weak CAPTCHA**: Easy to bypass
- **Credential stuffing**: Leaked passwords tested against API
- **Account enumeration**: Attacker enumerates valid user IDs

### Test Patterns

**Pattern 1: Credential Stuffing**
```
1. Attempt login with leaked password database (e.g., rockyou.txt)
2. Verify rate limiting or lockout after N failures
3. Test account lockout duration (min 5 min)
4. Verify no account enumeration (same error for wrong username/password)
```

**Pattern 2: Data Scraping Protection**
```
1. Script repeated GET requests for all resources (pagination)
2. Verify rate limiting kicks in after threshold
3. Verify user-agent detection (common bot agents blocked)
4. Test bot detection: fail → HTTP 429 or CAPTCHA challenge
```

**Pattern 3: Account Enumeration**
```
1. Test login with non-existent user: response time, error message
2. Test login with existing user, wrong password: same response time/message?
3. Verify no timing difference (prevents enumeration)
4. Verify same error message for both cases
```

---

## API09: Improper Inventory Management

**Definition**: Undocumented, deprecated, or shadow APIs expose vulnerabilities; version/endpoint leakage.

**Risk**: Exploitation of forgotten endpoints, version-specific bypasses, private API access.

### Vulnerability Examples

- **Shadow API**: Hidden endpoint /api/v0/admin_bypass
- **Version leakage**: /api/v1 documented, /api/v0 undocumented but functional
- **Debug endpoint**: /api/debug/status leaks internals
- **OpenAPI exposure**: /api/openapi.json, /swagger.json accessible

### Test Patterns

**Pattern 1: API Versioning Bypass**
```
1. Document API: GET /api/v2/users
2. Try older versions: GET /api/v1/users, /api/v0/users
3. Test if old versions unpatched (missing BOLA fix)
4. Verify all versions removed or patched equally
```

**Pattern 2: OpenAPI/Swagger Exposure**
```
1. Attempt to fetch: GET /.well-known/openapi.json
2. Try: GET /api/openapi.json, /api/docs, /swagger.json
3. Verify public docs don't expose internal/admin endpoints
4. Confirm docs endpoint requires authentication
```

**Pattern 3: Debug Endpoint Discovery**
```
1. Fuzz common debug paths: /api/debug, /api/_internal, /api/__debug__
2. Test for status/health endpoints revealing system info
3. Verify internal endpoints not exposed
4. Scan for X-Debug-* response headers leaking info
```

---

## API10: Unsafe Consumption of APIs

**Definition**: Application fetches data from external APIs without validation; allows SSRF, XXE, insecure deserialization.

**Risk**: Injection via external API response, XXE via XML, remote code execution.

### Vulnerability Examples

- **XXE via external API**: XML response from external service contains XXE payload
- **Insecure deserialization**: Pickle/Java serialization from untrusted source
- **SSRF via API integration**: External API returns URL pointing to internal resource
- **Prototype pollution**: External JSON response pollutes application objects

### Test Patterns

**Pattern 1: XXE via External API Response**
```
1. Identify API that fetches/parses external XML
2. Control external service: inject XXE payload
   <!DOCTYPE foo [<!ENTITY xxe SYSTEM "file:///etc/passwd">]>
3. Verify response doesn't contain file contents
4. Confirm XML parsing uses secure parser (ENTITY expansion disabled)
```

**Pattern 2: Insecure Deserialization from API**
```
1. Identify API that deserializes external response (pickle, Java)
2. Craft malicious serialized object
3. Verify request rejected or sandboxed
4. Confirm use of JSON (safe) instead of pickle/Java (unsafe)
```

**Pattern 3: SSRF via External API Integration**
```
1. Integrate external service (e.g., payment processor)
2. If API returns URL (webhook, redirect), verify URL validated
3. Confirm URL not blindly followed to internal services
```

---

## Test Organization in KATA

All API01-API10 tests organized under:
```
tests/security/api/
├── api01-bola.test.ts
├── api02-broken-authentication.test.ts
├── api03-bopla.test.ts
├── api04-unrestricted-consumption.test.ts
├── api05-bfla.test.ts
├── api06-business-logic.test.ts
├── api07-ssrf.test.ts
├── api08-automated-attacks.test.ts
├── api09-inventory-management.test.ts
├── api10-unsafe-api-consumption.test.ts
└── fixtures/
    ├── auth-tokens.fixtures.ts
    ├── rate-limit-payloads.ts
    └── api-endpoints.fixtures.ts
```

Each test file uses `@atc('SEC-API0X-NNN', ['apiXX_vulnerability_name'])` decorator for traceability.

