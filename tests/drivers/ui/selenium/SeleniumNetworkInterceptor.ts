import type { InterceptedExchange, InterceptHandle, InterceptRule, NetworkInterceptor } from "@drivers/ui/UiDriver";
import { UnsupportedFeatureError } from "@drivers/ui/UiDriver";

/**
 * Layer 3 (framework-specific).
 *
 * The classic W3C WebDriver protocol (which Selenium — and, by extension, Appium via the
 * same protocol — speaks to the browser/device) has no native network-interception
 * primitive: no CDP-style request/response hooking, no way to stub or await a specific
 * HTTP exchange from the driver session itself. Achieving that on Selenium requires
 * fronting the browser with an external proxy (e.g. BrowserMob Proxy, mitmproxy) that sits
 * outside the WebDriver session and is configured via browser capabilities — that is a
 * meaningfully different integration (proxy lifecycle, port management, cert trust) and is
 * out of scope for this v1 adapter.
 *
 * Both methods therefore throw immediately rather than silently no-op, so a Domain
 * Component relying on `driver.network` fails loudly at the call site instead of hanging
 * or producing a false negative. A test/Business Component that genuinely needs network
 * interception should run under the Playwright (or Cypress) adapter instead.
 */
export class SeleniumNetworkInterceptor implements NetworkInterceptor {
  register(_rule: InterceptRule): InterceptHandle {
    throw new UnsupportedFeatureError("network interception", "selenium");
  }

  async waitFor<TReq = unknown, TRes = unknown>(
    _handle: InterceptHandle,
    _action: () => Promise<void>,
    _opts?: { timeout?: number }
  ): Promise<InterceptedExchange<TReq, TRes>> {
    throw new UnsupportedFeatureError("network interception", "selenium");
  }
}
