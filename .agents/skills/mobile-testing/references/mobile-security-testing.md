# Mobile Security Testing — OWASP Mobile Top 10

Explicit security testing patterns for iOS and Android applications. Covers OWASP Mobile Top 10 (M1-M10), SSL pinning, keychain/keystore security, jailbreak detection, and local data encryption.

**OWASP Mobile Top 10 (2023)**: M1 (Improper Credential Usage) through M10 (Excessively Permissive Data Sharing).

---

## M1: Improper Credential Usage

### Test Case Pattern: Credentials in Logs

```typescript
@testCase('MOBILE-SEC-101')
async verifyNoCredentialsInAppLogs(): Promise<void> {
  // Precondition: app with credential handling
  await this.clearLogs();
  
  // Action: perform login
  const testEmail = 'securitytest@example.com';
  const testPassword = 'TestPass123!@#';
  
  await this.navigateTo('/login');
  await this.fillInput({ id: 'email-field' }, testEmail);
  await this.fillInput({ id: 'password-field' }, testPassword);
  await this.tap({ id: 'login-button' });
  
  await this.waitForElement({ id: 'dashboard' });
  
  // Assertion: credentials not in system logs
  const logs = await this.captureSystemLogs();
  expect(logs).not.toContain(testPassword);
  expect(logs).not.toContain(testEmail);
}

@testCase('MOBILE-SEC-102')
async verifyNoCredentialsInMemory(): Promise<void> {
  // iOS-specific: verify memory doesn't contain plaintext credentials
  // Android-specific: verify memory doesn't contain plaintext credentials
  
  // Action: login
  await this.navigateTo('/login');
  await this.fillInput({ id: 'email-field' }, 'test@example.com');
  await this.fillInput({ id: 'password-field' }, 'SecurePass123!' );
  await this.tap({ id: 'login-button' });
  
  // Assertion: memory inspection (platform-specific)
  if (this.isIOS) {
    const memoryDump = await this.captureMemoryHeap();
    expect(memoryDump).not.toContain('SecurePass123!');
  } else {
    const memoryStrings = await this.captureMemoryStrings();
    expect(memoryStrings).not.toContain('SecurePass123!');
  }
}
```

### Test Case Pattern: Hardcoded Secrets Detection

```typescript
@testCase('MOBILE-SEC-103')
async scanForHardcodedSecrets(): Promise<void> {
  // Perform binary analysis for embedded secrets
  const binaryPath = await this.getAppBinaryPath();
  const secrets = await this.scanBinaryForPatterns([
    /api[_-]?key[=:]\s*['\"][\w-]{32,}/gi, // API key patterns
    /aws[_-]?secret[_-]?access[_-]?key/gi,  // AWS secret patterns
    /private[_-]?key[=:]\s*-----BEGIN/gi     // PEM key patterns
  ]);
  
  expect(secrets).toHaveLength(0); // no secrets found
}
```

---

## M2: Inadequate Supply-Chain Security

Dependency scanning and binary integrity verification.

```typescript
@testCase('MOBILE-SEC-201')
async verifyDependencySecurityNoVulnerabilities(): Promise<void> {
  // Scan dependencies for known vulnerabilities
  const vulnReport = await this.scanDependenciesForVulnerabilities();
  
  // Assertion: no high/critical CVEs
  const criticalVulns = vulnReport.filter(v => 
    v.severity === 'critical' || v.severity === 'high'
  );
  
  expect(criticalVulns).toHaveLength(0);
}

@testCase('MOBILE-SEC-202')
async verifyBinarySignatureIntegrity(): Promise<void> {
  // iOS: verify app signature
  if (this.isIOS) {
    const signatureValid = await this.verifyIOSBinarySignature();
    expect(signatureValid).toBe(true);
  }
  
  // Android: verify APK/AAB signature
  if (this.isAndroid) {
    const signatureValid = await this.verifyAndroidAPKSignature();
    expect(signatureValid).toBe(true);
  }
}
```

---

## M3: Insecure Authentication/Authorization

### Test Case Pattern: Weak Authentication

