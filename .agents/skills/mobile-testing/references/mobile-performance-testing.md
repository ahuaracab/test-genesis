# Mobile Performance Testing

Performance profiling patterns for iOS and Android applications. Covers battery drain, memory leaks, CPU throttling, network efficiency, and startup time measurement.

---

## Battery Profiling

Battery drain is a critical metric on mobile. Measure drain rate under various conditions.

### Battery Drain Rate Measurement

```typescript
@testCase('MOBILE-PERF-101')
async measureBatteryDrainDuringVideoPlayback(): Promise<void> {
  // Precondition: device on 100% battery
  const initialBatteryLevel = await this.getBatteryLevel();
  expect(initialBatteryLevel).toBe(100);
  
  // Precondition: WiFi connected (not cellular)
  await this.setNetworkCondition('WiFi');
  
  // Action: play 10-minute video
  await this.navigateTo('/video-player');
  await this.playVideo('long-video-10min.mp4');
  await this.wait(10 * 60 * 1000); // 10 minutes
  
  // Measure final battery
  const finalBatteryLevel = await this.getBatteryLevel();
  const drainPercentage = initialBatteryLevel - finalBatteryLevel;
  
  // Assertion: drain is within SLA (e.g., max 8% for 10-min video)
  expect(drainPercentage).toBeLessThanOrEqual(8);
}

@testCase('MOBILE-PERF-102')
async measureBatteryDrainWithScreenOff(): Promise<void> {
  // Precondition: measure baseline with screen on
  const screenOnDrain = await this.measureBatteryDrain({
    action: 'idle',
    duration: 5 * 60 * 1000, // 5 minutes
    screenOff: false
  });
  
  // Action: measure with screen off (background activity)
  const screenOffDrain = await this.measureBatteryDrain({
    action: 'background-sync',
    duration: 5 * 60 * 1000,
    screenOff: true
  });
  
  // Assertion: background drain significantly lower than screen-on
  expect(screenOffDrain).toBeLessThan(screenOnDrain / 2);
}
```

---

## Memory Profiling

Detect memory leaks and measure memory footprint.

### Memory Leak Detection

```typescript
@testCase('MOBILE-PERF-201')
async detectMemoryLeakOnViewNavigation(): Promise<void> {
  // Precondition: capture baseline memory
  const baselineMemory = await this.getMemoryUsage();
  
  // Action: navigate in a loop (10 times)
  for (let i = 0; i < 10; i++) {
    await this.navigateTo('/detail-screen');
    await this.navigateTo('/back');
  }
  
  // Force garbage collection
  await this.forceGarbageCollection();
  
  // Measure final memory
  const finalMemory = await this.getMemoryUsage();
  const memoryGrowth = finalMemory - baselineMemory;
  
  // Assertion: memory growth < 5MB (threshold)
  expect(memoryGrowth).toBeLessThan(5 * 1024 * 1024); // 5MB in bytes
}

@testCase('MOBILE-PERF-202')
async detectMemoryLeakOnImageLoading(): Promise<void> {
  // Precondition: capture baseline
  const baselineMemory = await this.getMemoryUsage();
  
  // Action: load and scroll through 100 images
  await this.navigateTo('/photo-gallery');
  for (let i = 0; i < 100; i++) {
    await this.scrollDown();
    await this.waitForImageLoad();
  }
  
  // Force GC
  await this.forceGarbageCollection();
  
  const finalMemory = await this.getMemoryUsage();
  const memoryGrowth = finalMemory - baselineMemory;
  
  // Assertion: images are properly released (reused, not accumulating)
  // For 100 images at ~500KB each, growth should be <50MB total resident
  expect(memoryGrowth).toBeLessThan(50 * 1024 * 1024);
}

@testCase('MOBILE-PERF-203')
async verifyMemoryFootprintWithinSLA(): Promise<void> {
  // Precondition: app fresh launch
  await this.launchApp();
  await this.navigateTo('/dashboard');
  
  // Measure active memory (RSS)
  const memoryUsage = await this.getMemoryUsage();
  
  // Assertion: initial footprint < 80MB (SLA threshold)
  expect(memoryUsage).toBeLessThan(80 * 1024 * 1024);
}
```

---

## CPU Profiling

Measure CPU usage and detect excessive frame drops.

### CPU Throttling Detection

```typescript
@testCase('MOBILE-PERF-301')
async measureCPUUsageDuringScrolling(): Promise<void> {
  // Precondition: disable thermal throttling (or measure with it)
  const throttlingEnabled = await this.isThermalThrottlingEnabled();
  
  // Action: scroll through heavy list (1000 items)
  await this.navigateTo('/heavy-list');
  
  // Capture CPU samples during scroll
  const cpuSamples = await this.captureProfiler({
    duration: 10 * 1000, // 10 seconds of scrolling
    type: 'cpu'
  });
  
  const avgCPUUsage = cpuSamples.reduce((a, b) => a + b) / cpuSamples.length;
  
  // Assertion: CPU stays below 50% on average
  expect(avgCPUUsage).toBeLessThan(50);
}

@testCase('MOBILE-PERF-302')
async verifyNoFrameDropsDuringAnimation(): Promise<void> {
  // Precondition: trigger animation (e.g., transition, video)
  await this.navigateTo('/animation-demo');
  
  // Capture frame rate
  const frameMetrics = await this.captureFrameMetrics({
    duration: 5 * 1000 // 5 seconds
  });
  
  // Calculate dropped frames
  const droppedFrames = frameMetrics.filter(f => f.frameDuration > 33.33); // >33ms = dropped at 60fps
  
  // Assertion: <5% frame drops (SLA: smooth animation)
  const dropRatio = droppedFrames.length / frameMetrics.length;
  expect(dropRatio).toBeLessThan(0.05);
}
```

