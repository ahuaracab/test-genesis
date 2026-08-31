/**
 * iOS Mobile Testing Example — XCTest + @testCase Pattern
 *
 * Platform: iOS (XCTest framework)
 * Device: iPhone 14 Pro, portrait & landscape orientations
 * Coverage: Touch input, permissions, sensors, network, security, performance
 *
 * Demonstrates:
 * - Device class & orientation declaration
 * - Adaptive screen size handling
 * - Runtime permission testing (camera, location)
 * - Touch gestures (tap, swipe, long-press, pinch)
 * - GPS sensor simulation
 * - Network throttling
 * - SSL pinning verification
 * - Memory leak detection
 * - Fixture registration pattern
 *
 * Run: `bun run test tests/ios/exampleIOSTests.test.ts`
 */

import { test, expect } from '@TestFixture';
import { TestContextOptions } from '@TestContext';
import { UiBase } from '@test-automation/base';

// ===== TYPE DEFINITIONS (Layer 1: Domain) =====

interface LoginData {
  email: string;
  password: string;
}

interface LocationData {
  latitude: number;
  longitude: number;
  city: string;
}

interface MapViewState {
  zoomLevel: number;
  centerLatitude: number;
  centerLongitude: number;
}

// ===== COMPONENT CLASS (Layer 2: Domain Component) =====

export class iOSLoginPage extends UiBase {
  constructor(options: TestContextOptions) {
    super(options);
  }

  // Helper: verify page loaded
  @step
  async waitForLoginPage(): Promise<void> {
    await this.waitForElement({ accessibilityID: 'login-screen' });
  }

  // Test Case: successful login
  @testCase('iOS-LOGIN-101')
  async loginWithValidCredentials(data: LoginData): Promise<void> {
    // Precondition: screen = iPhone 14 Pro, portrait
    await this.setDeviceOrientation('portrait');
    await this.setScreenSize(390, 844);

    // Navigate to login
    await this.navigateTo('/login');
    await this.waitForLoginPage();

    // Action: fill form
    await this.fillInput({ accessibilityID: 'email-input' }, data.email);
    await this.fillInput({ accessibilityID: 'password-input' }, data.password);

    // Tap login button
    await this.tap({ accessibilityID: 'login-button' });

    // Assertion: redirected to dashboard
    await this.waitForElement({ accessibilityID: 'dashboard-screen' });
    expect(await this.elementExists({ accessibilityID: 'user-greeting' })).toBe(true);
  }

  // Test Case: responsive layout changes on orientation
  @testCase('iOS-LOGIN-102')
  async loginFormResponsiveOnLandscape(data: LoginData): Promise<void> {
    // Precondition: landscape orientation
    await this.setDeviceOrientation('landscape');
    await this.setScreenSize(844, 390);

    // Action: navigate to login
    await this.navigateTo('/login');
    await this.waitForLoginPage();

    // Action: layout should adapt (single column -> dual column or condensed)
    const loginForm = await this.getElement({ accessibilityID: 'login-form' });
    const formWidth = await this.getElementWidth(loginForm);

    // Assertion: form adapts to landscape (wider or uses available space)
    expect(formWidth).toBeGreaterThan(600); // landscape width

    // Action: fill and submit
    await this.fillInput({ accessibilityID: 'email-input' }, data.email);
    await this.fillInput({ accessibilityID: 'password-input' }, data.password);
    await this.tap({ accessibilityID: 'login-button' });

    // Assertion: login succeeds regardless of orientation
    await this.waitForElement({ accessibilityID: 'dashboard-screen' });
  }

  // Test Case: invalid credentials rejection
  @testCase('iOS-LOGIN-103')
  async loginWithInvalidCredentials(): Promise<void> {
    await this.navigateTo('/login');
    await this.waitForLoginPage();

    // Action: attempt login with wrong password
    await this.fillInput({ accessibilityID: 'email-input' }, 'user@example.com');
    await this.fillInput({ accessibilityID: 'password-input' }, 'WrongPassword123');
    await this.tap({ accessibilityID: 'login-button' });

    // Assertion: error message shown
    await this.waitForElement({ accessibilityID: 'error-alert' });
    const errorMsg = await this.getAlertMessage();
    expect(errorMsg).toContain('Invalid credentials');
  }
}

