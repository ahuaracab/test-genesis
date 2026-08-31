# OWASP Mobile Top 10 — Mobile Security Testing Mapping

Testing patterns and vulnerability classes for OWASP Mobile Top 10 (iOS, Android, hybrid apps).

Ref: https://owasp.org/www-project-mobile-top-10/

---

## M1: Improper Platform Usage

**Definition**: Misuse of platform capabilities (permissions, APIs, intents) without proper validation or security checks.

**Risk**: Unauthorized access to device resources, privilege escalation, unintended API calls.

### Vulnerability Examples

- **Overly permissive permissions**: App requests READ_CONTACTS but never uses it
- **Jailbreak detection bypass**: App runs on jailbroken device
- **Intent hijacking**: Malicious app intercepts implicit intent
- **WebView misuse**: Unvalidated JavaScript injection via loadUrl()

### Test Patterns

**Pattern 1: Excessive Permissions**
```
1. Inspect AndroidManifest.xml or Info.plist
2. Verify each permission justified by feature
3. Remove unused permissions (CAMERA, MICROPHONE if unused)
4. At runtime, verify app requests permissions only when needed
```

**Pattern 2: Jailbreak/Root Detection Bypass**
```
1. Install app on jailbroken (iOS) or rooted (Android) device
2. Verify warning shown or app refuses to run
3. Test bypass via frida: Hook jailbreak detection → should fail
4. Confirm app disables sensitive features on jailbroken device
```

**Pattern 3: Implicit Intent Abuse**
```
1. App defines intent filter: android.intent.action.SEND
2. Attacker app sends SEND intent to same package
3. Verify only intended component receives intent (explicit intent used)
4. Test with malicious app in same ecosystem
```

**Pattern 4: WebView JavaScript Injection**
```
1. Identify WebView usage in app
2. Test loadUrl("javascript:alert(1)") injection
3. Verify loadUrl() never called with user input
4. Confirm JavaScript disabled or sandboxed (evaluateJavascript() safer)
```

---

## M2: Insecure Data Storage

**Definition**: Sensitive data stored in plaintext or weakly encrypted on device, accessible to other apps or via backup.

**Risk**: PII theft, credential exposure, compliance breach.

### Vulnerability Examples

- **Plaintext storage**: Passwords in SharedPreferences or NSUserDefaults
- **SQLite cleartext**: Database not encrypted; reSystemble via adb shell
- **App backup exposure**: CloudBackup enabled; attacker downloads from cloud
- **Cached data**: Temporary files with PII not wiped on logout

### Test Patterns

**Pattern 1: SharedPreferences/UserDefaults Inspection**
```
Android:
1. adb shell dumpsys |grep -i <package_name> → list data dirs
2. adb shell su -c 'cat /data/data/<package>/shared_prefs/*.xml'
3. Search for "password", "token", "secret" in plaintext
4. Verify sensitive data encrypted or uses EncryptedSharedPreferences

iOS:
1. Jailbreak device or simulator
2. Navigate to /Library/Preferences/<bundle_id>.plist
3. Check for plaintext credentials
4. Verify use of Keychain for sensitive data
```

**Pattern 2: SQLite Database Encryption**
```
1. Extract database: adb pull /data/data/<package>/databases/<db_name>.db
2. Open with sqlite3 tool
3. Query for plaintext PII/credentials
4. Verify database encrypted with SQLCipher (PRAGMA key='passphrase')
```

**Pattern 3: App Backup Exposure**
```
Android:
1. Check AndroidManifest.xml: android:allowBackup (should be false)
2. If true, attacker can: adb backup -apk -all -f backup.ab
3. Verify backups excluded for sensitive data

iOS:
1. Check iCloud backup setting: NSUbiquitousContainers in Info.plist
2. Verify sensitive data excluded from iCloud backup
```

**Pattern 4: Cache/Temp File Cleanup**
```
1. Login to app, capture sensitive data in memory
2. Logout and uninstall
3. Recover /cache/, /tmp/, or SharedPreferences
4. Verify no PII/tokens left behind
5. Confirm wipeOnLogout() called for sensitive fields
```

---

## M3: Insecure Communication

**Definition**: Data transmitted over unencrypted or weakly encrypted channels; vulnerable to man-in-the-middle attacks.

**Risk**: Data interception, credential theft, session hijacking.

### Vulnerability Examples

- **Unencrypted HTTP**: App communicates via HTTP (not HTTPS)
- **Self-signed cert acceptance**: SSLCertificateException ignored
- **Certificate pinning bypass**: Attacker uses different cert (not pinned)
- **Weak TLS version**: TLS 1.0/1.1 enabled (deprecated)

### Test Patterns

**Pattern 1: HTTP Traffic Detection**
```
1. Proxy app traffic via Burp Suite / Charles
2. Check for non-HTTPS requests: HTTP endpoints
3. Verify all sensitive endpoints use HTTPS
4. Test forced HTTPS redirect (HTTP → HTTPS)
```

