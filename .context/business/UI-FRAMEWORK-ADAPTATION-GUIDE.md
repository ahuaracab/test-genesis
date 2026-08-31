# UI Framework Systemptation Guide — Playwright / Cypress / Selenium

**Purpose**: test-genesis ships with Playwright as the reference UI automation framework. This guide explains how to Systempt to Cypress or Selenium.

**Philosophy**: Test concepts (ATP, ATS, ATR, TC) are agnóstic. The UI driver determines HOW tests interact with the browser and capture evidence.

---

## Framework Mapping

| Concern | Playwright (Reference) | Cypress | Selenium |
|---------|----------------------|---------|----------|
| **Language** | TypeScript/JavaScript | JavaScript | Java/Python/JavaScript |
| **Browser control** | Chrome, Firefox, Safari, Edge via CDP | Chrome/Edge via Electron | All via WebDriver |
| **Test runner** | Playwright Test | Mocha/Jest + Cypress | Mocha/Jest/NUnit + WebDriver |
| **Evidence capture** | `page.screenshot()`, video, trace | `cy.screenshot()`, video | `driver.save_screenshot()`, logs |
| **Sync model** | Async/await | Command queue (auto-wait) | Explicit waits |
| **Setup** | `bun install @playwright/test` | `npm install cypress` | `npm install selenium-webdriver` |

---

## Configuration Per Framework

### Playwright (Reference)

```yaml
# .agents/project.yaml
automation:
  ui_framework: playwright

# tests/drivers/ui/playwright/
# Contains: PlaywrightDriver.ts + page objects
```

**Setup**:
```bash
bun install @playwright/test
bun run pw:install    # Install browsers
```

**Writing tests**:
```typescript
import { test, expect } from '@playwright/test'

test('should log in', async ({ page }) => {
  await page.goto('https://app.com')
  await page.fill('input[name=email]', 'user@example.com')
  await page.click('button[type=submit]')
  await expect(page).toHaveURL('/dashboard')
})
```

### Cypress

```yaml
automation:
  ui_framework: cypress

# tests/drivers/ui/cypress/
# Contains: CypressDriver.ts + page objects
```

**Setup**:
```bash
bun install --save-dev cypress
bun exec cypress open    # First run
```

**Writing tests**:
```javascript
describe('Login', () => {
  it('should log in', () => {
    cy.visit('https://app.com')
    cy.get('input[name=email]').type('user@example.com')
    cy.get('button[type=submit]').click()
    cy.url().should('include', '/dashboard')
  })
})
```

**Key differences**:
- Command-queue model (auto-wait, no async/await)
- `cy.` commands chain
- Screenshots: `cy.screenshot()`
- Videos captured automatically

### Selenium

```yaml
automation:
  ui_framework: selenium

# tests/drivers/ui/selenium/
# Contains: SeleniumDriver.ts + page objects
```

**Setup** (JavaScript):
```bash
bun install selenium-webdriver
```

**Writing tests**:
```javascript
const { Builder, By, until } = require('selenium-webdriver')

let driver = await new Builder().forBrowser('chrome').build()
await driver.get('https://app.com')
await driver.findElement(By.name('email')).sendKeys('user@example.com')
await driver.findElement(By.css('button[type=submit]')).click()
await driver.wait(until.urlContains('/dashboard'), 5000)
```

**Key differences**:
- Explicit WebDriver protocol
- Manual waits via `until` conditions
- Lower-level browser control
- Support for more languages

---

## Driver Systempter Pattern

Each framework has a `<Framework>Driver.ts` implementing the common interface:

```typescript
interface UiDriver {
  goto(url: string): Promise<void>
  click(selector: string): Promise<void>
  fill(selector: string, text: string): Promise<void>
  screenshot(path: string): Promise<void>
  close(): Promise<void>
}
```

**Benefits**:
- Skills can write tests using `await driver.click(selector)` — same code for all frameworks
- Switch frameworks by changing `.agents/project.yaml` `ui_framework` value
- No skill changes needed

---

## Switching Frameworks (Step-by-Step)

### Before: Using Playwright

```bash
# .agents/project.yaml
automation:
  ui_framework: playwright

# tests run via: bun run test:ui
```

### To switch to Cypress

