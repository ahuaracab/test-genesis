# Mobile Test Patterns

Adaptive testing patterns for iOS, Android, and cross-platform mobile applications. Covers screen adaptation, input patterns, permission handling, sensor simulation, and network condition management.

## Screen Adaptation & Device Classification

Every mobile test must explicitly declare the target device class and orientation. This is NOT optional.

**Device Classification**:

```typescript
type DeviceClass = 'iPhone-12' | 'iPhone-14Pro' | 'iPhone-SE' 
  | 'iPad-Air' | 'iPad-Mini'
  | 'Android-Phone-5plus' | 'Android-Phone-under-5'
  | 'Android-Tablet';

type Orientation = 'portrait' | 'landscape';

interface MobileTestContext {
  deviceClass: DeviceClass;
  orientation: Orientation;
  screenSize: { width: number; height: number };
  devicePixelRatio: number;
}
```

**Precondition pattern**:

```typescript
@testCase('MOBILE-101')
async validateResponsiveLayoutPortrait(context: MobileTestContext): Promise<void> {
  // Precondition: iPhone 12, portrait orientation
  await this.setDeviceOrientation('portrait');
  await this.setScreenSize(390, 844); // iPhone 12 logical size
  
  // Action: navigate and interact
  await this.navigateToProductList();
  
  // Assertion: layout adapts to screen size
  const cards = await this.getProductCards();
  expect(cards.length).toBeLessThanOrEqual(2); // 2-column layout on iPhone
}

@testCase('MOBILE-102')
async validateResponsiveLayoutLandscape(context: MobileTestContext): Promise<void> {
  // Precondition: iPhone 12, landscape orientation
  await this.setDeviceOrientation('landscape');
  await this.setScreenSize(844, 390); // iPhone 12 landscape
  
  // Action
  await this.navigateToProductList();
  
  // Assertion
  const cards = await this.getProductCards();
  expect(cards.length).toBeLessThanOrEqual(4); // 4-column layout in landscape
}
```

**Orientation change during test**:

```typescript
@testCase('MOBILE-103')
async preserveStateOnOrientationChange(): Promise<void> {
  // Start in portrait
  await this.setDeviceOrientation('portrait');
  await this.navigateToCart();
  const initialCartTotal = await this.getCartTotal();
  
  // Rotate to landscape
  await this.setDeviceOrientation('landscape');
  await this.waitForUIStable();
  
  // Assertion: state preserved, cart total unchanged
  const landscapeTotal = await this.getCartTotal();
  expect(landscapeTotal).toBe(initialCartTotal);
}
```

---

## Touch Input Patterns

Mobile-specific touch interactions (tap, swipe, long-press, pinch) are explicit and coordinate-based on some platforms, behavior-based on others.

### Single Tap

```typescript
@testCase('MOBILE-201')
async tapButtonByAccessibilityID(data: { buttonID: string }): Promise<void> {
  // iOS: XCTest uses accessibilityIdentifier
  // Android: Espresso uses withContentDescription or withId
  // Detox: uses byID (cross-platform)
  
  const button = this.locateElement({ accessibilityID: data.buttonID });
  await this.tap(button);
  
  expect(await this.elementExists({ accessibilityID: 'confirmation-message' }))
    .toBe(true);
}

@testCase('MOBILE-202')
async tapScreenCoordinate(data: { x: number; y: number }): Promise<void> {
  // When an element lacks an accessibility ID, use relative coordinates
  // (e.g., chart area, canvas, custom views)
  
  await this.tapAt({ x: data.x, y: data.y });
  expect(await this.getToastMessage()).toContain('Selection saved');
}
```

### Swipe (Scroll, Dismiss)

```typescript
@testCase('MOBILE-203')
async swipeToScrollProductList(): Promise<void> {
  // Precondition: product list loaded with 20+ items
  
  // Action: swipe up to scroll
  await this.swipe({
    from: { x: 200, y: 400 },
    to: { x: 200, y: 100 },
    duration: 500 // milliseconds
  });
  
  // Assertion: new items visible
  const lastVisibleProduct = await this.getLastVisibleProductName();
  expect(lastVisibleProduct).toContain('Product 15'); // scrolled past initial view
}

@testCase('MOBILE-204')
async swipeToDismissCard(): Promise<void> {
  // Precondition: card is visible
  
  // Action: horizontal swipe to dismiss
  await this.swipe({
    from: { x: 300, y: 200 },
    to: { x: 50, y: 200 }, // swipe left
    duration: 300
  });
  
  // Assertion: card gone or in delete state
  const cardExists = await this.elementExists({ accessibilityID: 'card-item' });
  expect(cardExists).toBe(false);
}
```