**Pattern 2: Certificate Validation Bypass**
```
1. Set up Burp with self-signed certificate
2. Verify app rejects connection (certificate error)
3. Search code for: acceptAllSSLCertificates, setHostnameVerifier(new AllowAllHostnameVerifier())
4. Confirm proper certificate validation active
```

**Pattern 3: Certificate Pinning Verification**
```
1. Build Burp certificate into device trust store
2. Attempt MITM with Burp (valid cert, but not pinned)
3. Verify app rejects connection (pinning active)
4. Confirm pin includes backup pin (certificate rotation)
```

**Pattern 4: TLS Version & Cipher Strength**
```
1. Use testssl.sh or similar to scan backend
2. Verify TLS 1.2+ (not 1.0/1.1)
3. Verify strong ciphers (no RC4, DES, NULL ciphers)
4. Test app behavior with weak TLS → should fail
```

---

## M4: Insecure Authentication

**Definition**: Weak or missing authentication mechanisms; user identity not verified or session not properly managed.

**Risk**: Account takeover, unauthorized access, credential theft.

### Vulnerability Examples

- **Hardcoded credentials**: API key in app binary
- **Weak password policy**: 3-character passwords accepted
- **Biometric bypass**: Fingerprint check easily spoofed
- **Session fixation**: Attacker sets user's session token

### Test Patterns

**Pattern 1: Hardcoded Credentials**
```
1. Decompile app (Android: apktool, iOS: class-dump)
2. Search for hardcoded API keys, tokens, passwords
3. Use strings tool: strings app.apk | grep -i "api_key\|password\|token"
4. Verify no embedded secrets (use server-provided tokens)
```

**Pattern 2: Weak Password Policy**
```
1. Attempt registration with weak passwords (a, 123, pass)
2. Verify minimum length (≥8 chars)
3. Verify complexity required (upper, lower, digit, special)
4. Test password strength meter (zxcvbn score)
```

**Pattern 3: Biometric Spoofing**
```
1. Test fingerprint with spoofed fingerprint (3D-printed, lifted print)
2. Verify fingerprint alone not sufficient (combine with password)
3. Test biometric + server-side authentication required
4. Confirm FAILED biometric attempts don't grant access
```

**Pattern 4: Session Management**
```
1. Logout and monitor token handling
2. Verify old token invalidated on server
3. Test token reuse after logout → should fail (401)
4. Verify session timeout (30 min for sensitive, longer for public)
```

---

## M5: Insufficient Cryptography

**Definition**: Weak encryption algorithms, broken random number generation, or improper key management.

**Risk**: Cryptographic bypass, encrypted data decryption, replay attacks.

### Vulnerability Examples

- **Hardcoded encryption keys**: Key in app binary (reversible)
- **Weak RNG**: Predictable random numbers for tokens
- **Broken algorithm**: DES, MD5, SHA1 instead of AES-256, SHA-256
- **No encryption**: Sensitive data stored plaintext despite encryption claim

### Test Patterns

**Pattern 1: Encryption Key Discovery**
```
1. Decompile app binary
2. Search for: "SecretKeySpec", "cipher.init", "openssl"
3. Extract encryption key from code
4. Verify key not hardcoded (use key derivation from password/device ID)
```

**Pattern 2: RNG Predictability**
```
1. Capture random tokens generated (session ID, nonce)
2. Attempt to predict next token
3. Use entropy tools to verify randomness
4. Confirm SecureRandom used (not Math.random())
```

**Pattern 3: Weak Cryptographic Algorithm**
```
1. Inspect encryption usage: MD5, SHA1, DES
2. Verify use of strong algorithms: SHA-256+, AES-256
3. Test encrypted data: if easily decryptable → weak crypto
4. Confirm key derivation uses proper parameters (PBKDF2, argon2)
```

---

## M6: Inadequate Supply Chain Security

**Definition**: App depends on vulnerable third-party libraries, malicious SDKs, or unsigned dependencies.

**Risk**: Remote code execution via malicious dependency, backdoor installation.

### Vulnerability Examples

- **Vulnerable dependency**: Vulnerable version of popular library (e.g., vulnerable Jackson)
- **Malicious SDK**: Third-party analytics SDK exfiltrating data
- **Unsigned APK**: Downloaded from non-official store (modified by attacker)

### Test Patterns

**Pattern 1: Dependency Scanning**
```
Android:
1. gradle dependencies (or Android Studio)
2. Extract all transitive dependencies
3. Check against CVE databases (NVD, Snyk)
4. Verify all libraries have known CVE fixes

iOS:
1. pod install → generate Podfile.lock
2. Check CocoaPods for vulnerable versions
3. Verify all frameworks from official sources
```

**Pattern 2: SDK Vetting**
```
1. Identify third-party SDKs (analytics, ads, social)
2. Review SDK permissions requested
3. Verify SDK's app privacy labels (iOS) / permission justification (Android)
4. Test SDK behavior: does it exfiltrate PII? Does it encrypt data?
```

---

## M7: Client-Side Injection

**Definition**: Attacker injects code/data that is interpreted by the app, leading to unintended execution.

**Risk**: Arbitrary code execution, data theft, privilege escalation.