```typescript
@testCase('MOBILE-SEC-301')
async rejectWeakPassword(): Promise<void> {
  // Precondition: registration page
  await this.navigateTo('/register');
  
  // Action: attempt registration with weak password
  await this.fillInput({ id: 'email-field' }, 'new@example.com');
  await this.fillInput({ id: 'password-field' }, '123456'); // weak: too short
  await this.tap({ id: 'register-button' });
  
  // Assertion: weak password rejected
  const errorMsg = await this.getErrorMessage();
  expect(errorMsg).toContain('at least 8 characters');
}

@testCase('MOBILE-SEC-302')
async enforceMFARequirement(): Promise<void> {
  // Precondition: MFA-protected account
  // Action: login
  await this.navigateTo('/login');
  await this.fillInput({ id: 'email-field' }, 'mfa-user@example.com');
  await this.fillInput({ id: 'password-field' }, 'CorrectPassword123!');
  await this.tap({ id: 'login-button' });
  
  // Assertion: MFA prompt appears (not direct dashboard access)
  expect(await this.elementExists({ id: 'mfa-prompt' }))
    .toBe(true);
}

@testCase('MOBILE-SEC-303')
async sessionTimeoutAfterInactivity(): Promise<void> {
  // Precondition: user logged in
  await this.login('validuser@example.com', 'Password123!');
  await this.waitForElement({ id: 'dashboard' });
  
  // Action: wait for session timeout (15 minutes in config)
  // Simulate by advancing system time
  await this.setSystemTime(Date.now() + 16 * 60 * 1000); // +16 minutes
  
  // Try to interact
  await this.tap({ id: 'profile-button' });
  
  // Assertion: session expired, redirected to login
  expect(await this.elementExists({ id: 'login-page' }))
    .toBe(true);
}
```

### Test Case Pattern: Authorization Bypass

```typescript
@testCase('MOBILE-SEC-304')
async preventUnauthorizedAccessToUserData(): Promise<void> {
  // Precondition: two different users (A and B)
  const userAToken = await this.loginAndGetToken('userA@example.com', 'pass123');
  const userBId = 'user-b-uuid-12345';
  
  // Action: attempt to access userB's data using userA's token
  const response = await this.api.GET(`/api/users/${userBId}/profile`, {
    headers: { Authorization: `Bearer ${userAToken}` }
  });
  
  // Assertion: 403 Forbidden
  expect(response.status()).toBe(403);
}

@testCase('MOBILE-SEC-305')
async preventPrivilegeEscalation(): Promise<void> {
  // Precondition: standard user logged in
  await this.login('regularuser@example.com', 'Password123!');
  
  // Action: attempt to manipulate local storage/preferences to claim admin role
  if (this.isIOS) {
    await this.manipulateUserDefaults({ userRole: 'admin' });
  } else {
    await this.manipulateSharedPreferences({ userRole: 'admin' });
  }
  
  // Action: access admin-only endpoint
  const response = await this.api.GET('/api/admin/settings', {
    headers: { Authorization: `Bearer ${this.currentToken}` }
  });
  
  // Assertion: 403 Forbidden (server validates, not client state)
  expect(response.status()).toBe(403);
}
```

---

## M4: Insecure Communication

### Test Case Pattern: SSL Pinning Validation

```typescript
@testCase('MOBILE-SEC-401')
async verifySSLPinningEnabled(): Promise<void> {
  // Precondition: app configured with SSL pinning
  // Action: attempt MITM attack (man-in-the-middle with proxy cert)
  
  const mitMResponse = await this.attemptConnectionWithInterceptCertificate({
    domain: 'api.example.com',
    certificatePath: '/path/to/self-signed-cert.pem'
  });
  
  // Assertion: SSL pinning blocks the request
  expect(mitMResponse.status).toBe('ERR_SSL_PINNING_FAILURE');
}

@testCase('MOBILE-SEC-402')
async verifyHTTPSEnforcement(): Promise<void> {
  // Attempt to connect via HTTP (not HTTPS)
  const httpResponse = await this.attemptConnectionToEndpoint({
    url: 'http://api.example.com/data', // no HTTPS
    followRedirects: false
  });
  
  // Assertion: HTTP blocked or redirected to HTTPS
  expect(httpResponse.status).not.toBe(200);
  // OR check redirect
  expect(httpResponse.headers['location']).toContain('https://');
}

@testCase('MOBILE-SEC-403')
async rejectExpiredCertificate(): Promise<void> {
  // Precondition: server with expired certificate
  const response = await this.attemptConnectionToEndpoint({
    url: 'https://expired-cert.badssl.com',
    validateCertificate: true
  });
  
  // Assertion: connection rejected
  expect(response.status).toBe('ERR_CERT_EXPIRED');
}
```

