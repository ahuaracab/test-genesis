# OWASP Top 10 2021 — Remediation & Defense-in-Depth Strategies

Fix patterns, code review checklists, and architectural defense strategies for each OWASP vulnerability.

---

## A01: Broken Access Control — Remediation

### Fix Pattern 1: Implement Centralized Authorization

**Problem**: Authorization checks scattered across codebase, inconsistent enforcement.

**Solution**: Centralized authorization middleware/decorator
```typescript
// WRONG: Authorization check in handler
@post('/users/:id/profile')
async updateProfile(req, res) {
  const userId = req.params.id;
  if (userId === req.user.id) { // ❌ Easy to bypass
    // update logic
  }
}

// RIGHT: Centralized authorization
@post('/users/:id/profile')
@authorize(['user:update_own_profile']) // ✅ Centralized
async updateProfile(req, res) {
  // Only users with 'user:update_own_profile' reach here
}
```

### Fix Pattern 2: IDOR Prevention

**Checklist**:
- ✓ Verify resource owner before exposing data
- ✓ Use UUIDs instead of sequential IDs (reduces enumeration)
- ✓ Check both resource ID and ownership: `WHERE id = ? AND owner_id = ?`
- ✓ Log all failed access attempts
- ✓ Test with multiple users

**Code Review Pattern**:
```typescript
// WRONG
GET /api/invoices/:invoiceId => returns all data
// Invoice 123 belongs to user A, but user B can fetch it

// RIGHT
GET /api/invoices/:invoiceId
  .then(invoice => {
    if (invoice.userId !== req.user.id) throw 403;
    return invoice;
  })
```

### Fix Pattern 3: Principle of Least Privilege

**Implementation**:
1. Default-deny all permissions
2. Explicitly grant minimum required
3. Regular access reviews

```yaml
# WRONG: User has broad admin role
user: alice
role: admin  # Can do everything

# RIGHT: User has specific permissions
user: alice
permissions:
  - resource: invoices
    actions: [read, update]  # Only read/update, not delete
  - resource: users
    actions: [read]  # Read-only, no write
```

---

## A02: Cryptographic Failures — Remediation

### Fix Pattern 1: Enforce HTTPS Everywhere

**Implementation**:
```
1. Redirect HTTP → HTTPS (301 permanent)
2. Set HSTS header: Strict-Transport-Security: max-age=31536000
3. Use HSTS preload list: https://hstspreload.org/
4. Disable fallback protocols (TLS 1.0, TLS 1.1)
```

**Code Review**:
- ✓ All authentication endpoints use HTTPS
- ✓ Set-Cookie includes Secure flag
- ✓ HSTS header present with reasonable max-age

### Fix Pattern 2: Strong Password Hashing

**Algorithm Requirements**:
- Use: bcrypt, scrypt, argon2 (NOT MD5, SHA1, SHA256)
- Minimum: bcrypt with cost ≥ 10

```typescript
// WRONG
const hash = md5(password);  // ❌ Cryptographically broken

// RIGHT
const hash = await bcrypt.hash(password, 10);  // ✅ bcrypt cost 10
// Cost 10 = ~100ms per hash (brute-force resistant)
```

### Fix Pattern 3: Secrets Management

**Best Practices**:
1. Store in environment variables, never in code
2. Rotate secrets regularly
3. Use secrets vault (AWS Secrets Manager, HashiCorp Vault)
4. Audit secret access
5. Revoke exposed secrets immediately

```typescript
// WRONG
const apiKey = 'sk-proj-abc123def456';  // ❌ Hardcoded

// RIGHT
const apiKey = process.env.API_KEY;  // ✅ Environment variable
// Deployed via secrets vault, not in Git
```

---

## A03: Injection — Remediation

### Fix Pattern 1: Parameterized Queries (Prepared Statements)

**SQL Injection Prevention**:
```typescript
// WRONG
const query = `SELECT * FROM users WHERE username = '${username}'`;
db.query(query);  // ❌ SQL injection risk

// RIGHT
const query = 'SELECT * FROM users WHERE username = ?';
db.query(query, [username]);  // ✅ Parameter binding
```

### Fix Pattern 2: Input Validation & Sanitization

**Validation Layer**:
1. Whitelist allowed characters/patterns
2. Validate type, length, format
3. Reject unexpected input

```typescript
// Username: alphanumeric + underscore, 3-32 chars
const usernameSchema = z.string()
  .min(3).max(32)
  .regex(/^[a-zA-Z0-9_]+$/);

const result = usernameSchema.safeParse(userInput);
if (!result.success) throw new ValidationError();
```

### Fix Pattern 3: Output Encoding

**Context-Aware Encoding**:
- HTML context: encode `<`, `>`, `"`, `'`, `&`
- JavaScript context: encode quotes, backslash
- URL context: percent-encode
- Always encode user input before output

---

## A04: Insecure Design — Remediation

### Fix Pattern 1: Rate Limiting & Account Lockout