### Vulnerability Examples

- **SQL Injection**: App concatenates user input into SQLite query
- **WebView XSS**: Unvalidated HTML/JavaScript loaded into WebView
- **Command Injection**: App executes system commands with user input
- **Intent-based injection**: Malicious intent data causes unintended behavior

### Test Patterns

**Pattern 1: SQLite Injection**
```
1. Identify search/filter features using SQLite
2. Test SQLite injection: ' OR '1'='1
3. Verify query parameterized (not concatenated)
4. Confirm prepared statements used
```

**Pattern 2: WebView XSS**
```
1. Identify WebView usage
2. Inject XSS payload: <script>alert('XSS')</script>
3. Verify payload not executed
4. Confirm Content Security Policy + XSS filter enabled
```

**Pattern 3: OS Command Injection**
```
1. Identify operations executing system commands (e.g., image processing)
2. Test: "; rm -rf / or && whoami
3. Verify no shell command execution
4. Confirm whitelist of allowed commands
```

---

## M8: Insecure Code Practices

**Definition**: Common coding errors allowing memory corruption, logic flaws, or unintended behavior.

**Risk**: Buffer overflow, crash (DoS), information disclosure.

### Vulnerability Examples

- **Buffer overflow**: C code without bounds checking
- **Use-after-free**: Object freed but still referenced
- **Format string vulnerability**: Unvalidated format string in printf()

### Test Patterns

**Pattern 1: Memory Corruption Testing**
```
1. Identify C/C++ code (native libraries)
2. Send oversized input to buffer functions
3. Monitor for crash or memory corruption
4. Use AddressSanitizer / ASAN to detect buffer overflows
```

---

## M9: Reverse Engineering

**Definition**: App logic easily extracted via decompilation; attacker can bypass security checks, steal algorithms.

**Risk**: Algorithm theft, security bypass, unauthorized modifications.

### Vulnerability Examples

- **Easy decompilation**: Android APK decompiles to reSystemble Java
- **String extraction**: API endpoints, secret keys visible in strings
- **No code obfuscation**: Logic flow obvious
- **Tamper detection disabled**: App doesn't detect modification

### Test Patterns

**Pattern 1: Decompilation Resistance**
```
Android:
1. apktool d app.apk → inspect smali code
2. Verify code obfuscated (R8 / ProGuard configured)
3. Confirm API endpoints, keys, algorithms not in plaintext strings

iOS:
1. class-dump binary → inspect Objective-C class structure
2. otool -s __TEXT __cstring app → extract strings
3. Verify logic encrypted or obfuscated
```

**Pattern 2: Tamper Detection**
```
1. Modify app binary (add log statement, change constant)
2. Re-sign and install (jailbroken device)
3. Verify app detects tampering and refuses to run
4. Test integrity check on binary + resources
```

---

## M10: Extraneous Functionality

**Definition**: Debug/test code, backup features, or hidden APIs left in production build.

**Risk**: Unintended access, debug capability exploitation, hidden backdoors.

### Vulnerability Examples

- **Debug build settings**: Debuggable=true in AndroidManifest
- **Test accounts**: Known test credentials in production
- **Debug endpoints**: /debug/db_dump, /internal/stats
- **Hidden backup features**: Undocumented data export functionality

### Test Patterns

**Pattern 1: Debug Mode Detection**
```
Android:
1. Check AndroidManifest.xml: android:debuggable
2. Verify debuggable=false in production build
3. adb shell getprop ro.debuggable → should be 0
4. Verify debugging tools (JDWP) not accessible

iOS:
1. Check Info.plist: Debuggable flag
2. Verify no debug symbols in release build
3. otool -l binary | grep -i debug → should be empty
```

**Pattern 2: Test Account Discovery**
```
1. Attempt login with common test credentials (test/test, admin/admin)
2. Check for test accounts in app
3. Search strings for "test_user", "demo_account"
4. Verify test accounts not in production (or disabled)
```

**Pattern 3: Hidden Functionality**
```
1. Monitor all network requests during app usage
2. Look for debug endpoints: /debug/, /internal/, /test/
3. Verify hidden endpoints not present
4. Confirm no debug logs with sensitive data
```

---

## Test Organization in KATA

All M1-M10 tests organized under:
```
tests/security/mobile/
├── m1-platform-misuse.test.ts
├── m2-insecure-data-storage.test.ts
├── m3-insecure-communication.test.ts
├── m4-insecure-authentication.test.ts
├── m5-insufficient-cryptography.test.ts
├── m6-supply-chain-security.test.ts
├── m7-client-injection.test.ts
├── m8-code-practices.test.ts
├── m9-reverse-engineering.test.ts
├── m10-extraneous-functionality.test.ts
└── fixtures/
    ├── app-binaries/
    ├── network-traces/
    └── device-states/
```

Each test file uses `@atc('SEC-M0X-NNN', ['mX_vulnerability_name'])` decorator for traceability.

Complementary to mobile-testing skill; this provides security-specific patterns while mobile-testing covers functional/UI automation.