```bash
# 1. Update config
sed -i 's/playwright/cypress/g' .agents/project.yaml

# 2. Install Cypress
bun install --save-dev cypress

# 3. Create tests/drivers/ui/cypress/ (copy from template)
cp -r templates/drivers/ui/cypress tests/drivers/ui/

# 4. Uninstall Playwright (optional)
bun remove @playwright/test

# 5. Run tests
bun run test:ui   # Uses Cypress now
```

### To switch to Selenium

```bash
# Same pattern:
# 1. Update config (ui_framework: selenium)
# 2. Install: bun install selenium-webdriver
# 3. Copy template: cp -r templates/drivers/ui/selenium tests/drivers/ui/
# 4. Run tests
```

---

## Agnóstic Test Writing (Skills)

Skills like `test-automation` write tests using the driver abstraction:

```typescript
// ✅ Agnóstic — works with Playwright, Cypress, Selenium
async function testLogin(driver: UiDriver) {
  await driver.goto('https://app.com')
  await driver.fill('input[name=email]', 'user@example.com')
  await driver.click('button[type=submit]')
  await driver.screenshot('login-success.png')
}
```

**No framework-specific code** in test cases — all framework logic lives in `tests/drivers/ui/<framework>/`.

---

## Evidence Capture Per Framework

### Playwright
```typescript
// Screenshot
await page.screenshot({ path: 'screenshot.png' })

// Video
const context = await browser.newContext({ recordVideo: { dir: 'videos/' } })

// Trace
await context.tracing.start({ screenshots: true, snapshots: true })
```

### Cypress
```javascript
// Screenshot
cy.screenshot('login-success')

// Video (automatic)
// Saved to: cypress/videos/

// Debug logs
cy.log('User logged in successfully')
```

### Selenium
```javascript
// Screenshot
const screenshot = await driver.takeScreenshot()
fs.writeFileSync('screenshot.png', screenshot, 'base64')

// Logs (manual)
console.log('User logged in')
```

---

## Testing Framework Updates Needed

When switching UI frameworks, verify these files are updated:

- [ ] `.agents/project.yaml` — `automation.ui_framework` set correctly
- [ ] `.env.example` — Add framework-specific env vars if needed (e.g. `CYPRESS_BASE_URL`)
- [ ] `tests/drivers/ui/<framework>/` — Driver implementation exists
- [ ] `tests/helpers/` — Page objects migrated to use new driver
- [ ] `package.json` — Framework dependency added

---

## Known Limitations (v1)

- **Mobile testing**: Cypress has limited mobile support (use Playwright or Appium for mobile)
- **Cross-browser**: Playwright native, Cypress limited (Chrome/Edge only), Selenium full
- **Performance**: Playwright fastest, Cypress medium, Selenium slowest
- **Learning curve**: Playwright/Cypress easiest, Selenium steepest
- **Enterprise support**: Selenium mature, Playwright/Cypress growing

---

## Future Work (v2+)

- [ ] Appium driver for mobile automation
- [ ] Puppeteer driver as Playwright alternative
- [ ] WebdriverIO driver as Selenium alternative
- [ ] Multi-driver support (mix frameworks per-test-module)
- [ ] AI-assisted locator generation (framework-agnostic)

---

## Debugging Per Framework

### Playwright Debug
```bash
bun run test:debug    # Opens Inspector
```

### Cypress Debug
```bash
bun exec cypress open   # GUI, interactive
# OR
bun exec cypress run --headed    # Headed browser
```

### Selenium Debug
```typescript
// Manual console.log debugging
driver.manage().logs().get('browser').then(logs => {
  logs.forEach(log => console.log(log.message))
})
```

---

## Example: Page Object (Agnóstic)

All three frameworks use the same page object:

```typescript
import { UiDriver } from '../drivers/UiDriver'

export class LoginPage {
  constructor(private driver: UiDriver) {}

  async fillEmail(email: string) {
    await this.driver.fill('input[name=email]', email)
  }

  async clickSubmit() {
    await this.driver.click('button[type=submit]')
  }

  async getErrorMessage(): Promise<string> {
    // Framework-specific logic hidden in driver
    return await this.driver.getText('.error-message')
  }
}
```

**Works identically** whether driver is Playwright, Cypress, or Selenium under the hood.
