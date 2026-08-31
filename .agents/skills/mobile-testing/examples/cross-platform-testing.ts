/**
 * Cross-Platform Mobile Testing Example — Detox + @testCase Pattern
 *
 * Framework: Detox (React Native, Flutter)
 * Platforms: iOS & Android via unified API
 * Device: iPhone 14 Pro + Pixel 6 Pro, portrait & landscape
 * Coverage: Unified touch patterns, cross-platform permissions, sensors, network
 *
 * Demonstrates:
 * - Platform-agnostic element location (byID, byText)
 * - Cross-platform gesture handling (tap, swipe, longPress, multiTap, pinch)
 * - Unified permission API (auto-platform detection)
 * - Network condition simulation (cross-platform)
 * - Synchronized state management
 * - Fixture registration pattern
 *
 * Key Detox patterns:
 * - `byID()` uses accessibilityIdentifier (iOS) or testID (Android)
 * - `byText()` unified across platforms
 * - `multiTap()`, `swipe()` unified gesture API
 * - `grantPermissions()` / `denyPermissions()` platform-aware
 * - No browser overhead; directly controls native app
 *
 * Run: `bun run test tests/cross-platform/exampleDetoxTests.test.ts`
 */

import { test, expect } from '@TestFixture';
import { TestContextOptions } from '@TestContext';
import { UiBase } from '@test-automation/base';

// ===== TYPE DEFINITIONS (Layer 1: Domain) =====

interface UserData {
  name: string;
  email: string;
  password: string;
}

interface CheckoutData {
  cardNumber: string;
  expiryDate: string;
  cvv: string;
  billingAddress: string;
}

interface LocationData {
  latitude: number;
  longitude: number;
  city: string;
}

interface DeviceConfig {
  isIOS: boolean;
  isAndroid: boolean;
  screenWidth: number;
  screenHeight: number;
}

// ===== COMPONENT CLASS: Authentication (Cross-Platform) =====

export class CrossPlatformLoginPage extends UiBase {
  constructor(options: TestContextOptions) {
    super(options);
  }

  private getDeviceConfig(): DeviceConfig {
    return {
      isIOS: this.isIOS,
      isAndroid: !this.isIOS,
      screenWidth: this.screenWidth,
      screenHeight: this.screenHeight
    };
  }

  // Helper: wait for login screen
  @step
  async waitForLoginScreen(): Promise<void> {
    // Unified element lookup (works on both iOS and Android)
    await this.waitForElement({ testID: 'login-screen' });
  }

  // Test Case: login with valid credentials
  @testCase('CROSS-AUTH-101')
  async loginWithValidCredentials(user: UserData): Promise<void> {
    // Precondition: portrait orientation on both platforms
    await this.setDeviceOrientation('portrait');

    // Navigate to login
    await this.navigateTo('/login');
    await this.waitForLoginScreen();

    // Unified element interaction (testID works on both platforms)
    await this.fillInput({ testID: 'email-input' }, user.email);
    await this.fillInput({ testID: 'password-input' }, user.password);

    // Unified tap gesture
    await this.tap({ testID: 'login-button' });

    // Assertion: dashboard appears on both platforms
    await this.waitForElement({ testID: 'dashboard-screen' });
    expect(await this.elementExists({ testID: 'welcome-message' })).toBe(true);
  }

  // Test Case: responsive behavior on both portrait and landscape
  @testCase('CROSS-AUTH-102')
  async loginFormResponsiveAcrossOrientations(user: UserData): Promise<void> {
    const device = this.getDeviceConfig();

    // Test portrait
    await this.setDeviceOrientation('portrait');
    await this.navigateTo('/login');
    await this.waitForLoginScreen();

    let formContainer = await this.getElement({ testID: 'login-form-container' });
    let portraitWidth = await this.getElementWidth(formContainer);

    await this.fillInput({ testID: 'email-input' }, user.email);
    await this.fillInput({ testID: 'password-input' }, user.password);

    // Save values
    const emailValue = user.email;
    const passwordValue = user.password;

    // Now switch to landscape
    await this.setDeviceOrientation('landscape');

    // Assertion: form still accessible and values preserved
    const emailAfterRotation = await this.getInputValue({ testID: 'email-input' });
    expect(emailAfterRotation).toBe(emailValue);

    // Submit in landscape
    await this.tap({ testID: 'login-button' });

    // Assertion: login succeeds
    await this.waitForElement({ testID: 'dashboard-screen' });
  }