**Implementation**:
```typescript
// Exponential backoff
const maxAttempts = 5;
const lockoutBase = 60; // seconds

attempts = 0;
for (let attempt = 1; attempt <= maxAttempts; attempt++) {
  if (attempt === maxAttempts) {
    lockoutDuration = lockoutBase * Math.pow(2, attempt - 1); // 960s = 16min
    accountLocked = true;
  }
}
```

### Fix Pattern 2: CSRF Token Implementation

**Stateless CSRF Tokens**:
1. Generate token per session
2. Include in state-changing forms
3. Validate on submission
4. Rotate token after logout

```html
<form method="POST" action="/transfer">
  <input type="hidden" name="_csrf" value="[random-token]">
  <!-- Token validated server-side before processing -->
</form>
```

### Fix Pattern 3: Secure State Machine Design

**Checkpoints**:
```
Valid Transitions:
- cart: [] → [add_item] → [checkout] → [payment] → [confirmation]
Invalid Transitions:
- checkout → confirmation (skipping payment) ❌ BLOCKED
- confirmation → payment (reverse state) ❌ BLOCKED
```

---

## A05: Security Misconfiguration — Remediation

### Fix Pattern 1: Disable Unnecessary Features

**Checklist**:
- ✓ Disable directory listing: `Options -Indexes`
- ✓ Disable unnecessary HTTP methods: `Allow: GET, POST`
- ✓ Disable debug mode in production
- ✓ Remove default accounts/credentials
- ✓ Hide version headers: `Server: [custom]`

### Fix Pattern 2: Security Headers

**Essential Headers**:
```
X-Frame-Options: DENY                           # Clickjacking
Content-Security-Policy: default-src 'self'     # XSS
X-Content-Type-Options: nosniff                 # MIME sniffing
Strict-Transport-Security: max-age=31536000     # HTTPS enforcement
X-XSS-Protection: 1; mode=block                 # XSS filter
Referrer-Policy: strict-origin-when-cross-origin
```

### Fix Pattern 3: CORS Configuration

```typescript
// WRONG
app.use(cors({ origin: '*' }));  // ❌ Accept all origins

// RIGHT
const allowedOrigins = ['https://trusted-domain.com'];
app.use(cors({
  origin: allowedOrigins,
  credentials: true,  // Send cookies only to same-origin
  methods: ['GET', 'POST', 'PUT'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
```

---

## A06: Vulnerable & Outdated Components

### Dependency Management Strategy

**Process**:
1. Regular scanning (dependency-check, Snyk, npm audit)
2. Prioritize critical/high severity updates
3. Test updates in staging before production
4. Automate: Dependabot, Renovate
5. Track EOL dates for frameworks/languages

**Code Review Checklist**:
- ✓ No known CVEs in dependencies
- ✓ Dependencies up-to-date (within 2 versions)
- ✓ Transitive dependencies scanned
- ✓ Major version updates assessed for breaking changes

---

## A07: Authentication Failures — Remediation

### Fix Pattern 1: Strong Password Policy

**Requirements**:
- Minimum 12 characters (or 8 with complexity)
- Upper + lower + digit + special character
- No dictionary words
- No previous passwords (history check)
- zxcvbn strength score ≥ 2

```typescript
const passwordPolicy = {
  minLength: 12,
  requireUppercase: true,
  requireDigit: true,
  requireSpecialChar: true,
  preventDictionary: true,
  zxcvbnScore: 2  // Moderate strength minimum
};
```

### Fix Pattern 2: Multi-Factor Authentication (MFA)

**Implementation Options**:
1. TOTP (Time-based OTP): Google Authenticator, Authy
2. WebAuthn: Hardware keys, biometrics
3. SMS OTP: Less secure but acceptable
4. Push notifications: User approves on phone

**Enforcement**:
- ✓ MFA required for all admin accounts
- ✓ MFA encouraged for regular users
- ✓ Backup codes for account recovery
- ✓ Re-authentication for sensitive operations

### Fix Pattern 3: Session Management

**Best Practices**:
- ✓ Generate new session ID after login (prevent fixation)
- ✓ Session timeout: 15-30 minutes
- ✓ Absolute timeout: 8 hours max
- ✓ Invalidate session on logout
- ✓ Secure cookie flags: HttpOnly, Secure, SameSite

```typescript
res.cookie('sessionId', token, {
  httpOnly: true,      // Prevent XSS access
  secure: true,        // HTTPS only
  sameSite: 'Strict',  // CSRF prevention
  maxAge: 900000       // 15 minutes
});
```

---

## A08: Data Integrity Failures — Remediation

### Fix Pattern 1: JWT Security

**Signing Algorithm**:
- Use RS256 (RSA) or ES256 (ECDSA), never HS256 unless key is secret
- Validate algorithm in header
- Reject 'none' algorithm

```typescript
// Verify JWT
const decoded = jwt.verify(token, publicKey, {
  algorithms: ['RS256'],  // ✅ Whitelist algorithm
  issuer: 'trusted-issuer',
  audience: 'api.app.com'
});
```

### Fix Pattern 2: Message Authentication