// ===== COMPONENT CLASS: Camera Permission Testing =====

export class iOSCameraPage extends UiBase {
  constructor(options: TestContextOptions) {
    super(options);
  }

  @step
  async waitForCameraScreen(): Promise<void> {
    await this.waitForElement({ accessibilityID: 'camera-screen' });
  }

  // Test Case: access camera with permission granted
  @testCase('iOS-CAM-201')
  async accessCameraWithPermissionGranted(): Promise<void> {
    // Precondition: grant camera permission
    await this.grantIOSPermission('camera');

    // Action: navigate to camera view
    await this.navigateTo('/camera');
    await this.waitForCameraScreen();

    // Tap capture button
    await this.tap({ accessibilityID: 'capture-button' });

    // Assertion: camera preview active
    expect(await this.elementExists({ accessibilityID: 'camera-preview' })).toBe(true);
  }

  // Test Case: camera permission denied flow
  @testCase('iOS-CAM-202')
  async handleCameraDenied(): Promise<void> {
    // Precondition: deny camera permission
    await this.denyIOSPermission('camera');

    // Action: attempt to access camera
    await this.navigateTo('/camera');

    // Permission alert appears
    await this.waitForElement({ accessibilityID: 'permission-alert' });

    // Tap "Don't Allow"
    await this.tap({ text: 'Don\'t Allow' });

    // Assertion: fallback message shown
    expect(await this.elementExists({ accessibilityID: 'camera-disabled-message' })).toBe(true);
  }
}

// ===== COMPONENT CLASS: Map & Location =====

export class iOSMapPage extends UiBase {
  constructor(options: TestContextOptions) {
    super(options);
  }

  // Test Case: GPS location simulation
  @testCase('iOS-MAP-301')
  async simulateLocationChange(initialLoc: LocationData, newLoc: LocationData): Promise<void> {
    // Precondition: grant location permission
    await this.grantIOSPermission('location');

    // Set initial location (San Francisco)
    await this.setSimulatorLocation({
      latitude: initialLoc.latitude,
      longitude: initialLoc.longitude
    });

    // Navigate to map
    await this.navigateTo('/map');
    await this.waitForElement({ accessibilityID: 'map-view' });
    await this.wait(1000); // wait for location update

    // Assertion: initial city displayed
    const displayedCity = await this.getTextContent({ accessibilityID: 'current-city' });
    expect(displayedCity).toContain(initialLoc.city);

    // Action: simulate location change to New York
    await this.setSimulatorLocation({
      latitude: newLoc.latitude,
      longitude: newLoc.longitude
    });

    // Wait for update notification
    await this.waitForElement({ accessibilityID: 'location-updated-toast' }, { timeout: 5000 });

    // Assertion: new location reflected
    const updatedCity = await this.getTextContent({ accessibilityID: 'current-city' });
    expect(updatedCity).toContain(newLoc.city);
  }

  // Test Case: zoom in/out via pinch gesture
  @testCase('iOS-MAP-302')
  async pinchToZoomMap(): Promise<void> {
    await this.grantIOSPermission('location');
    await this.navigateTo('/map');
    await this.waitForElement({ accessibilityID: 'map-view' });

    // Get initial zoom level
    const initialZoom = await this.getMapZoomLevel();

    // Action: pinch outward (zoom in)
    await this.pinch({
      center: { x: 200, y: 300 },
      scale: 2.0, // 2x zoom
      duration: 500
    });

    // Assertion: zoom increased
    const zoomedIn = await this.getMapZoomLevel();
    expect(zoomedIn).toBeGreaterThan(initialZoom);

    // Action: pinch inward (zoom out)
    await this.pinch({
      center: { x: 200, y: 300 },
      scale: 0.5, // zoom out
      duration: 500
    });

    // Assertion: zoom decreased
    const zoomedOut = await this.getMapZoomLevel();
    expect(zoomedOut).toBeLessThan(zoomedIn);
  }
}