### Long Press (Gesture Recognition, Context Menu)

```typescript
@testCase('MOBILE-205')
async longPressToShowContextMenu(): Promise<void> {
  // Precondition: list item visible
  
  // Action: long press (2 seconds)
  await this.longPress({
    element: { accessibilityID: 'message-item' },
    duration: 2000
  });
  
  // Assertion: context menu appears
  expect(await this.elementExists({ accessibilityID: 'menu-delete' }))
    .toBe(true);
  
  // Cleanup: tap menu option or tap away
  await this.tap({ accessibilityID: 'menu-delete' });
}

@testCase('MOBILE-206')
async longPressToSelectMultiple(): Promise<void> {
  // Precondition: item list, no selection
  
  // Action: long press first item to enter selection mode
  await this.longPress({
    element: { accessibilityID: 'list-item-1' },
    duration: 1500
  });
  
  // Tap additional items (now in multi-select mode)
  await this.tap({ accessibilityID: 'list-item-3' });
  await this.tap({ accessibilityID: 'list-item-5' });
  
  // Assertion: 3 items selected
  const selectedCount = await this.getSelectedItemCount();
  expect(selectedCount).toBe(3);
}
```

### Pinch (Zoom In/Out)

```typescript
@testCase('MOBILE-207')
async pinchToZoomMap(): Promise<void> {
  // Precondition: map view loaded
  
  // Action: pinch outward (zoom in)
  await this.pinch({
    center: { x: 200, y: 300 },
    scale: 2.0, // 2x zoom
    duration: 500
  });
  
  // Assertion: zoom level increased
  const zoomLevel = await this.getMapZoomLevel();
  expect(zoomLevel).toBeGreaterThan(15);
  
  // Action: pinch inward (zoom out)
  await this.pinch({
    center: { x: 200, y: 300 },
    scale: 0.5, // 0.5x zoom (zoom out)
    duration: 500
  });
  
  // Assertion: zoom level decreased
  const newZoomLevel = await this.getMapZoomLevel();
  expect(newZoomLevel).toBeLessThan(10);
}
```

---

## Permission Handling (iOS & Android Runtime Permissions)

Permission state is a **precondition**, never a mid-test assertion. Every permission-dependent action is tested twice: once with permission granted, once denied.

### iOS Permission Pattern (XCTest)

```typescript
@testCase('MOBILE-301')
async accessCameraWithPermissionGranted(): Promise<void> {
  // Precondition: camera permission is granted
  await this.grantIOSPermission('camera');
  
  // Action: tap camera button
  await this.tap({ accessibilityID: 'open-camera' });
  
  // Assertion: camera view appears
  expect(await this.elementExists({ accessibilityID: 'camera-preview' }))
    .toBe(true);
}

@testCase('MOBILE-302')
async accessCameraWithPermissionDenied(): Promise<void> {
  // Precondition: camera permission is denied
  await this.denyIOSPermission('camera');
  
  // Action: tap camera button (app requests permission)
  await this.tap({ accessibilityID: 'open-camera' });
  
  // Assertion: permission alert appears
  expect(await this.elementExists({ accessibilityID: 'permission-alert' }))
    .toBe(true);
  
  // Tap "Don't Allow"
  await this.tap({ text: 'Don\'t Allow' });
  
  // Assertion: fallback UI shown
  expect(await this.elementExists({ accessibilityID: 'camera-disabled-message' }))
    .toBe(true);
}
```

### Android Permission Pattern (Espresso)

```typescript
@testCase('MOBILE-303')
async accessLocationWithPermissionGranted(): Promise<void> {
  // Precondition: location permission granted at runtime
  // GrantPermissionRule handles the permission grant; test does not dismiss alert
  
  // Action: navigate to location-dependent view
  await this.tap({ id: 'find-nearby-button' });
  
  // Assertion: location data loads
  await this.waitForElement({ id: 'location-list' });
  const items = await this.getListItemCount();
  expect(items).toBeGreaterThan(0);
}

@testCase('MOBILE-304')
async accessLocationWithPermissionDenied(): Promise<void> {
  // Precondition: location permission denied
  await this.denyAndroidPermission('android.permission.ACCESS_FINE_LOCATION');
  
  // Action: attempt to access location
  await this.tap({ id: 'find-nearby-button' });
  
  // Assertion: error message shown
  const errorMsg = await this.getToastMessage();
  expect(errorMsg).toContain('Location access denied');
}
```

### Cross-Platform (Detox) Permission Pattern