  // Test Case: invalid credentials (cross-platform)
  @testCase('CROSS-AUTH-103')
  async loginWithInvalidCredentials(): Promise<void> {
    await this.navigateTo('/login');
    await this.waitForLoginScreen();

    // Action: attempt login with wrong password
    await this.fillInput({ testID: 'email-input' }, 'user@example.com');
    await this.fillInput({ testID: 'password-input' }, 'WrongPassword' );
    await this.tap({ testID: 'login-button' });

    // Assertion: error shown on both platforms (unified error handling)
    const errorMsg = await this.getAlertMessage();
    expect(errorMsg).toContain('Invalid');
  }
}

// ===== COMPONENT CLASS: Permissions (Cross-Platform) =====

export class CrossPlatformPermissionsPage extends UiBase {
  constructor(options: TestContextOptions) {
    super(options);
  }

  // Test Case: camera permission unified API
  @testCase('CROSS-PERM-201')
  async accessCameraWithPermissionGranted(): Promise<void> {
    // Detox unified permission API (platform-agnostic)
    await this.grantPermissions(['camera']);

    // Navigate to camera
    await this.navigateTo('/camera');
    await this.waitForElement({ testID: 'camera-screen' });

    // Tap capture
    await this.tap({ testID: 'capture-button' });

    // Assertion: camera preview active (same code on iOS & Android)
    expect(await this.elementExists({ testID: 'camera-preview' })).toBe(true);
  }

  // Test Case: handle permission denied (unified)
  @testCase('CROSS-PERM-202')
  async handleCameraPermissionDenied(): Promise<void> {
    // Detox denies permission at platform level
    await this.denyPermissions(['camera']);

    // Navigate to camera
    await this.navigateTo('/camera');

    // Tap capture (triggers permission request)
    await this.tap({ testID: 'capture-button' });

    // On both platforms, permission is denied and fallback shown
    expect(await this.elementExists({ testID: 'camera-disabled-message' })).toBe(true);
  }

  // Test Case: location permission (unified)
  @testCase('CROSS-PERM-203')
  async accessLocationWithPermissionGranted(location: LocationData): Promise<void> {
    // Grant location permission (works on both platforms)
    await this.grantPermissions(['location']);

    // Set simulator location
    await this.setSimulatorLocation({
      latitude: location.latitude,
      longitude: location.longitude
    });

    // Navigate to map
    await this.navigateTo('/map');
    await this.waitForElement({ testID: 'map-view' });
    await this.wait(1000);

    // Assertion: location displayed (unified)
    const displayedCity = await this.getTextContent({ testID: 'current-city' });
    expect(displayedCity).toContain(location.city);
  }

  // Test Case: multi-permission request (unified)
  @testCase('CROSS-PERM-204')
  async grantMultiplePermissions(): Promise<void> {
    // Detox supports batch permission granting
    await this.grantPermissions(['camera', 'microphone', 'contacts']);

    // Verify permissions working
    await this.navigateTo('/permissions-test');

    // All three should work
    await this.tap({ testID: 'test-camera' });
    expect(await this.elementExists({ testID: 'camera-working' })).toBe(true);

    await this.tap({ testID: 'test-microphone' });
    expect(await this.elementExists({ testID: 'microphone-working' })).toBe(true);

    await this.tap({ testID: 'test-contacts' });
    expect(await this.elementExists({ testID: 'contacts-working' })).toBe(true);
  }
}

// ===== COMPONENT CLASS: Touch Gestures (Unified Detox API) =====

export class CrossPlatformGesturesPage extends UiBase {
  constructor(options: TestContextOptions) {
    super(options);
  }

