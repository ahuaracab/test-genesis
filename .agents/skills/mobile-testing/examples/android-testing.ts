/**
 * Android Mobile Testing Example — Espresso + @testCase Pattern
 *
 * Platform: Android (Espresso framework)
 * Device: Pixel 6 Pro, portrait & landscape orientations
 * Coverage: Touch input, runtime permissions, sensors, network, security, performance
 *
 * Demonstrates:
 * - Device class & orientation declaration
 * - Adaptive screen size handling
 * - Runtime permission testing (location, contacts)
 * - Touch gestures (tap, swipe, long-press, pinch)
 * - Accelerometer sensor simulation
 * - Network throttling
 * - Certificate validation
 * - Memory profiling
 * - Fixture registration pattern
 *
 * Run: `bun run test tests/android/exampleAndroidTests.test.ts`
 */

import { test, expect } from '@TestFixture';
import { TestContextOptions } from '@TestContext';
import { UiBase } from '@test-automation/base';

// ===== TYPE DEFINITIONS (Layer 1: Domain) =====

interface LoginData {
  email: string;
  password: string;
}

interface ContactData {
  name: string;
  phoneNumber: string;
  email: string;
}

interface AccelerometerData {
  x: number;
  y: number;
  z: number;
}

// ===== COMPONENT CLASS: Login =====

export class AndroidLoginPage extends UiBase {
  constructor(options: TestContextOptions) {
    super(options);
  }

  // Helper: verify page loaded
  @step
  async waitForLoginPage(): Promise<void> {
    await this.waitForElement({ id: 'android:id/login-screen' });
  }

  // Test Case: login with valid credentials
  @testCase('AND-LOGIN-101')
  async loginWithValidCredentials(data: LoginData): Promise<void> {
    // Precondition: Pixel 6 Pro, portrait
    await this.setDeviceOrientation('portrait');
    await this.setScreenSize(412, 915); // Pixel 6 Pro logical size

    // Navigate to login
    await this.navigateTo('/login');
    await this.waitForLoginPage();

    // Action: fill form
    await this.fillInput({ id: 'android:id/email-input' }, data.email);
    await this.fillInput({ id: 'android:id/password-input' }, data.password);

    // Tap login button
    await this.tap({ id: 'android:id/login-button' });

    // Assertion: redirected to dashboard
    await this.waitForElement({ id: 'android:id/dashboard-screen' });
    expect(await this.elementExists({ id: 'android:id/user-greeting' })).toBe(true);
  }

  // Test Case: responsive layout on landscape
  @testCase('AND-LOGIN-102')
  async loginFormResponsiveOnLandscape(data: LoginData): Promise<void> {
    // Precondition: landscape orientation
    await this.setDeviceOrientation('landscape');
    await this.setScreenSize(915, 412); // Pixel 6 Pro landscape

    // Navigate to login
    await this.navigateTo('/login');
    await this.waitForLoginPage();

    // Action: fill form (input should still be accessible in landscape)
    await this.fillInput({ id: 'android:id/email-input' }, data.email);
    await this.fillInput({ id: 'android:id/password-input' }, data.password);

    // Tap login
    await this.tap({ id: 'android:id/login-button' });

    // Assertion: login succeeds
    await this.waitForElement({ id: 'android:id/dashboard-screen' });
  }

  // Test Case: invalid credentials
  @testCase('AND-LOGIN-103')
  async loginWithInvalidCredentials(): Promise<void> {
    await this.navigateTo('/login');
    await this.waitForLoginPage();

    // Action: attempt login with wrong password
    await this.fillInput({ id: 'android:id/email-input' }, 'user@example.com');
    await this.fillInput({ id: 'android:id/password-input' }, 'WrongPassword123' );
    await this.tap({ id: 'android:id/login-button' });

    // Assertion: error toast shown
    const errorMsg = await this.getToastMessage();
    expect(errorMsg).toContain('Invalid credentials');
  }
}

// ===== COMPONENT CLASS: Contacts & Permissions =====

export class AndroidContactsPage extends UiBase {
  constructor(options: TestContextOptions) {
    super(options);
  }

  // Test Case: access contacts with permission granted
  @testCase('AND-CONTACT-201')
  async accessContactsWithPermissionGranted(): Promise<void> {
    // Precondition: grant contacts permission at runtime
    await this.grantAndroidPermission('android.permission.READ_CONTACTS');

    // Navigate to contacts view
    await this.navigateTo('/contacts');
    await this.waitForElement({ id: 'android:id/contacts-list' });

    // Action: load contacts
    await this.tap({ id: 'android:id/load-contacts-button' });

    // Assertion: contacts list populated
    const contactCount = await this.getListItemCount({ id: 'android:id/contacts-list' });
    expect(contactCount).toBeGreaterThan(0);
  }