```typescript
@testCase('MOBILE-305')
async requestMicrophonePermissionCrossPlatform(): Promise<void> {
  // Precondition: microphone permission not yet granted
  await this.revokePermission('microphone');
  
  // Action: tap microphone input button
  await this.tap({ byID: 'start-recording' });
  
  // Platform-specific: handle permission alert
  if (this.isIOS) {
    // iOS: alert appears, tap "Allow"
    await this.tap({ byText: 'Allow' });
  } else {
    // Android: system dialog, tap "Allow"
    await this.tap({ byText: 'Allow' });
  }
  
  // Assertion: recording starts
  expect(await this.elementExists({ byID: 'recording-indicator' }))
    .toBe(true);
}
```

---

## Sensor Testing (GPS, Accelerometer, Gyroscope)

Sensors are simulated in test environments. Precondition setup is explicit.

### GPS (Location Simulation)

```typescript
@testCase('MOBILE-401')
async simulateGPSLocationChange(): Promise<void> {
  // Precondition: app is in location-tracking mode
  await this.navigateToMapView();
  
  // Precondition: initial location is San Francisco (37.7749, -122.4194)
  await this.setSimulatorLocation({ latitude: 37.7749, longitude: -122.4194 });
  await this.waitForElement({ id: 'current-location-marker' });
  const initialCity = await this.getDisplayedCity();
  expect(initialCity).toBe('San Francisco');
  
  // Action: simulate location change to New York
  await this.setSimulatorLocation({ latitude: 40.7128, longitude: -74.0060 });
  await this.waitForElement({ id: 'location-updated-toast' });
  
  // Assertion: app reflects new location
  const updatedCity = await this.getDisplayedCity();
  expect(updatedCity).toBe('New York');
}
```

### Accelerometer (Motion Detection)

```typescript
@testCase('MOBILE-402')
async simulateAccelerometerShake(): Promise<void> {
  // Precondition: app is listening for device shake
  await this.navigateTo('/settings/gesture-control');
  
  // Action: simulate shake gesture (high acceleration)
  await this.simulateAccelerometer({
    x: 10, y: 10, z: 10, // high G-force values
    duration: 500
  });
  
  // Assertion: shake handler triggered
  expect(await this.elementExists({ byID: 'undo-action-offered' }))
    .toBe(true);
}
```

### Gyroscope (Rotation Detection)

```typescript
@testCase('MOBILE-403')
async simulateGyroscopeRotation(): Promise<void> {
  // Precondition: AR view loaded, expects gyroscope data
  await this.navigateTo('/ar-camera');
  
  // Action: simulate device rotation (pitch, roll, yaw)
  await this.simulateGyroscope({
    pitch: 45,  // degrees
    roll: 30,
    yaw: 10,
    duration: 1000
  });
  
  // Assertion: AR object rotates with device
  const objectRotation = await this.getARObjectRotation();
  expect(objectRotation.pitch).toBeCloseTo(45, 5); // within 5 degrees
}
```

---

## Network Condition Simulation

Network state is a precondition. Tests explicitly set WiFi, 4G, or offline before exercising critical paths.

### Network Throttling Patterns

```typescript
@testCase('MOBILE-501')
async loadImageOnSlowNetwork(): Promise<void> {
  // Precondition: network set to 3G (slow download)
  await this.setNetworkCondition('3g');
  
  // Action: navigate to image-heavy view
  await this.navigateTo('/gallery');
  await this.waitForElement({ id: 'first-image' });
  
  // Assertion: loading indicator shown during slow load
  // (placeholder or skeleton until image ready)
  const hasPlaceholder = await this.elementExists({ id: 'image-placeholder' });
  expect(hasPlaceholder).toBe(true);
  
  // Assertion: eventually loads
  await this.waitForElement({ id: 'first-image-loaded' }, { timeout: 5000 });
}

@testCase('MOBILE-502')
async maintainConnectivityOnOfflineThenOnline(): Promise<void> {
  // Precondition: network offline
  await this.setNetworkCondition('offline');
  
  // Action: attempt API call
  await this.tap({ id: 'load-data-button' });
  
  // Assertion: offline message shown
  const message = await this.getToastMessage();
  expect(message).toContain('No internet connection');
  
  // Action: restore connectivity
  await this.setNetworkCondition('4g');
  await this.tap({ id: 'retry-button' });
  
  // Assertion: data loads successfully
  await this.waitForElement({ id: 'data-loaded' });
}
```

### Request/Response Interception (Testing Error Paths)