### Test Case Pattern: Data Encryption in Transit

```typescript
@testCase('MOBILE-SEC-404')
async captureAndVerifyDataEncryption(): Promise<void> {
  // Intercept network traffic
  const networkTraffic = await this.captureNetworkTraffic();
  
  // Perform sensitive action (login, payment)
  await this.navigateTo('/login');
  await this.fillInput({ id: 'email-field' }, 'test@example.com');
  await this.fillInput({ id: 'password-field' }, 'Password123!' );
  await this.tap({ id: 'login-button' });
  
  // Analyze captured traffic
  const loginRequest = networkTraffic.find(r => r.method === 'POST' && r.url.includes('/login'));
  
  // Assertion: request body is encrypted (TLS), not plaintext
  expect(loginRequest.isEncrypted).toBe(true);
  expect(loginRequest.body).not.toContain('Password123!');
}
```

---

## M5: Inadequate Cryptography

### Test Case Pattern: Data Encryption at Rest

```typescript
@testCase('MOBILE-SEC-501')
async verifyLocalDataEncryption(): Promise<void> {
  // Action: store sensitive data
  await this.navigateTo('/settings');
  await this.fillInput({ id: 'api-key-field' }, 'secret-api-key-12345' );
  await this.tap({ id: 'save-button' });
  
  // Assertion: verify data is encrypted on disk
  if (this.isIOS) {
    const storedData = await this.readKeychainEntry('api-key');
    expect(storedData).toBe('secret-api-key-12345'); // decrypted via Keychain
    
    // But raw file inspection should not reveal plaintext
    const rawFileData = await this.readRawFile('/Library/Preferences/com.example.app.plist');
    expect(rawFileData).not.toContain('secret-api-key-12345');
  } else {
    // Android: verify EncryptedSharedPreferences or secure storage
    const storedData = await this.readSecurePreference('api-key');
    expect(storedData).toBe('secret-api-key-12345');
    
    // Raw SharedPreferences file should not contain plaintext
    const rawPrefs = await this.readRawFile('/data/data/.../shared_prefs/');
    expect(rawPrefs).not.toContain('secret-api-key-12345');
  }
}

@testCase('MOBILE-SEC-502')
async verifyWeakEncryptionNotUsed(): Promise<void> {
  // Scan binary for weak crypto algorithms (DES, MD5, SHA1)
  const cryptoUsage = await this.scanBinaryForCryptoAlgorithms();
  
  const weakAlgorithms = cryptoUsage.filter(algo => 
    ['DES', 'MD5', 'SHA1', 'RC4'].includes(algo.name)
  );
  
  expect(weakAlgorithms).toHaveLength(0); // no weak crypto
}
```

---

## M6: Inadequate Logging & Monitoring

### Test Case Pattern: Sensitive Data Logging

```typescript
@testCase('MOBILE-SEC-601')
async verifySensitiveDataNotLogged(): Promise<void> {
  // Precondition: enable verbose logging
  await this.enableVerboseLogging();
  await this.clearLogs();
  
  // Action: perform sensitive operations
  await this.navigateTo('/payment');
  await this.fillInput({ id: 'card-number' }, '4532-1234-5678-9010' );
  await this.fillInput({ id: 'cvv' }, '123' );
  await this.tap({ id: 'submit-payment' });
  
  // Capture logs
  const logs = await this.captureApplicationLogs();
  
  // Assertion: PII/credentials not logged
  expect(logs).not.toContain('4532-1234-5678-9010');
  expect(logs).not.toContain('123'); // CVV
  
  // But transaction ID should be logged (non-sensitive audit trail)
  expect(logs).toContain('transaction-id:');
}
```