  // Test Case: basic tap (unified)
  @testCase('CROSS-GESTURE-301')
  async tapButton(): Promise<void> {
    await this.navigateTo('/gestures-demo');

    // Unified tap (works on iOS and Android)
    await this.tap({ testID: 'action-button' });

    // Assertion
    expect(await this.elementExists({ testID: 'action-completed' })).toBe(true);
  }

  // Test Case: multi-tap (double-tap)
  @testCase('CROSS-GESTURE-302')
  async multiTapToZoom(): Promise<void> {
    await this.navigateTo('/image-viewer');

    // Unified multiTap (works on both platforms)
    await this.multiTap({
      element: { testID: 'image-element' },
      times: 2,
      delay: 100
    });

    // Assertion: image zoomed
    const zoomLevel = await this.getImageZoomLevel();
    expect(zoomLevel).toBeGreaterThan(1.0);
  }

  // Test Case: swipe gesture (unified)
  @testCase('CROSS-GESTURE-303')
  async swipeToScrollList(): Promise<void> {
    await this.navigateTo('/product-list');

    // Unified swipe (works on both platforms)
    await this.swipe({
      from: { x: 200, y: 400 },
      to: { x: 200, y: 100 }, // swipe up
      duration: 500
    });

    // Assertion: new products visible
    const lastProduct = await this.getLastVisibleProductName();
    expect(lastProduct).not.toBe('Product 1');
  }

  // Test Case: long-press (unified)
  @testCase('CROSS-GESTURE-304')
  async longPressToShowMenu(): Promise<void> {
    await this.navigateTo('/list-items');

    // Unified longPress (works on both platforms)
    await this.longPress({
      element: { testID: 'list-item-1' },
      duration: 2000
    });

    // Assertion: context menu appears (same element across platforms)
    expect(await this.elementExists({ testID: 'context-menu' })).toBe(true);
    expect(await this.elementExists({ testID: 'menu-delete' })).toBe(true);
  }

  // Test Case: pinch gesture (unified)
  @testCase('CROSS-GESTURE-305')
  async pinchToZoomMap(): Promise<void> {
    await this.navigateTo('/map');
    await this.waitForElement({ testID: 'map-view' });

    const initialZoom = await this.getMapZoomLevel();

    // Unified pinch (works on both platforms)
    await this.pinch({
      center: { x: 200, y: 300 },
      scale: 2.0, // zoom in
      duration: 500
    });

    // Assertion
    const zoomedIn = await this.getMapZoomLevel();
    expect(zoomedIn).toBeGreaterThan(initialZoom);
  }
}

// ===== COMPONENT CLASS: Network Conditions (Unified) =====

export class CrossPlatformNetworkPage extends UiBase {
  constructor(options: TestContextOptions) {
    super(options);
  }

  // Test Case: loading on slow network
  @testCase('CROSS-NET-401')
  async loadImageOnSlowNetwork(): Promise<void> {
    // Unified network simulation (works on both platforms)
    await this.setNetworkCondition('3g');

    // Navigate to gallery
    await this.navigateTo('/gallery');

    // Assertion: loading state shown (unified across platforms)
    expect(await this.elementExists({ testID: 'loading-spinner' })).toBe(true);

    // Wait for image
    await this.waitForElement({ testID: 'image-loaded-1' }, { timeout: 5000 });

    // Assertion: loading hidden
    expect(await this.elementExists({ testID: 'loading-spinner' })).toBe(false);
  }

  // Test Case: network transition (offline → online)
  @testCase('CROSS-NET-402')
  async offlineToOnlineTransition(): Promise<void> {
    // Go offline
    await this.setNetworkCondition('offline');

    // Navigate to data view
    await this.navigateTo('/data-view');
    await this.tap({ testID: 'load-data-button' });

    // Assertion: offline message (same on both platforms)
    const message = await this.getToastMessage();
    expect(message).toContain('No internet');

    // Go online
    await this.setNetworkCondition('4g');

    // Retry
    await this.tap({ testID: 'retry-button' });

    // Assertion: data loads
    await this.waitForElement({ testID: 'data-loaded' });
  }