```typescript
@testCase('MOBILE-503')
async handleSlowAPIResponse(): Promise<void> {
  // Precondition: intercept API calls, simulate 5-second delay
  await this.interceptAPI({
    endpoint: '/api/products',
    delay: 5000 // 5 second delay
  });
  
  // Action: fetch products
  await this.tap({ id: 'load-products' });
  
  // Assertion: loading spinner shown
  expect(await this.elementExists({ id: 'loading-spinner' }))
    .toBe(true);
  
  // Wait for response
  await this.waitForElement({ id: 'products-loaded' }, { timeout: 6000 });
}

@testCase('MOBILE-504')
async handleAPITimeoutError(): Promise<void> {
  // Precondition: API timeout (no response after 30s)
  await this.interceptAPI({
    endpoint: '/api/checkout',
    timeout: true,
    timeoutAfter: 30000
  });
  
  // Action: attempt checkout
  await this.tap({ id: 'proceed-checkout' });
  
  // Assertion: timeout error shown, retry option available
  await this.waitForElement({ id: 'timeout-error-message' });
  expect(await this.elementExists({ id: 'retry-button' }))
    .toBe(true);
}
```

---

## Storage Testing (Local Database, Cache, Keychain/Keystore)

Storage is typically verified via API or through app-internal inspection. Never assume data persists without verifying.

### Local Storage Verification

```typescript
@testCase('MOBILE-601')
async persistUserPreferencesToStorage(): Promise<void> {
  // Action: set user preferences
  await this.navigateTo('/settings');
  await this.toggle({ id: 'dark-mode-toggle' }, true); // enable dark mode
  await this.selectDropdown({ id: 'language-select' }, 'Español');
  await this.tap({ id: 'save-button' });
  
  // Assertion: confirmation shown
  expect(await this.getToastMessage()).toContain('Preferences saved');
  
  // Verify via app inspection (depends on platform):
  // iOS: NSUserDefaults or Core Data
  // Android: SharedPreferences or Room Database
  const storedPreference = await this.getStoredValue('darkModeEnabled');
  expect(storedPreference).toBe(true);
  
  // Action: restart app
  await this.closeAndRestartApp();
  
  // Assertion: preferences restored
  await this.navigateTo('/settings');
  const isDarkModeEnabled = await this.isToggleEnabled('dark-mode-toggle');
  expect(isDarkModeEnabled).toBe(true);
}
```

### Cache Invalidation

```typescript
@testCase('MOBILE-602')
async refreshCacheOnDataUpdate(): Promise<void> {
  // Precondition: cached product list loaded
  await this.navigateTo('/products');
  const initialProduct = await this.getProductName(0);
  
  // Simulate server update (via API)
  await this.updateProductViaAPI({ id: 1, name: 'Updated Name' });
  
  // Action: pull-to-refresh
  await this.pullToRefresh();
  
  // Assertion: cache invalidated, new data fetched
  const updatedProduct = await this.getProductName(0);
  expect(updatedProduct).toBe('Updated Name');
}
```

---

## Background/Foreground State Management

App lifecycle events (backgrounding, foregrounding, termination) affect state and connectivity.

```typescript
@testCase('MOBILE-701')
async preserveStateOnBackground(): Promise<void> {
  // Precondition: user is in the middle of a form
  await this.navigateTo('/checkout');
  await this.fillInput({ id: 'name-field' }, 'John Doe');
  await this.fillInput({ id: 'email-field' }, 'john@example.com');
  
  // Action: send app to background
  await this.backgroundApp();
  
  // Keep in background for 5 seconds
  await this.wait(5000);
  
  // Action: restore app to foreground
  await this.foregroundApp();
  
  // Assertion: form data preserved
  const nameValue = await this.getInputValue({ id: 'name-field' });
  expect(nameValue).toBe('John Doe');
  
  const emailValue = await this.getInputValue({ id: 'email-field' });
  expect(emailValue).toBe('john@example.com');
}

@testCase('MOBILE-702')
async reestablishConnectionOnRelaunch(): Promise<void> {
  // Precondition: app loading data
  await this.navigateTo('/data');
  
  // Precondition: network offline
  await this.setNetworkCondition('offline');
  
  // Action: terminate app
  await this.terminateApp();
  
  // Restore network
  await this.setNetworkCondition('4g');
  
  // Action: relaunch app
  await this.launchApp();
  
  // Assertion: data syncs on launch
  await this.waitForElement({ id: 'data-synced-indicator' }, { timeout: 5000 });
}
```

---

## Summary

- **Device & Orientation**: Every test declares DeviceClass and Orientation explicitly.
- **Touch Input**: Tap, swipe, long-press, pinch are explicit and coordinate-based.
- **Permissions**: Tested twice per action (granted + denied as separate TCs).
- **Sensors**: GPS, accelerometer, gyroscope are simulated in precondition setup.
- **Network**: Throttling and offline states are preconditions.
- **Storage**: Verified via app inspection, never assumed.
- **Lifecycle**: Background/foreground and termination/relaunch have explicit TCs.
