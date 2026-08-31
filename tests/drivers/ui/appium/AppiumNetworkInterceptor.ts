import type { InterceptedExchange, InterceptHandle, InterceptRule, NetworkInterceptor } from "@drivers/ui/UiDriver";
import { UnsupportedFeatureError } from "@drivers/ui/UiDriver";

/**
 * Layer 3 (framework-specific).
 *
 * Appium speaks the classic W3C WebDriver protocol (the same protocol as Selenium — see
 * `SeleniumNetworkInterceptor`'s doc comment, which this mirrors) to the Appium server,
 * which in turn drives the device/emulator via each platform's native automation engine
 * (XCUITest on iOS, UiAutomator2/Espresso on Android). None of those layers expose a
 * native request/response interception primitive to the WebDriver client — there is no
 * CDP-style hook here even in mobile-web/browser mode, because Appium's browser contexts
 * are driven through the same classic protocol, not through CDP.
 *
 * Achieving network interception on a real device/emulator requires an external proxy
 * (e.g. mitmproxy) configured at the OS/network level of the device — a meaningfully
 * different integration (device proxy configuration, cert trust on the device) and out of
 * scope for this v1 adapter. Both methods throw immediately rather than silently no-op, so
 * a Domain Component relying on `driver.network` fails loudly at the call site. A
 * test/Business Component that genuinely needs network interception should run under the
 * Playwright (or Cypress) adapter instead.
 */
export class AppiumNetworkInterceptor implements NetworkInterceptor {
  register(_rule: InterceptRule): InterceptHandle {
    throw new UnsupportedFeatureError("network interception", "appium");
  }

  async waitFor<TReq = unknown, TRes = unknown>(
    _handle: InterceptHandle,
    _action: () => Promise<void>,
    _opts?: { timeout?: number }
  ): Promise<InterceptedExchange<TReq, TRes>> {
    throw new UnsupportedFeatureError("network interception", "appium");
  }
}