  // Test Case: handle contacts permission denied
  @testCase('AND-CONTACT-202')
  async handleContactsPermissionDenied(): Promise<void> {
    // Precondition: deny contacts permission
    await this.denyAndroidPermission('android.permission.READ_CONTACTS');

    // Action: navigate to contacts
    await this.navigateTo('/contacts');

    // Tap "Load Contacts"
    await this.tap({ id: 'android:id/load-contacts-button' });

    // Assertion: error message shown
    const errorMsg = await this.getToastMessage();
    expect(errorMsg).toContain('Permission denied');
  }

  // Test Case: add new contact
  @testCase('AND-CONTACT-203')
  async addNewContact(contact: ContactData): Promise<void> {
    // Precondition: grant write contacts permission
    await this.grantAndroidPermission('android.permission.WRITE_CONTACTS');

    // Navigate to add contact
    await this.navigateTo('/contacts/new');

    // Action: fill contact form
    await this.fillInput({ id: 'android:id/name-input' }, contact.name);
    await this.fillInput({ id: 'android:id/phone-input' }, contact.phoneNumber);
    await this.fillInput({ id: 'android:id/email-input' }, contact.email);

    // Tap save
    await this.tap({ id: 'android:id/save-button' });

    // Assertion: success message
    const successMsg = await this.getToastMessage();
    expect(successMsg).toContain('Contact saved');
  }
}

// ===== COMPONENT CLASS: Sensor Testing (Accelerometer) =====

export class AndroidMotionPage extends UiBase {
  constructor(options: TestContextOptions) {
    super(options);
  }

  // Test Case: accelerometer shake detection
  @testCase('AND-SENSOR-301')
  async detectAccelerometerShake(): Promise<void> {
    // Navigate to gesture control page
    await this.navigateTo('/settings/gesture-control');

    // Precondition: enable shake-to-undo
    const isEnabled = await this.isToggleEnabled({ id: 'android:id/shake-to-undo-toggle' });
    if (!isEnabled) {
      await this.toggle({ id: 'android:id/shake-to-undo-toggle' }, true);
    }

    // Action: simulate shake gesture (high G-force)
    await this.simulateAccelerometer({
      x: 10,
      y: 10,
      z: 10,
      duration: 500
    });

    // Assertion: undo offered
    expect(await this.elementExists({ id: 'android:id/undo-offered-snackbar' })).toBe(true);
  }

  // Test Case: orientation sensor (device rotation)
  @testCase('AND-SENSOR-302')
  async orientationChangeDuringUse(): Promise<void> {
    // Navigate to form
    await this.navigateTo('/form');

    // Start filling form (portrait)
    await this.fillInput({ id: 'android:id/name-field' }, 'John Doe' );
    await this.fillInput({ id: 'android:id/email-field' }, 'john@example.com' );

    // Capture initial scroll position
    const initialScrollY = await this.getScrollPosition({ id: 'android:id/form-scroll-view' });

    // Action: rotate to landscape
    await this.setDeviceOrientation('landscape');

    // Assertion: form state preserved
    const nameValue = await this.getInputValue({ id: 'android:id/name-field' });
    expect(nameValue).toBe('John Doe');

    // Assertion: view properly reoriented
    const landscapeWidth = await this.getScreenWidth();
    expect(landscapeWidth).toBeGreaterThan(700); // landscape Pixel 6 Pro
  }
}

// ===== COMPONENT CLASS: Location Permissions =====

export class AndroidLocationPage extends UiBase {
  constructor(options: TestContextOptions) {
    super(options);
  }

  // Test Case: access location with permission granted
  @testCase('AND-LOC-401')
  async accessLocationWithPermissionGranted(): Promise<void> {
    // Precondition: grant location permission
    await this.grantAndroidPermission('android.permission.ACCESS_FINE_LOCATION');

    // Set simulator location
    await this.setSimulatorLocation({
      latitude: 37.7749,
      longitude: -122.4194
    });

    // Navigate to location-dependent view
    await this.navigateTo('/nearby');

    // Action: load nearby results
    await this.tap({ id: 'android:id/find-nearby-button' });

    // Assertion: results loaded
    await this.waitForElement({ id: 'android:id/nearby-list' });
    const itemCount = await this.getListItemCount({ id: 'android:id/nearby-list' });
    expect(itemCount).toBeGreaterThan(0);
  }

  // Test Case: handle location permission denied
  @testCase('AND-LOC-402')
  async handleLocationPermissionDenied(): Promise<void> {
    // Precondition: deny location permission
    await this.denyAndroidPermission('android.permission.ACCESS_FINE_LOCATION');

    // Navigate to location view
    await this.navigateTo('/nearby');

    // Tap load nearby
    await this.tap({ id: 'android:id/find-nearby-button' });

    // Assertion: error message
    const errorMsg = await this.getToastMessage();
    expect(errorMsg).toContain('Location access denied');
  }
}