---

## Startup Time

Measure app launch time and cold start performance.

### Cold Start Measurement

```typescript
@testCase('MOBILE-PERF-401')
async measureColdStartTime(): Promise<void> {
  // Precondition: force close app, clear from RAM
  await this.terminateAppForce();
  await this.clearAppFromMemory();
  
  // Action: launch app and measure to first interactive frame
  const startTime = Date.now();
  
  await this.launchApp();
  
  // Wait for app to be interactive (first screen fully loaded)
  await this.waitForElement({ id: 'main-content' });
  
  const endTime = Date.now();
  const launchTime = endTime - startTime;
  
  // Assertion: cold start < 2 seconds
  expect(launchTime).toBeLessThan(2000); // 2 seconds
}

@testCase('MOBILE-PERF-402')
async measureWarmStartTime(): Promise<void> {
  // Precondition: app in background (warm)
  await this.launchApp();
  await this.backgroundApp();
  await this.wait(5000); // 5 seconds in background
  
  // Action: bring to foreground
  const startTime = Date.now();
  
  await this.foregroundApp();
  await this.waitForElement({ id: 'main-content' });
  
  const endTime = Date.now();
  const resumeTime = endTime - startTime;
  
  // Assertion: warm start < 500ms
  expect(resumeTime).toBeLessThan(500);
}
```

---

## Network Efficiency

Measure bandwidth usage and request count.

### Data Usage Measurement

```typescript
@testCase('MOBILE-PERF-501')
async measureDataUsageOnImageGalleryLoad(): Promise<void> {
  // Precondition: enable network monitoring
  await this.startNetworkMonitoring();
  
  // Action: load gallery with 20 images (1MB each, pre-optimized)
  await this.navigateTo('/photo-gallery');
  await this.waitForAllImagesToLoad();
  
  // Measure data transferred
  const networkStats = await this.stopNetworkMonitoring();
  const dataTransferred = networkStats.totalBytes;
  
  // Assertion: total < 10MB (considering 20 × 1MB, but with compression)
  expect(dataTransferred).toBeLessThan(10 * 1024 * 1024);
}

@testCase('MOBILE-PERF-502')
async countAPIRequestsOnPageLoad(): Promise<void> {
  // Precondition: enable network monitoring
  await this.startNetworkMonitoring();
  
  // Action: load dashboard
  await this.navigateTo('/dashboard');
  await this.waitForPageFullyLoaded();
  
  // Measure request count
  const networkStats = await this.stopNetworkMonitoring();
  const requestCount = networkStats.requests.length;
  
  // Assertion: <10 API calls per page load (efficient frontend)
  expect(requestCount).toBeLessThan(10);
}

@testCase('MOBILE-PERF-503')
async verifyImageCompressionApplied(): Promise<void> {
  // Precondition: monitor network
  await this.startNetworkMonitoring();
  
  // Action: load single high-res image
  await this.navigateTo('/image-viewer');
  await this.loadImage('high-resolution.jpg');
  
  const networkStats = await this.stopNetworkMonitoring();
  
  // Get the image download request
  const imageRequest = networkStats.requests.find(r => r.url.includes('.jpg'));
  const downloadedSize = imageRequest.responseSize;
  
  // Assertion: downloaded size < 500KB (image should be compressed for mobile)
  expect(downloadedSize).toBeLessThan(500 * 1024);
}
```

---

## Responsive Time (Latency)

Measure UI responsiveness to user input.

### Input-to-Display Latency

```typescript
@testCase('MOBILE-PERF-601')
async measureInputToDisplayLatency(): Promise<void> {
  // Precondition: navigate to input field
  await this.navigateTo('/search');
  
  // Capture exact timestamp of input
  const inputTime = Date.now();
  
  // Type character
  await this.typeCharacter('A');
  
  // Wait for autocomplete to show
  await this.waitForElement({ id: 'autocomplete-suggestions' });
  
  const displayTime = Date.now();
  const latency = displayTime - inputTime;
  
  // Assertion: < 500ms (SLA for responsive UI)
  expect(latency).toBeLessThan(500);
}

@testCase('MOBILE-PERF-602')
async measureScrollResponsiveness(): Promise<void> {
  // Action: swipe up (start scroll at time T)
  const scrollStartTime = Date.now();
  
  await this.swipe({
    from: { x: 200, y: 400 },
    to: { x: 200, y: 100 },
    duration: 300
  });
  
  // Measure time until scroll stops being responsive
  // (i.e., you can't swipe again and get immediate response)
  let isResponsive = true;
  let responseLatency = 0;
  
  const secondSwipeTime = scrollStartTime + 100; // try swipe 100ms later
  
  if (Date.now() >= secondSwipeTime) {
    const canSwipeAgain = await this.canRespondToInput();
    if (!canSwipeAgain) {
      responseLatency = Date.now() - secondSwipeTime;
    }
  }
  
  // Assertion: scroll remains responsive (UI thread not blocked)
  expect(responseLatency).toBeLessThan(100); // should respond within 100ms
}
```

