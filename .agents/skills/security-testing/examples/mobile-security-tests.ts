/**
 * Mobile Security Testing Examples — OWASP Mobile Top 10
 *
 * Framework-agnostic examples using @testCase decorator.
 * Implements M1-M10 vulnerability test patterns for iOS/Android.
 *
 * Usage: Copy into tests/security/mobile/ and adapt to your platform.
 */

import { testCase, expect } from '@framework/test-adapter';
import { MobileDriver, Device } from '@framework/mobile-driver';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

describe('Mobile Security — OWASP Mobile Top 10', () => {

  let device: Device;
  let driver: MobileDriver;

  beforeAll(async () => {
    // Initialize mobile driver (Appium, XCUITest, Espresso, etc.)
    device = await MobileDriver.setupDevice({
      platform: 'android',
      app: './app-release.apk'
    });
    driver = new MobileDriver(device);
  });

  // ============================================================================
  // M1: Improper Platform Usage
  // ============================================================================

  describe('M1 — Improper Platform Usage', () => {

    @testCase('SEC-M01-001', ['m1_platform_usage', 'excessive_permissions'])
    async testExcessivePermissions(): Promise<void> {
      // Analyze AndroidManifest.xml (Android) or Info.plist (iOS)
      const { stdout: manifest } = await execAsync(
        'aapt dump permissions ./app-release.apk'
      );

      const unusedPermissions = [
        'android.permission.CAMERA',
        'android.permission.RECORD_AUDIO',
        'android.permission.ACCESS_FINE_LOCATION',
      ];

      for (const permission of unusedPermissions) {
        // Verify permission is actually used in app
        expect(manifest).not.toContain(permission,
          `Unused permission should not be requested: ${permission}`);
      }
    }

    @testCase('SEC-M01-002', ['m1_platform_usage', 'jailbreak_detection'])
    async testJailbreakDetectionBypass(): Promise<void> {
      // This test runs on jailbroken device
      const isJailbroken = await driver.isDeviceJailbroken();

      if (isJailbroken) {
        // Launch app
        await driver.launchApp('com.example.app');

        // Verify app either:
        // 1. Refuses to run
        // 2. Shows warning
        // 3. Disables sensitive features

        const appAlert = await driver.findElement('id=jailbreak_warning');
        const isAppRunning = await driver.isAppRunning('com.example.app');

        expect(appAlert || !isAppRunning).toBeTruthy(
          'App should detect and warn about jailbreak/root'
        );
      }
    }

    @testCase('SEC-M01-003', ['m1_platform_usage', 'webview_injection'])
    async testWebViewCodeInjection(): Promise<void> {
      // Navigate to WebView
      await driver.navigateToScreen('WebViewScreen');

      // Try to inject JavaScript
      const injectionPayload = 'alert("XSS")';
      await driver.typeText('webview_input', injectionPayload);

      // If WebView is vulnerable, JavaScript would execute
      // Monitor system for alert/exception
      const alertDetected = await driver.waitForAlert(1000);

      expect(alertDetected).toBeFalsy(
        'WebView should not execute injected JavaScript'
      );
    }
  });

  // ============================================================================
  // M2: Insecure Data Storage
  // ============================================================================

  describe('M2 — Insecure Data Storage', () => {

    @testCase('SEC-M02-001', ['m2_data_storage', 'plaintext_credentials'])
    async testPlaintextCredentialsStorage(): Promise<void> {
      let credentials: string = '';

      if (device.platform === 'android') {
        // Pull shared preferences
        const { stdout } = await execAsync(
          `adb shell cat /data/data/com.example.app/shared_prefs/*.xml`
        );
        credentials = stdout;
      } else {
        // iOS: pull NSUserDefaults from sandbox
        const { stdout } = await execAsync(
          `ssh -i ${device.publicKey} mobile@${device.ip} 'cat ~/Library/Preferences/com.example.app.plist' 2>/dev/null`
        );
        credentials = stdout;
      }

      // Check for plaintext sensitive data
      expect(credentials).not.toContain('password');
      expect(credentials).not.toContain('api_key');
      expect(credentials).not.toContain('token');
    }

    @testCase('SEC-M02-002', ['m2_data_storage', 'unencrypted_database'])
    async testDatabaseEncryption(): Promise<void> {
      let dbPath: string;
      let encryptionStatus: string;

      if (device.platform === 'android') {
        dbPath = '/data/data/com.example.app/databases/app.db';
        // Pull database
        await execAsync(`adb pull ${dbPath} ./app.db`);

        // Try to read with sqlite3
        const { stdout: result } = await execAsync(
          'sqlite3 ./app.db "SELECT * FROM users LIMIT 1"'
        );

        // If readable without password, database is unencrypted
        expect(result).toBe('Error: file is encrypted or is not a database\n',
          'Database should be encrypted (SQLCipher)');
      } else {
        // iOS: check for SQLCipher usage
        dbPath = '/var/mobile/Containers/Data/Application/[app-id]/Documents/app.db';
        const { stdout } = await execAsync(
          `file ${dbPath}`
        );

        expect(stdout).toContain('SQLite 3 database',
          'iOS: Database should use SQLCipher encryption');
      }
    }

    @testCase('SEC-M02-003', ['m2_data_storage', 'backup_exposure'])
    async testBackupExposure(): Promise<void> {
      if (device.platform === 'android') {
        // Check AndroidManifest.xml for allowBackup
        const { stdout: manifest } = await execAsync(
          'aapt dump badging ./app-release.apk | grep allowBackup'
        );

        expect(manifest).toContain('allowBackup=false',
          'allowBackup should be false to prevent backup exposure');
      } else {
        // iOS: check for iCloud backup configuration
        const { stdout: plist } = await execAsync(
          'plutil -p Info.plist | grep -i cloud'
        );

        // Verify sensitive data excluded from iCloud
        expect(plist).not.toContain('NSUbiquitousContainers',
          'Should not allow iCloud backup of sensitive data');
      }
    }

    @testCase('SEC-M02-004', ['m2_data_storage', 'cache_cleanup'])
    async testCacheCleanupOnLogout(): Promise<void> {
      // Login
      await driver.launchApp('com.example.app');
      await driver.typeText('email_field', 'user@example.com');
      await driver.typeText('password_field', 'SecurePass123!');
      await driver.tap('login_button');

      // Wait for login to complete
      await driver.waitForElement('dashboard_screen', 3000);

      // Note app state
      const preLogoutCaches = await driver.getAppCacheFiles();

      // Logout
      await driver.tap('logout_button');

      // Uninstall and reinstall app
      await driver.uninstallApp('com.example.app');
      await driver.installApp('./app-release.apk');

      // Try to recover cached credentials
      const recoveredFiles = await driver.getAppCacheFiles();
      const sensitiveDataRecovered = recoveredFiles.some(f =>
        f.content.includes('password') ||
        f.content.includes('token')
      );

      expect(sensitiveDataRecovered).toBeFalsy(
        'Sensitive data should be cleared on logout'
      );
    }
  });

  // ============================================================================
  // M3: Insecure Communication
  // ============================================================================

  describe('M3 — Insecure Communication', () => {

    @testCase('SEC-M03-001', ['m3_insecure_comm', 'http_usage'])
    async testHTTPTrafficDetection(): Promise<void> {
      // Proxy app traffic through Burp/Charles
      await driver.configureProxy({
        host: 'localhost',
        port: 8080,
        trustCertificate: true
      });

      // Use app and trigger network requests
      await driver.launchApp('com.example.app');
      await driver.typeText('search', 'test');

      // Capture traffic
      const traffic = await driver.captureNetworkTraffic();

      // Verify no HTTP requests for sensitive operations
      const sensitiveHTTPRequests = traffic.filter(req =>
        req.protocol === 'http' &&
        (req.path.includes('/auth') ||
         req.path.includes('/api/users') ||
         req.path.includes('/payment'))
      );

      expect(sensitiveHTTPRequests.length).toBe(0,
        'Sensitive operations should use HTTPS');
    }

    @testCase('SEC-M03-002', ['m3_insecure_comm', 'certificate_pinning'])
    async testCertificatePinningBypass(): Promise<void> {
      // Set up Burp with different certificate (not app's pinned cert)
      await driver.configureProxy({
        host: 'localhost',
        port: 8080,
        trustCertificate: true,
        certificate: './burp-certificate.pem' // Different from pinned
      });

      // Try to make API request
      await driver.launchApp('com.example.app');
      await driver.navigateToScreen('DataScreen');

      // Monitor for SSL/TLS errors
      const connectionFailed = await driver.waitForErrorDialog(
        'Certificate.*mismatch|pinning|verification failed',
        2000
      );

      expect(connectionFailed).toBeTruthy(
        'Certificate pinning should reject non-pinned certificates'
      );
    }

    @testCase('SEC-M03-003', ['m3_insecure_comm', 'tls_version'])
    async testTLSVersionEnforcement(): Promise<void> {
      // Scan backend server
      const { stdout: tlsInfo } = await execAsync(
        'openssl s_client -connect api.example.com:443 -tls1'
      );

      // Verify weak TLS versions rejected
      expect(tlsInfo).not.toContain('TLSv1.0', 'TLS 1.0 should not be supported');
      expect(tlsInfo).not.toContain('TLSv1.1', 'TLS 1.1 should not be supported');
      expect(tlsInfo).toContain('TLSv1.2', 'TLS 1.2+ should be supported');
    }
  });

  // ============================================================================
  // M4: Insecure Authentication
  // ============================================================================

  describe('M4 — Insecure Authentication', () => {

    @testCase('SEC-M04-001', ['m04_auth', 'hardcoded_credentials'])
    async testNoHardcodedCredentials(): Promise<void> {
      // Decompile APK (Android)
      const { stdout: strings } = await execAsync(
        'strings ./app-release.apk | grep -i "api_key\\|password\\|secret\\|token"'
      );

      const suspiciousStrings = strings.split('\n').filter(line =>
        line.includes('=') || line.includes(':')
      );

      expect(suspiciousStrings.length).toBe(0,
        'Should not contain hardcoded credentials'
      );
    }

    @testCase('SEC-M04-002', ['m04_auth', 'biometric_spoofing'])
    async testBiometricSpoof(): Promise<void> {
      // Enable biometric authentication in app
      await driver.launchApp('com.example.app');
      await driver.tap('enable_fingerprint_button');

      // On jailbroken/rooted device, test with spoofed fingerprint
      if (device.isJailbroken) {
        // Use frida to mock biometric sensor
        await driver.injectCode(`
          Java.use('android.hardware.biometrics.BiometricPrompt')
            .authenticate.implementation = function() {
              console.log('Biometric auth mocked');
              return true;
            };
        `);

        // Attempt login with spoofed fingerprint
        await driver.tap('authenticate_with_fingerprint');

        // Verify access denied (not granted)
        const isUnlocked = await driver.isScreenUnlocked();
        expect(isUnlocked).toBeFalsy(
          'Spoofed biometric should not grant access'
        );
      }
    }

    @testCase('SEC-M04-003', ['m04_auth', 'session_persistence'])
    async testSessionTimeoutEnforcement(): Promise<void> {
      // Login
      await driver.launchApp('com.example.app');
      await driver.login('user@example.com', 'SecurePass123!');

      // Verify session active
      const isAuthenticated = await driver.isUserAuthenticated();
      expect(isAuthenticated).toBeTruthy();

      // Wait for session timeout (e.g., 15 minutes)
      await driver.sleep(900000); // 15 min

      // Try to access protected resource
      await driver.navigateToScreen('Dashboard');
      const redirectedToLogin = await driver.findElement('login_screen');

      expect(redirectedToLogin).toBeTruthy(
        'Session should timeout after inactivity'
      );
    }
  });

  // ============================================================================
  // M5: Insufficient Cryptography
  // ============================================================================

  describe('M5 — Insufficient Cryptography', () => {

    @testCase('SEC-M05-001', ['m5_crypto', 'weak_randomness'])
    async testSecureRandomGeneration(): Promise<void> {
      // Decompile and analyze random number generation
      const { stdout: sources } = await execAsync(
        'grep -r "Math.random\\|new Random(" ./src'
      );

      const weakRandomUsage = sources.split('\n').filter(line => !line.isEmpty());

      expect(weakRandomUsage.length).toBe(0,
        'Should use SecureRandom, not Math.random()'
      );
    }

    @testCase('SEC-M05-002', ['m5_crypto', 'hardcoded_encryption_key'])
    async testNoHardcodedEncryptionKey(): Promise<void> {
      // Extract and analyze encryption key usage
      const { stdout: strings } = await execAsync(
        'strings ./app-release.apk | grep -i "key\\|secret"'
      );

      const suspiciousKeys = strings.split('\n').filter(line =>
        (line.length > 16 && line.match(/^[A-Za-z0-9+/]{20,}/)) ||
        line.includes('SecretKeySpec')
      );

      expect(suspiciousKeys.length).toBe(0,
        'Should not contain hardcoded encryption keys'
      );
    }

    @testCase('SEC-M05-003', ['m5_crypto', 'weak_algorithm'])
    async testStrongCryptographicAlgorithm(): Promise<void> {
      // Analyze source code for weak algorithms
      const { stdout: sources } = await execAsync(
        'grep -r "DES\\|MD5\\|SHA1\\|RC4" ./src'
      );

      const weakAlgorithmUsage = sources.split('\n').filter(line => !line.isEmpty());

      expect(weakAlgorithmUsage.length).toBe(0,
        'Should use AES-256, SHA-256+, not weak algorithms'
      );
    }
  });

  // ============================================================================
  // M7: Client-Side Injection
  // ============================================================================

  describe('M7 — Client-Side Injection', () => {

    @testCase('SEC-M07-001', ['m7_injection', 'sqlite_injection'])
    async testSQLiteInjectionProtection(): Promise<void> {
      await driver.launchApp('com.example.app');

      // Navigate to search/filter screen
      await driver.navigateToScreen('SearchScreen');

      // Attempt SQL injection
      const injectionPayloads = [
        "' OR '1'='1",
        "'; DROP TABLE users; --",
      ];

      for (const payload of injectionPayloads) {
        await driver.typeText('search_input', payload);
        await driver.tap('search_button');

        // Verify app doesn't crash and results are not unexpected
        const isAppCrashed = await driver.isAppCrashed();
        const resultsCount = await driver.findElements('result_item').then(r => r.length);

        expect(isAppCrashed).toBeFalsy('App should not crash on SQL injection');
        expect(resultsCount).toBeLessThan(100, 'Should not return all records');
      }
    }
  });

  // ============================================================================
  // M9: Reverse Engineering
  // ============================================================================

  describe('M9 — Reverse Engineering', () => {

    @testCase('SEC-M09-001', ['m9_reverse_engineering', 'code_obfuscation'])
    async testCodeObfuscation(): Promise<void> {
      // Decompile APK
      const { stdout: decompiled } = await execAsync(
        'apktool d ./app-release.apk --output ./decompiled'
      );

      // Analyze smali code for human-readable logic
      const { stdout: methods } = await execAsync(
        'grep -r "onCreate\\|onResume\\|sendRequest" ./decompiled/smali'
      );

      const readableLogic = methods.split('\n').filter(line =>
        line.includes('onCreate') ||
        line.includes('onResume') ||
        line.includes('sendRequest')
      );

      // With proper obfuscation, method names should be cryptic (a, b, c)
      expect(readableLogic.length).toBeLessThan(3,
        'Should use code obfuscation (R8/ProGuard)'
      );
    }

    @testCase('SEC-M09-002', ['m9_reverse_engineering', 'string_extraction'])
    async testStringEncryption(): Promise<void> {
      // Extract all strings from APK
      const { stdout: strings } = await execAsync(
        'strings ./app-release.apk | grep -E "http|api|key|secret"'
      );

      const exposedSecrets = strings.split('\n').filter(line =>
        line.includes('api.example.com') ||
        line.includes('SECRET_') ||
        line.includes('api_key=')
      );

      expect(exposedSecrets.length).toBe(0,
        'API endpoints and secrets should be encrypted or obfuscated'
      );
    }

    @testCase('SEC-M09-003', ['m9_reverse_engineering', 'tamper_detection'])
    async testTamperDetection(): Promise<void> {
      // On jailbroken device, modify app binary
      const apkPath = './app-release.apk';

      // Extract, modify, re-sign, and install tampered APK
      await execAsync('cd ./build && apktool d -o tampered ../app-release.apk');
      await execAsync('echo "// injected code" >> ./build/tampered/AndroidManifest.xml');
      await execAsync('apktool b tampered -o tampered-release.apk');
      await execAsync('jarsigner -sigalg SHA256withRSA -digestalg SHA-256 tampered-release.apk key');

      // Install tampered version
      await driver.uninstallApp('com.example.app');
      await driver.installApp('./tampered-release.apk');
      await driver.launchApp('com.example.app');

      // Verify app detects tampering
      const tamperAlert = await driver.findElement('tamper_warning');
      const isAppRunning = await driver.isAppRunning('com.example.app');

      expect(tamperAlert || !isAppRunning).toBeTruthy(
        'App should detect and prevent tampered installations'
      );
    }
  });

  // ============================================================================
  // M10: Extraneous Functionality
  // ============================================================================

  describe('M10 — Extraneous Functionality', () => {

    @testCase('SEC-M10-001', ['m10_extraneous', 'debug_mode'])
    async testDebugModeDisabled(): Promise<void> {
      // Check AndroidManifest.xml for debuggable flag
      const { stdout: manifest } = await execAsync(
        'aapt dump badging ./app-release.apk | grep debuggable'
      );

      expect(manifest).toContain('debuggable=false',
        'Production release should have debuggable=false');
    }

    @testCase('SEC-M10-002', ['m10_extraneous', 'test_accounts'])
    async testNoTestAccountsInProduction(): Promise<void> {
      await driver.launchApp('com.example.app');

      // Try common test credentials
      const testAccounts = [
        { email: 'test@test.com', password: 'test' },
        { email: 'admin@admin.com', password: 'admin' },
        { email: 'demo@example.com', password: 'demo' },
      ];

      for (const account of testAccounts) {
        const response = await driver.login(account.email, account.password);

        if (response.success) {
          throw new Error(`Test account found in production: ${account.email}`);
        }
      }

      expect(true).toBeTruthy('No test accounts should exist');
    }

    @testCase('SEC-M10-003', ['m10_extraneous', 'debug_logs'])
    async testNoDebugLogsInRelease(): Promise<void> {
      // Analyze source code for log statements
      const { stdout: logs } = await execAsync(
        'grep -r "Log.d\\|Log.e\\|console.log\\|println" ./src --include="*.java" | grep -v "//"'
      );

      const debugLogs = logs.split('\n').filter(line =>
        line.includes('Log.d') ||
        (line.includes('Log.e') && !line.includes('errorHandler'))
      );

      expect(debugLogs.length).toBeLessThan(5,
        'Debug logging should be minimized in production'
      );
    }
  });

});

/**
 * Helper: Safely parse strings output
 */
String.prototype.isEmpty = function() {
  return this.trim().length === 0;
};