// ===== COMPONENT CLASS: Network & Security =====

export class AndroidNetworkPage extends UiBase {
  constructor(options: TestContextOptions) {
    super(options);
  }

  // Test Case: loading on slow network
  @testCase('AND-NET-501')
  async loadImageOnSlowNetwork(): Promise<void> {
    // Precondition: simulate 3G network
    await this.setNetworkCondition('3g');

    // Navigate to gallery
    await this.navigateTo('/gallery');

    // Assertion: loading placeholder shown
    expect(await this.elementExists({ id: 'android:id/image-placeholder' })).toBe(true);

    // Wait for image to load
    await this.waitForElement({ id: 'android:id/image-loaded' }, { timeout: 5000 });

    // Assertion: placeholder hidden after load
    expect(await this.elementExists({ id: 'android:id/image-placeholder' })).toBe(false);
  }

  // Test Case: network offline recovery
  @testCase('AND-NET-502')
  async offlineToOnlineRecovery(): Promise<void> {
    // Precondition: offline
    await this.setNetworkCondition('offline');

    // Action: navigate to data page
    await this.navigateTo('/data-view');
    await this.tap({ id: 'android:id/load-data-button' });

    // Assertion: offline message
    const message = await this.getToastMessage();
    expect(message).toContain('No internet');

    // Action: restore network
    await this.setNetworkCondition('4g');

    // Action: retry
    await this.tap({ id: 'android:id/retry-button' });

    // Assertion: data loads successfully
    await this.waitForElement({ id: 'android:id/data-loaded' });
  }

  // Test Case: certificate validation
  @testCase('AND-NET-503')
  async verifyCertificateValidation(): Promise<void> {
    // Attempt connection with expired certificate
    const response = await this.attemptConnectionWithCertificate({
      url: 'https://expired.badssl.com/',
      validateCertificate: true
    });

    // Assertion: connection rejected
    expect(response.error).toContain('certificate');
  }
}

// ===== COMPONENT CLASS: Performance & Memory =====

export class AndroidPerformancePage extends UiBase {
  constructor(options: TestContextOptions) {
    super(options);
  }

  // Test Case: memory leak on list scrolling
  @testCase('AND-PERF-601')
  async detectMemoryLeakOnListScroll(): Promise<void> {
    // Capture baseline memory
    const baselineMemory = await this.getMemoryUsage();

    // Navigate to heavy list
    await this.navigateTo('/heavy-list');

    // Action: scroll through 500 items
    for (let i = 0; i < 50; i++) {
      await this.swipe({
        from: { x: 200, y: 400 },
        to: { x: 200, y: 100 }, // swipe up
        duration: 300
      });
      await this.wait(100);
    }

    // Force garbage collection
    await this.forceGarbageCollection();

    // Measure final memory
    const finalMemory = await this.getMemoryUsage();
    const memoryGrowth = finalMemory - baselineMemory;

    // Assertion: memory growth < 10MB
    expect(memoryGrowth).toBeLessThan(10 * 1024 * 1024);
  }

  // Test Case: battery drain on background sync
  @testCase('AND-PERF-602')
  async measureBatteryDrainBackgroundSync(): Promise<void> {
    // Precondition: 100% battery
    const initialBattery = await this.getBatteryLevel();
    expect(initialBattery).toBe(100);

    // Action: enable background sync
    await this.navigateTo('/settings');
    await this.toggle({ id: 'android:id/background-sync-toggle' }, true);

    // Background app for 30 minutes
    await this.backgroundApp();
    await this.wait(30 * 60 * 1000); // 30 minutes

    // Foreground app
    await this.foregroundApp();

    // Measure battery
    const finalBattery = await this.getBatteryLevel();
    const drain = initialBattery - finalBattery;

    // Assertion: background drain < 5% for 30 min
    expect(drain).toBeLessThan(5);
  }

  // Test Case: cold start performance
  @testCase('AND-PERF-603')
  async measureColdStartTime(): Promise<void> {
    // Terminate app
    await this.terminateAppForce();
    await this.clearAppFromMemory();

    // Measure launch time
    const startTime = Date.now();
    await this.launchApp();
    await this.waitForElement({ id: 'android:id/main-content' });
    const endTime = Date.now();

    const launchTime = endTime - startTime;

    // Assertion: < 3 seconds on Pixel 6
    expect(launchTime).toBeLessThan(3000);
  }