  // Test Case: API response interception (cross-platform)
  @testCase('CROSS-NET-403')
  async simulateAPITimeout(): Promise<void> {
    // Intercept API call with timeout (works on both platforms)
    await this.interceptAPI({
      endpoint: '/api/checkout',
      timeout: true,
      timeoutAfter: 30000
    });

    // Attempt checkout
    await this.navigateTo('/checkout');
    await this.tap({ testID: 'proceed-payment' });

    // Assertion: timeout error (unified error handling)
    await this.waitForElement({ testID: 'timeout-error-message' });
    expect(await this.elementExists({ testID: 'retry-button' })).toBe(true);
  }
}

// ===== COMPONENT CLASS: Checkout Flow (Security + Performance) =====

export class CrossPlatformCheckoutPage extends UiBase {
  constructor(options: TestContextOptions) {
    super(options);
  }

  // Test Case: secure payment flow
  @testCase('CROSS-CHECKOUT-501')
  async completeSecureCheckout(checkout: CheckoutData): Promise<void> {
    // Precondition: logged in
    await this.navigateTo('/products');
    await this.tap({ testID: 'product-1' });
    await this.tap({ testID: 'add-to-cart' });

    // Action: checkout
    await this.navigateTo('/checkout');

    // Fill payment info
    await this.fillInput({ testID: 'card-number' }, checkout.cardNumber);
    await this.fillInput({ testID: 'expiry-date' }, checkout.expiryDate);
    await this.fillInput({ testID: 'cvv' }, checkout.cvv);
    await this.fillInput({ testID: 'billing-address' }, checkout.billingAddress);

    // Submit payment
    await this.tap({ testID: 'submit-payment' });

    // Assertion: payment successful (unified)
    await this.waitForElement({ testID: 'order-confirmation' });
    const confirmationMsg = await this.getTextContent({ testID: 'order-number' });
    expect(confirmationMsg).toContain('Order #');
  }

  // Test Case: payment form responsive (cross-platform)
  @testCase('CROSS-CHECKOUT-502')
  async checkoutFormResponsivePortraitAndLandscape(checkout: CheckoutData): Promise<void> {
    // Start in portrait
    await this.setDeviceOrientation('portrait');
    await this.navigateTo('/checkout');

    // Fill form (portrait)
    await this.fillInput({ testID: 'card-number' }, checkout.cardNumber);

    // Switch to landscape
    await this.setDeviceOrientation('landscape');

    // Assertion: form still visible and values preserved
    const cardValue = await this.getInputValue({ testID: 'card-number' });
    expect(cardValue).toBe(checkout.cardNumber);

    // Continue filling in landscape
    await this.fillInput({ testID: 'expiry-date' }, checkout.expiryDate);
    await this.fillInput({ testID: 'cvv' }, checkout.cvv);

    // Submit
    await this.tap({ testID: 'submit-payment' });

    // Assertion: succeeds in landscape
    await this.waitForElement({ testID: 'order-confirmation' });
  }
}

// ===== FIXTURE REGISTRATION (Layer 3: Fixture) =====

export class CrossPlatformTestFixture {
  readonly login: CrossPlatformLoginPage;
  readonly permissions: CrossPlatformPermissionsPage;
  readonly gestures: CrossPlatformGesturesPage;
  readonly network: CrossPlatformNetworkPage;
  readonly checkout: CrossPlatformCheckoutPage;

  constructor(options: TestContextOptions) {
    this.login = new CrossPlatformLoginPage(options);
    this.permissions = new CrossPlatformPermissionsPage(options);
    this.gestures = new CrossPlatformGesturesPage(options);
    this.network = new CrossPlatformNetworkPage(options);
    this.checkout = new CrossPlatformCheckoutPage(options);
  }
}

// ===== TEST SUITE (Layer 4: Test Cases) =====

