export interface ActionOptions {
  timeout?: number;
  force?: boolean;
}

export interface Locator {
  click(opts?: ActionOptions): Promise<void>;
  fill(value: string, opts?: ActionOptions): Promise<void>;
  isVisible(): Promise<boolean>;
  textContent(): Promise<string | null>;
  waitFor(opts?: { state?: "visible" | "hidden" | "attached" | "detached"; timeout?: number }): Promise<void>;
}

export interface NavigationResult {
  url: string;
  status: number | null;
}

export interface InterceptRule {
  urlPattern: string | RegExp;
  method?: string;
}

export interface InterceptedExchange<TReq = unknown, TRes = unknown> {
  url: string;
  method: string;
  status: number;
  requestBody: TReq | null;
  responseBody: TRes | null;
}

export interface InterceptHandle {
  id: string;
}

/**
 * Deliberately modeled on the "register before act" shape (Cypress-compatible).
 * Playwright implementations resolve the registered rule internally via a deferred
 * wait. Selenium implementations MUST throw UnsupportedFeatureError — the classic
 * WebDriver protocol has no native network-interception primitive; a project that
 * needs it on Selenium must front it with an external proxy, which is out of scope
 * for this adapter. Business Components that depend on interception should prefer the
 * Playwright or Cypress adapter for that specific test.
 */
export interface NetworkInterceptor {
  register(rule: InterceptRule): InterceptHandle;
  waitFor<TReq = unknown, TRes = unknown>(
    handle: InterceptHandle,
    action: () => Promise<void>,
    opts?: { timeout?: number }
  ): Promise<InterceptedExchange<TReq, TRes>>;
}

export class UnsupportedFeatureError extends Error {
  constructor(feature: string, driver: string) {
    super(`${feature} is not supported by the ${driver} UiDriver. See NetworkInterceptor doc comment.`);
    this.name = "UnsupportedFeatureError";
  }
}

export interface UiDriver {
  readonly name: string; // "playwright" | "cypress" | "selenium" | "appium"
  goto(path: string, opts?: { timeout?: number }): Promise<NavigationResult>;
  locator(selector: string): Locator;
  evaluate<T>(fn: (...args: unknown[]) => T, ...args: unknown[]): Promise<T>;
  screenshot(opts?: { path?: string }): Promise<Buffer | void>;
  currentUrl(): Promise<string>;
  readonly network: NetworkInterceptor;
  /** Escape hatch. Only use inside a file marked `// framework-specific`. See AGENTS.md rule 14. */
  readonly raw: unknown;
}