  // Test Case: responsiveness on input
  @testCase('AND-PERF-604')
  async measureInputLatency(): Promise<void> {
    // Navigate to search
    await this.navigateTo('/search');

    // Measure time from input to autocomplete
    const inputTime = Date.now();

    // Type character
    await this.typeCharacter('A');

    // Wait for autocomplete
    await this.waitForElement({ id: 'android:id/autocomplete-suggestions' });

    const displayTime = Date.now();
    const latency = displayTime - inputTime;

    // Assertion: < 500ms (responsive)
    expect(latency).toBeLessThan(500);
  }
}

// ===== FIXTURE REGISTRATION (Layer 3: Fixture) =====

export class AndroidTestFixture {
  readonly login: AndroidLoginPage;
  readonly contacts: AndroidContactsPage;
  readonly motion: AndroidMotionPage;
  readonly location: AndroidLocationPage;
  readonly network: AndroidNetworkPage;
  readonly performance: AndroidPerformancePage;

  constructor(options: TestContextOptions) {
    this.login = new AndroidLoginPage(options);
    this.contacts = new AndroidContactsPage(options);
    this.motion = new AndroidMotionPage(options);
    this.location = new AndroidLocationPage(options);
    this.network = new AndroidNetworkPage(options);
    this.performance = new AndroidPerformancePage(options);
  }
}

// ===== TEST SUITE (Layer 4: Test Cases) =====

test.describe('Android Mobile Testing Suite', () => {
  test('AND-LOGIN-101: login with valid credentials', async ({ ui }) => {
    const fixture = new AndroidTestFixture(ui);

    await fixture.login.loginWithValidCredentials({
      email: 'testuser@example.com',
      password: 'SecurePass123!@#'
    });
  });

  test('AND-LOGIN-102: login responsive on landscape', async ({ ui }) => {
    const fixture = new AndroidTestFixture(ui);

    await fixture.login.loginFormResponsiveOnLandscape({
      email: 'testuser@example.com',
      password: 'SecurePass123!@#'
    });
  });

  test('AND-CONTACT-201: access contacts with permission granted', async ({ ui }) => {
    const fixture = new AndroidTestFixture(ui);
    await fixture.contacts.accessContactsWithPermissionGranted();
  });

  test('AND-CONTACT-202: handle contacts permission denied', async ({ ui }) => {
    const fixture = new AndroidTestFixture(ui);
    await fixture.contacts.handleContactsPermissionDenied();
  });

  test('AND-CONTACT-203: add new contact', async ({ ui }) => {
    const fixture = new AndroidTestFixture(ui);

    await fixture.contacts.addNewContact({
      name: 'Jane Doe',
      phoneNumber: '555-0123',
      email: 'jane@example.com'
    });
  });

  test('AND-SENSOR-301: detect accelerometer shake', async ({ ui }) => {
    const fixture = new AndroidTestFixture(ui);
    await fixture.motion.detectAccelerometerShake();
  });

  test('AND-SENSOR-302: orientation change during use', async ({ ui }) => {
    const fixture = new AndroidTestFixture(ui);
    await fixture.motion.orientationChangeDuringUse();
  });

  test('AND-LOC-401: access location with permission', async ({ ui }) => {
    const fixture = new AndroidTestFixture(ui);
    await fixture.location.accessLocationWithPermissionGranted();
  });

  test('AND-LOC-402: handle location permission denied', async ({ ui }) => {
    const fixture = new AndroidTestFixture(ui);
    await fixture.location.handleLocationPermissionDenied();
  });

  test('AND-NET-501: load image on slow network', async ({ ui }) => {
    const fixture = new AndroidTestFixture(ui);
    await fixture.network.loadImageOnSlowNetwork();
  });

  test('AND-NET-502: offline to online recovery', async ({ ui }) => {
    const fixture = new AndroidTestFixture(ui);
    await fixture.network.offlineToOnlineRecovery();
  });

  test('AND-NET-503: verify certificate validation', async ({ ui }) => {
    const fixture = new AndroidTestFixture(ui);
    await fixture.network.verifyCertificateValidation();
  });

  test('AND-PERF-601: detect memory leak on list scroll', async ({ ui }) => {
    const fixture = new AndroidTestFixture(ui);
    await fixture.performance.detectMemoryLeakOnListScroll();
  });

  test('AND-PERF-602: measure battery drain background sync', async ({ ui }) => {
    const fixture = new AndroidTestFixture(ui);
    await fixture.performance.measureBatteryDrainBackgroundSync();
  });

  test('AND-PERF-603: measure cold start time', async ({ ui }) => {
    const fixture = new AndroidTestFixture(ui);
    await fixture.performance.measureColdStartTime();
  });

  test('AND-PERF-604: measure input latency', async ({ ui }) => {
    const fixture = new AndroidTestFixture(ui);
    await fixture.performance.measureInputLatency();
  });
});