test.describe('Cross-Platform Mobile Testing Suite (Detox)', () => {
  test('CROSS-AUTH-101: login with valid credentials', async ({ ui }) => {
    const fixture = new CrossPlatformTestFixture(ui);

    await fixture.login.loginWithValidCredentials({
      name: 'Test User',
      email: 'testuser@example.com',
      password: 'SecurePass123!@#'
    });
  });

  test('CROSS-AUTH-102: login responsive portrait/landscape', async ({ ui }) => {
    const fixture = new CrossPlatformTestFixture(ui);

    await fixture.login.loginFormResponsiveAcrossOrientations({
      name: 'Test User',
      email: 'testuser@example.com',
      password: 'SecurePass123!@#'
    });
  });

  test('CROSS-AUTH-103: login with invalid credentials', async ({ ui }) => {
    const fixture = new CrossPlatformTestFixture(ui);
    await fixture.login.loginWithInvalidCredentials();
  });

  test('CROSS-PERM-201: access camera with permission', async ({ ui }) => {
    const fixture = new CrossPlatformTestFixture(ui);
    await fixture.permissions.accessCameraWithPermissionGranted();
  });

  test('CROSS-PERM-202: handle camera permission denied', async ({ ui }) => {
    const fixture = new CrossPlatformTestFixture(ui);
    await fixture.permissions.handleCameraPermissionDenied();
  });

  test('CROSS-PERM-203: access location with permission', async ({ ui }) => {
    const fixture = new CrossPlatformTestFixture(ui);

    await fixture.permissions.accessLocationWithPermissionGranted({
      latitude: 37.7749,
      longitude: -122.4194,
      city: 'San Francisco'
    });
  });

  test('CROSS-PERM-204: grant multiple permissions', async ({ ui }) => {
    const fixture = new CrossPlatformTestFixture(ui);
    await fixture.permissions.grantMultiplePermissions();
  });

  test('CROSS-GESTURE-301: tap button', async ({ ui }) => {
    const fixture = new CrossPlatformTestFixture(ui);
    await fixture.gestures.tapButton();
  });

  test('CROSS-GESTURE-302: multi-tap to zoom', async ({ ui }) => {
    const fixture = new CrossPlatformTestFixture(ui);
    await fixture.gestures.multiTapToZoom();
  });

  test('CROSS-GESTURE-303: swipe to scroll list', async ({ ui }) => {
    const fixture = new CrossPlatformTestFixture(ui);
    await fixture.gestures.swipeToScrollList();
  });

  test('CROSS-GESTURE-304: long-press to show menu', async ({ ui }) => {
    const fixture = new CrossPlatformTestFixture(ui);
    await fixture.gestures.longPressToShowMenu();
  });

  test('CROSS-GESTURE-305: pinch to zoom map', async ({ ui }) => {
    const fixture = new CrossPlatformTestFixture(ui);
    await fixture.gestures.pinchToZoomMap();
  });

  test('CROSS-NET-401: load image on slow network', async ({ ui }) => {
    const fixture = new CrossPlatformTestFixture(ui);
    await fixture.network.loadImageOnSlowNetwork();
  });

  test('CROSS-NET-402: offline to online transition', async ({ ui }) => {
    const fixture = new CrossPlatformTestFixture(ui);
    await fixture.network.offlineToOnlineTransition();
  });

  test('CROSS-NET-403: simulate API timeout', async ({ ui }) => {
    const fixture = new CrossPlatformTestFixture(ui);
    await fixture.network.simulateAPITimeout();
  });

  test('CROSS-CHECKOUT-501: complete secure checkout', async ({ ui }) => {
    const fixture = new CrossPlatformTestFixture(ui);

    await fixture.checkout.completeSecureCheckout({
      cardNumber: '4532-1234-5678-9010',
      expiryDate: '12/25',
      cvv: '123',
      billingAddress: '123 Main St, San Francisco'
    });
  });

  test('CROSS-CHECKOUT-502: checkout responsive portrait/landscape', async ({ ui }) => {
    const fixture = new CrossPlatformTestFixture(ui);

    await fixture.checkout.checkoutFormResponsivePortraitAndLandscape({
      cardNumber: '4532-1234-5678-9010',
      expiryDate: '12/25',
      cvv: '123',
      billingAddress: '123 Main St, San Francisco'
    });
  });
});