// ===== COMPONENT CLASS: Network & Security =====

export class iOSNetworkPage extends UiBase {
  constructor(options: TestContextOptions) {
    super(options);
  }

  // Test Case: loading on slow network
  @testCase('iOS-NET-401')
  async loadImageOnSlowNetwork(): Promise<void> {
    // Precondition: simulate 3G network
    await this.setNetworkCondition('3g');

    // Navigate to image gallery
    await this.navigateTo('/gallery');

    // Assertion: loading placeholder shown initially
    expect(await this.elementExists({ accessibilityID: 'image-placeholder-1' })).toBe(true);

    // Wait for actual image to load
    await this.waitForElement({ accessibilityID: 'image-loaded-1' }, { timeout: 5000 });

    // Assertion: image now visible
    expect(await this.elementExists({ accessibilityID: 'image-placeholder-1' })).toBe(false);
  }

  // Test Case: recover from offline to online
  @testCase('iOS-NET-402')
  async offlineToOnlineTransition(): Promise<void> {
    // Precondition: go offline
    await this.setNetworkCondition('offline');

    // Action: attempt data load
    await this.navigateTo('/data-view');
    await this.tap({ accessibilityID: 'load-button' });

    // Assertion: offline message
    const message = await this.getToastMessage();
    expect(message).toContain('No internet');

    // Action: restore network
    await this.setNetworkCondition('4g');

    // Action: retry
    await this.tap({ accessibilityID: 'retry-button' });

    // Assertion: data loads
    await this.waitForElement({ accessibilityID: 'data-loaded' });
  }

  // Test Case: SSL pinning verification
  @testCase('iOS-NET-403')
  async verifySSLPinningBlocked(): Promise<void> {
    // Attempt MITM with intercepted certificate
    const mitMResponse = await this.attemptConnectionWithInterceptCert({
      domain: 'api.example.com',
      certificate: '/path/to/self-signed.pem'
    });

    // Assertion: SSL pinning blocks the request
    expect(mitMResponse.error).toContain('Certificate pinning failed');
  }
}

// ===== COMPONENT CLASS: Performance & Memory =====

export class iOSPerformancePage extends UiBase {
  constructor(options: TestContextOptions) {
    super(options);
  }

  // Test Case: memory leak detection on navigation
  @testCase('iOS-PERF-501')
  async detectMemoryLeakOnViewNavigation(): Promise<void> {
    // Capture baseline memory
    const baselineMemory = await this.getMemoryUsage();

    // Action: navigate back-and-forth 10 times
    for (let i = 0; i < 10; i++) {
      await this.navigateTo('/detail-screen');
      await this.wait(500);
      await this.navigateBack();
      await this.wait(500);
    }

    // Force garbage collection
    await this.forceGarbageCollection();

    // Measure final memory
    const finalMemory = await this.getMemoryUsage();
    const memoryGrowth = finalMemory - baselineMemory;

    // Assertion: memory growth < 5MB
    expect(memoryGrowth).toBeLessThan(5 * 1024 * 1024);
  }

  // Test Case: battery drain during video
  @testCase('iOS-PERF-502')
  async measureBatteryDrainOnVideo(): Promise<void> {
    // Precondition: 100% battery
    const initialBattery = await this.getBatteryLevel();
    expect(initialBattery).toBe(100);

    // Precondition: WiFi
    await this.setNetworkCondition('WiFi');

    // Action: play 10-minute video
    await this.navigateTo('/video-player');
    await this.playVideo('video-10min.mp4');
    await this.wait(10 * 60 * 1000); // 10 minutes

    // Measure battery
    const finalBattery = await this.getBatteryLevel();
    const drain = initialBattery - finalBattery;

    // Assertion: drain < 8% for 10-min video
    expect(drain).toBeLessThan(8);
  }