---

## M7: Client-Side Injection

### Test Case Pattern: Input Validation (Injection Prevention)

```typescript
@testCase('MOBILE-SEC-701')
async preventSQLInjectionViaInput(): Promise<void> {
  // Action: attempt SQL injection in search field
  await this.navigateTo('/products');
  const maliciousInput = "'; DROP TABLE users; --";
  
  await this.fillInput({ id: 'search-field' }, maliciousInput);
  await this.tap({ id: 'search-button' });
  
  // Assertion: injection prevented, sanitized or errored
  const errorMsg = await this.getErrorMessage();
  expect(errorMsg).toContain('Invalid input'); // OR no error, but data intact
  
  // Verify data still exists (table wasn't dropped)
  await this.navigateTo('/users');
  const userCount = await this.getUserCount();
  expect(userCount).toBeGreaterThan(0);
}

@testCase('MOBILE-SEC-702')
async preventXSSViaUserInput(): Promise<void> {
  // iOS/Android don't have traditional XSS, but can have injection in WebViews
  // Action: inject JavaScript in WebView
  const maliciousInput = '<script>alert("XSS")</script>';
  
  await this.navigateTo('/comments');
  await this.fillInput({ id: 'comment-field' }, maliciousInput);
  await this.tap({ id: 'post-button' });
  
  // Refresh page
  await this.reload();
  
  // Assertion: script tags escaped/sanitized
  const storedComment = await this.getCommentText();
  expect(storedComment).toContain('&lt;script&gt;'); // escaped
  expect(storedComment).not.toContain('<script>'); // not raw
}
```

---

## M8: Security Misconfiguration

### Test Case Pattern: Insecure Configuration Detection

```typescript
@testCase('MOBILE-SEC-801')
async verifySensitiveDebugFlagsDisabledInRelease(): Promise<void> {
  // Precondition: release build
  if (!this.isReleaseBuild) {
    this.skip('Only valid for release builds');
  }
  
  // Assertion: debug features disabled
  const appInfo = await this.getAppDebugInfo();
  expect(appInfo.debuggable).toBe(false);
  expect(appInfo.debugBridgeEnabled).toBe(false);
  
  // Root detection enabled
  expect(appInfo.jailbreakDetectionEnabled).toBe(true);
}

@testCase('MOBILE-SEC-802')
async verifyNoUnusedPermissionsRequested(): Promise<void> {
  // iOS: check Info.plist for unused permissions
  // Android: check AndroidManifest.xml for unused permissions
  
  const permissions = await this.getRequestedPermissions();
  
  // Verify each permission is actually used
  for (const perm of permissions) {
    const isUsed = await this.verifyPermissionUsed(perm);
    expect(isUsed).toBe(true); // all requested permissions should be used
  }
}
```

---

## M9: Insecure Data Storage

### Test Case Pattern: Keychain/Keystore Usage

```typescript
@testCase('MOBILE-SEC-901')
async verifyTokensStoredInSecureKeychain(): Promise<void> {
  // Precondition: user logged in
  await this.login('test@example.com', 'Password123!');
  
  // Assertion: auth tokens stored in Keychain (iOS) or Keystore (Android), not SharedPreferences
  if (this.isIOS) {
    const token = await this.readKeychainEntry('auth-token');
    expect(token).toBeDefined();
    
    // Verify raw UserDefaults does NOT contain token
    const userDefaults = await this.readUserDefaults('auth-token');
    expect(userDefaults).toBeNull();
  } else {
    const token = await this.readKeystoreEntry('auth-token');
    expect(token).toBeDefined();
    
    // Verify raw SharedPreferences does NOT contain token
    const sharedPrefs = await this.readSharedPreferences('auth-token');
    expect(sharedPrefs).toBeNull();
  }
}

@testCase('MOBILE-SEC-902')
async preventAccessToKeystoreWithoutBiometrics(): Promise<void> {
  // Precondition: app requires biometric to access sensitive data
  // Action: attempt to access without fingerprint
  const canAccess = await this.attemptToReadBiometricProtectedData();
  
  // Assertion: access denied without biometric
  expect(canAccess).toBe(false);
  
  // Action: authenticate with fingerprint
  await this.authenticateWithBiometric();
  
  // Assertion: now can access
  const canAccessAfter = await this.attemptToReadBiometricProtectedData();
  expect(canAccessAfter).toBe(true);
}
```