---

## Battery Drain by Component

Break down battery usage by component (CPU, screen, network, GPS).

```typescript
@testCase('MOBILE-PERF-701')
async measureBatteryDrainByComponent(): Promise<void> {
  // Precondition: start with 100% battery
  const initialBattery = 100;
  
  // Action: run app with various features for 30 minutes
  await this.launchApp();
  
  const breakdown = await this.getDetailedBatteryMetrics({
    duration: 30 * 60 * 1000 // 30 minutes
  });
  
  // breakdown includes:
  // - CPU drain
  // - Screen drain
  // - Network drain
  // - GPS drain
  // - etc.
  
  // Assertion: each component within SLA
  expect(breakdown.cpu).toBeLessThan(10); // CPU < 10%
  expect(breakdown.screen).toBeLessThan(20); // Screen < 20% (most power-hungry)
  expect(breakdown.network).toBeLessThan(5); // Network < 5%
}
```

---

## Network Latency Simulation

Measure app behavior under high-latency conditions.

```typescript
@testCase('MOBILE-PERF-801')
async testUIUnderHighLatency(): Promise<void> {
  // Precondition: set network latency to 500ms (intercontinental)
  await this.setNetworkLatency(500);
  
  // Action: perform API call
  const actionStartTime = Date.now();
  
  await this.navigateTo('/search');
  await this.typeInSearchField('test');
  await this.waitForSearchResults();
  
  const actionEndTime = Date.now();
  
  // Assertion: UI shows loading state (doesn't freeze)
  const loadingIndicatorVisible = await this.wasLoadingIndicatorVisible();
  expect(loadingIndicatorVisible).toBe(true);
  
  // Assertion: total time reasonable (500ms latency + processing)
  expect(actionEndTime - actionStartTime).toBeLessThan(3000); // 3 seconds max
}
```

---

## Thermal Management

Monitor thermal state and detect excessive heat.

```typescript
@testCase('MOBILE-PERF-901')
async detectThermalThrottling(): Promise<void> {
  // Precondition: monitor thermal state
  const thermalMonitor = await this.startThermalMonitoring();
  
  // Action: heavy workload (render complex graphics, video encoding, etc.)
  await this.navigateTo('/graphics-benchmark');
  await this.runBenchmark({ duration: 5 * 60 * 1000 }); // 5 minutes
  
  const thermalMetrics = await this.stopThermalMonitoring();
  
  // Check if thermal throttling triggered
  const wasThrottled = thermalMetrics.throttlingOccurred;
  
  // Assertion: no excessive throttling (or document if expected)
  // This is often platform-dependent; document the SLA
  expect(wasThrottled).toBe(false); // or accept minor throttling
}
```

---

## Performance SLA Template

Every mobile performance test should include measurable SLAs:

```typescript
interface PerformanceSLA {
  // Battery
  maxBatteryDrainPerMinute: number;       // e.g., 0.5%
  maxBatteryDrainFor10MinVideo: number;   // e.g., 8%
  
  // Memory
  maxRSS: number;                         // e.g., 80MB
  maxMemoryGrowthPerNavigation: number;   // e.g., 500KB
  
  // CPU
  maxAverageCPUUsage: number;              // e.g., 50%
  maxFrameDropRatio: number;               // e.g., 0.05 (5%)
  
  // Startup
  maxColdStartTime: number;                // e.g., 2000ms
  maxWarmStartTime: number;                // e.g., 500ms
  
  // Network
  maxDataUsagePerPageLoad: number;         // e.g., 2MB
  maxAPIRequestsPerPageLoad: number;       // e.g., 10
  
  // Responsiveness
  maxInputLatency: number;                 // e.g., 500ms
  maxScrollLatency: number;                // e.g., 100ms
}
```

---

## Summary

- **Battery**: Measure drain rate, compare screen-on vs. screen-off, validate video playback SLA
- **Memory**: Detect leaks via repeated navigation/image loading, validate resident footprint
- **CPU**: Measure usage during scrolling, detect frame drops, validate animation smoothness
- **Startup**: Measure cold and warm start time, validate SLA thresholds
- **Network**: Count API calls, measure data transfer, verify image compression
- **Latency**: Measure input-to-display latency, scroll responsiveness
- **Thermal**: Detect thermal throttling under sustained load

Every performance test must include an explicit SLA threshold. "Good performance" is not testable; "battery drain ≤ 0.5% per minute" is.