  // Test Case: startup time measurement
  @testCase('iOS-PERF-503')
  async measureColdStartTime(): Promise<void> {
    // Terminate app and clear from memory
    await this.terminateAppForce();
    await this.clearAppFromMemory();

    // Measure cold start
    const startTime = Date.now();
    await this.launchApp();
    await this.waitForElement({ accessibilityID: 'main-content' });
    const endTime = Date.now();

    const launchTime = endTime - startTime;

    // Assertion: < 2 seconds
    expect(launchTime).toBeLessThan(2000);
  }
}

// ===== FIXTURE REGISTRATION (Layer 3: Fixture) =====

export class iOSTestFixture {
  readonly login: iOSLoginPage;
  readonly camera: iOSCameraPage;
  readonly map: iOSMapPage;
  readonly network: iOSNetworkPage;
  readonly performance: iOSPerformancePage;

  constructor(options: TestContextOptions) {
    this.login = new iOSLoginPage(options);
    this.camera = new iOSCameraPage(options);
    this.map = new iOSMapPage(options);
    this.network = new iOSNetworkPage(options);
    this.performance = new iOSPerformancePage(options);
  }
}

// ===== TEST SUITE (Layer 4: Test Cases) =====

test.describe('iOS Mobile Testing Suite', () => {
  test('iOS-LOGIN-101: login with valid credentials', async ({ ui }) => {
    const fixture = new iOSTestFixture(ui);

    await fixture.login.loginWithValidCredentials({
      email: 'testuser@example.com',
      password: 'SecurePass123!@#'
    });
  });

  test('iOS-LOGIN-102: login form responsive on landscape', async ({ ui }) => {
    const fixture = new iOSTestFixture(ui);

    await fixture.login.loginFormResponsiveOnLandscape({
      email: 'testuser@example.com',
      password: 'SecurePass123!@#'
    });
  });

  test('iOS-CAM-201: access camera with permission granted', async ({ ui }) => {
    const fixture = new iOSTestFixture(ui);
    await fixture.camera.accessCameraWithPermissionGranted();
  });

  test('iOS-CAM-202: handle camera permission denied', async ({ ui }) => {
    const fixture = new iOSTestFixture(ui);
    await fixture.camera.handleCameraDenied();
  });

  test('iOS-MAP-301: simulate GPS location change', async ({ ui }) => {
    const fixture = new iOSTestFixture(ui);

    await fixture.map.simulateLocationChange(
      { latitude: 37.7749, longitude: -122.4194, city: 'San Francisco' },
      { latitude: 40.7128, longitude: -74.0060, city: 'New York' }
    );
  });

  test('iOS-MAP-302: pinch to zoom map', async ({ ui }) => {
    const fixture = new iOSTestFixture(ui);
    await fixture.map.pinchToZoomMap();
  });

  test('iOS-NET-401: load image on slow network', async ({ ui }) => {
    const fixture = new iOSTestFixture(ui);
    await fixture.network.loadImageOnSlowNetwork();
  });

  test('iOS-NET-402: offline to online transition', async ({ ui }) => {
    const fixture = new iOSTestFixture(ui);
    await fixture.network.offlineToOnlineTransition();
  });

  test('iOS-NET-403: verify SSL pinning blocked', async ({ ui }) => {
    const fixture = new iOSTestFixture(ui);
    await fixture.network.verifySSLPinningBlocked();
  });

  test('iOS-PERF-501: detect memory leak on navigation', async ({ ui }) => {
    const fixture = new iOSTestFixture(ui);
    await fixture.performance.detectMemoryLeakOnViewNavigation();
  });

  test('iOS-PERF-502: measure battery drain on video', async ({ ui }) => {
    const fixture = new iOSTestFixture(ui);
    await fixture.performance.measureBatteryDrainOnVideo();
  });

  test('iOS-PERF-503: measure cold start time', async ({ ui }) => {
    const fixture = new iOSTestFixture(ui);
    await fixture.performance.measureColdStartTime();
  });
});