---

## M10: Excessively Permissive Data Sharing

### Test Case Pattern: Inter-App Communication Security

```typescript
@testCase('MOBILE-SEC-1001')
async preventExportedIntentDataLeakage(): Promise<void> {
  // Android: test unexported content providers and intents
  
  // Attempt to query content provider without permission
  const contentUri = 'content://com.example.app.provider/users';
  const queryResult = await this.queryContentProvider(contentUri);
  
  // Assertion: access denied
  expect(queryResult.status).toBe('PERMISSION_DENIED');
}

@testCase('MOBILE-SEC-1002')
async preventUnintendedDeepLinkingToSensitiveScreens(): Promise<void> {
  // Action: attempt to deep link to admin settings (requires authentication)
  const deepLink = 'myapp://admin/settings';
  await this.navigateViaDeepLink(deepLink);
  
  // Assertion: redirected to login (not directly to admin screen)
  expect(await this.elementExists({ id: 'login-page' }))
    .toBe(true);
}

@testCase('MOBILE-SEC-1003')
async verifyClipboardDataNotExposed(): Promise<void> {
  // Action: copy sensitive data to clipboard
  await this.navigateTo('/settings');
  const apiKey = 'super-secret-api-key-12345';
  await this.copyToClipboard(apiKey);
  
  // Action: minimize app
  await this.backgroundApp();
  
  // Wait for clipboard clear timeout (should be <30 seconds for sensitive data)
  await this.wait(45000);
  
  // Foreground app
  await this.foregroundApp();
  
  // Assertion: clipboard cleared
  const clipboardContent = await this.readClipboard();
  expect(clipboardContent).not.toContain(apiKey);
}
```

---

## Jailbreak/Root Detection Testing

Test that the app detects and reacts to jailbroken (iOS) or rooted (Android) devices.

```typescript
@testCase('MOBILE-SEC-JB-001')
async detectJailbrokenDevice(): Promise<void> {
  // Precondition: real or simulated jailbroken device
  const isJailbroken = await this.isDeviceJailbroken();
  
  if (!isJailbroken) {
    this.skip('Test requires jailbroken device');
  }
  
  // Action: launch app
  await this.launchApp();
  
  // Assertion: app detects jailbreak and responds
  // (may refuse to run, show warning, or limit features)
  const warningVisible = await this.elementExists({ id: 'jailbreak-warning' });
  const canContinue = await this.elementExists({ id: 'continue-anyway-button' });
  
  expect(warningVisible || !canContinue).toBe(true); // some protective measure
}

@testCase('MOBILE-SEC-ROOT-001')
async detectRootedDevice(): Promise<void> {
  // Precondition: real or simulated rooted Android device
  const isRooted = await this.isDeviceRooted();
  
  if (!isRooted) {
    this.skip('Test requires rooted device');
  }
  
  // Action: launch app
  await this.launchApp();
  
  // Assertion: app detects root and responds
  const warningVisible = await this.elementExists({ id: 'root-warning' });
  const disabledFeatures = await this.elementExists({ id: 'features-disabled' });
  
  expect(warningVisible || disabledFeatures).toBe(true);
}
```

---

## Summary Checklist — OWASP Mobile Top 10 Coverage

- **M1**: Credentials not in logs, memory, or binary
- **M2**: Dependency scan clean, binary signature valid
- **M3**: Strong authentication, MFA enforcement, session timeout, authorization checks
- **M4**: SSL pinning, HTTPS enforcement, certificate validation, data encrypted in transit
- **M5**: Data encrypted at rest, no weak crypto
- **M6**: Sensitive data not logged
- **M7**: Input validation, injection prevention
- **M8**: Debug flags off in release, unused permissions removed
- **M9**: Tokens in Keychain/Keystore, biometric protection
- **M10**: Content providers unexported, deep links guarded, clipboard cleared

Every mobile security test plan must explicitly address each category with at least one Test Case per category (or justify why not applicable).