**Ensure Integrity**:
1. HMAC-SHA256 for message signing
2. Timestamp validation (prevent replay)
3. Increment sequence numbers

```typescript
const signature = crypto
  .createHmac('sha256', secretKey)
  .update(message + timestamp)
  .digest('hex');

// Verification
const isValid = crypto.timingSafeEqual(
  signature,
  expectedSignature
);
```

### Fix Pattern 3: Prevent Deserialization Attacks

**Safety Measures**:
- ✗ Avoid pickle, Java serialization on untrusted data
- ✓ Use JSON deserialization with validation
- ✓ Type checking on deserialized objects
- ✓ Use safe libraries (not custom unmarshaling)

---

## A09: Logging & Monitoring Failures — Remediation

### Fix Pattern 1: Comprehensive Audit Logging

**Events to Log**:
- Authentication: login success/failure, MFA events
- Authorization: permission checks, access denials
- Data access: PII reads, sensitive operations
- Administrative: user creation, role changes, config updates
- Security: failed validations, injection attempts

**Log Format**:
```json
{
  "timestamp": "2025-08-31T10:30:45Z",
  "event": "login_failure",
  "user": "alice",
  "ip": "192.168.1.100",
  "reason": "invalid_password",
  "attempt": 3,
  "device": "Chrome/Windows"
}
```

### Fix Pattern 2: Real-Time Alerting

**Alert Triggers**:
- ✓ Multiple failed logins (5+ in 10 min)
- ✓ Unusual access patterns (off-hours, new location)
- ✓ Privilege escalation attempts
- ✓ Bulk data access
- ✓ Configuration changes

**Response**:
- Alert to security team
- Require re-authentication for sensitive operations
- Consider account lockout

### Fix Pattern 3: Immutable Logs

**Implementation**:
- Append-only log storage
- Cryptographic signing of log entries
- Regular verification (integrity checks)
- Audit log retention ≥ 1 year

---

## A10: Server-Side Request Forgery (SSRF) — Remediation

### Fix Pattern 1: URL Whitelist Validation

**Implementation**:
```typescript
const trustedDomains = [
  'cdn.trusted-provider.com',
  'api.partner-service.com'
];

function validateURL(url: string): boolean {
  const parsed = new URL(url);
  
  // Reject internal networks
  if (parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1' ||
      parsed.hostname.match(/^192\.168\.|^10\.|^172\.1[6-9]\.|^172\.2[0-9]\.|^172\.3[01]\./) ||
      parsed.hostname === '169.254.169.254') {  // AWS metSystemta
    return false;
  }
  
  // Whitelist trusted domains
  return trustedDomains.some(domain => parsed.hostname.endsWith(domain));
}
```

### Fix Pattern 2: Disable Unnecessary Protocols

**Configuration**:
- ✗ Disable: file://, gopher://, ftp://, dict://, ldap://
- ✓ Allow: https:// only (for external fetches)
- ✓ Timeout: 5 seconds max (prevent hanging)

### Fix Pattern 3: Network Isolation

**Architecture**:
1. Application servers: restricted outbound access
2. Allowlist only necessary external services
3. Use web application firewall (WAF) rules
4. Monitor DNS queries for suspicious patterns
5. Implement egress filtering

---

## Defense-in-Depth Strategies

### Layer 1: Input Validation
- Type checking, length limits, pattern validation
- Reject before processing

### Layer 2: Authorization & Authentication
- Verify identity (authentication)
- Check permissions (authorization)
- Encrypt sensitive data in transit/at-rest

### Layer 3: Output Encoding
- Context-aware encoding (HTML, JS, URL)
- Escape special characters

### Layer 4: Logging & Monitoring
- Log security-relevant events
- Alert on suspicious patterns
- Regular log review

### Layer 5: Incident Response
- Incident response plan
- Regular drills/exercises
- Post-incident reviews

---

## Code Review Checklist — All Vulnerabilities

**Before every commit**:
- ✓ No hardcoded secrets/credentials
- ✓ Authorization check on all protected endpoints
- ✓ Input validation on all user inputs
- ✓ Output encoding on all user-controlled output
- ✓ HTTPS enforced, HSTS header present
- ✓ Strong password hashing (bcrypt/argon2)
- ✓ SQL/injection vulnerabilities tested
- ✓ CSRF token on state-changing operations
- ✓ Rate limiting/account lockout on auth endpoints
- ✓ Audit logging on sensitive operations
- ✓ Dependencies scanned for CVEs
- ✓ Error messages don't leak internals

---

## Testing Strategy

**Before production deployment**:
1. Unit tests: Individual security controls
2. Integration tests: End-to-end workflows
3. Security tests: OWASP patterns, injection, bypasses
4. Penetration testing: Third-party security assessment
5. Code review: Manual inspection by security-trained developer

**Ongoing**:
1. Static analysis (SAST): Source code scanning
2. Dynamic analysis (DAST): Runtime vulnerability detection
3. Dependency scanning: CVE checking
4. Log monitoring: Suspicious patterns
5. Incident response: Document lessons learned
