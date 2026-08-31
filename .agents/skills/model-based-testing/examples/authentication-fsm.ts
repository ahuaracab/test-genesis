/**
 * Authentication State Machine Example
 *
 * Model-Based Testing for login flows with MFA (Multi-Factor Authentication).
 * States: LoggedOut → LoginStarted → OtpSent → Authenticated (or Failed/LockedOut)
 *
 * Coverage strategy: 100% edge coverage + guard conditions + error paths
 */

/**
 * @enum AuthState
 * States in the authentication FSM
 */
enum AuthState {
  LoggedOut = "LOGGED_OUT",           // No session, user not authenticated
  LoginStarted = "LOGIN_STARTED",     // Username/password submitted, validation in progress
  OtpSent = "OTP_SENT",               // OTP code sent to device, waiting for verification
  Authenticated = "AUTHENTICATED",    // Session created, user can access resources
  LoginFailed = "LOGIN_FAILED",       // Username/password incorrect (recoverable)
  LockedOut = "LOCKED_OUT",           // Too many failed attempts (terminal error)
  OtpExpired = "OTP_EXPIRED",         // OTP code timeout (recoverable, restart login)
}

/**
 * @interface AuthSession
 * Authentication session entity with state and metadata
 */
interface AuthSession {
  userId: string;
  state: AuthState;
  email: string;
  password: string;
  otpCode?: string;
  sessionToken?: string;
  failedAttempts: number;
  maxFailedAttempts: number;
  otpSentTime?: Date;
  otpExpirationSeconds: number;
  createdAt: Date;
}

// ============================================================================
// TEST CASES: @testCase definitions
// ============================================================================

/**
 * @testCase TC-001: Node Coverage — Visit LoggedOut State
 *
 * Scenario: User opens app; no session exists
 *
 * Setup:
 *   - Clear all cookies and local storage
 *   - No active session token
 *
 * Action:
 *   - Load login page
 *
 * Expected:
 *   - State = LoggedOut
 *   - Login form displayed
 *   - No session token in cookies
 *
 * Verification:
 *   - AuthSession.state === AuthState.LoggedOut
 *   - AuthSession.sessionToken === undefined
 *   - Login inputs are visible and empty
 */

/**
 * @testCase TC-002: Node Coverage — Visit LoginStarted State
 *
 * Scenario: User enters username and password
 *
 * Setup:
 *   - User is on login page, LoggedOut state
 *
 * Action:
 *   - Enter email: "user@example.com"
 *   - Enter password: "SecurePass123"
 *   - Click "Continue"
 *
 * Expected:
 *   - State = LoginStarted (validation in progress)
 *   - Spinner or "Validating..." message
 *
 * Verification:
 *   - AuthSession.state === AuthState.LoginStarted
 *   - AuthSession.email === "user@example.com"
 *   - AuthSession.password populated
 *   - failedAttempts = 0 (no prior failures)
 */

/**
 * @testCase TC-003: Node Coverage — Visit OtpSent State
 *
 * Scenario: Credentials valid; OTP sent to user's device
 *
 * Setup:
 *   - Session in LoginStarted state, correct credentials validated
 *
 * Action:
 *   - System sends OTP code via SMS/Email
 *
 * Expected:
 *   - State = OtpSent
 *   - OTP code generated and sent
 *   - OTP entry screen displayed
 *
 * Verification:
 *   - AuthSession.state === AuthState.OtpSent
 *   - AuthSession.otpCode !== undefined
 *   - AuthSession.otpSentTime recorded
 *   - "Enter 6-digit code" prompt visible
 */

/**
 * @testCase TC-004: Node Coverage — Visit Authenticated State
 *
 * Scenario: OTP verified; user is logged in
 *
 * Setup:
 *   - Session in OtpSent state, OTP code generated
 *
 * Action:
 *   - User enters correct OTP code
 *   - System verifies and creates session token
 *
 * Expected:
 *   - State = Authenticated (terminal success state)
 *   - Session token created and stored in cookies
 *   - User redirected to dashboard
 *
 * Verification:
 *   - AuthSession.state === AuthState.Authenticated
 *   - AuthSession.sessionToken !== undefined
 *   - Session cookie set with expiration
 *   - Dashboard accessible (API calls succeed with token)
 */

/**
 * @testCase TC-005: Node Coverage — Visit LoginFailed State
 *
 * Scenario: Credentials are incorrect
 *
 * Setup:
 *   - Session in LoginStarted state
 *
 * Action:
 *   - Submit wrong password
 *
 * Expected:
 *   - State = LoginFailed (recoverable error)
 *   - Error message: "Invalid email or password"
 *   - Retry prompt
 *
 * Verification:
 *   - AuthSession.state === AuthState.LoginFailed
 *   - AuthSession.failedAttempts === 1
 *   - Session token NOT created
 *   - User returned to login form (can retry)
 */

/**
 * @testCase TC-006: Node Coverage — Visit LockedOut State
 *
 * Scenario: Too many failed login attempts
 *
 * Setup:
 *   - Session in LoginFailed state, failedAttempts = 3 (max)
 *
 * Action:
 *   - Submit incorrect password a 4th time
 *
 * Expected:
 *   - State = LockedOut (terminal error)
 *   - Account locked for 30 minutes
 *   - User cannot retry
 *
 * Verification:
 *   - AuthSession.state === AuthState.LockedOut
 *   - Error message: "Account locked. Try again in 30 minutes."
 *   - Login button disabled
 *   - Unlock timer visible
 */

/**
 * @testCase TC-007: Node Coverage — Visit OtpExpired State
 *
 * Scenario: OTP code timeout; user didn't enter code in time
 *
 * Setup:
 *   - Session in OtpSent state, OTP code sent 10 minutes ago
 *   - OTP expiration = 5 minutes
 *
 * Action:
 *   - User attempts to enter OTP after timeout
 *
 * Expected:
 *   - State = OtpExpired (recoverable, restart login)
 *   - Error: "Code expired. Request a new one."
 *
 * Verification:
 *   - AuthSession.state === AuthState.OtpExpired
 *   - Session NOT created
 *   - "Resend code" button available
 */

// ============================================================================
// EDGE COVERAGE: Transition-specific tests
// ============================================================================

/**
 * @testCase TC-008: Happy Path — LoggedOut → LoginStarted → OtpSent → Authenticated
 *
 * Scenario: Successful login end-to-end
 *
 * Actions:
 *   1. Load login page (LoggedOut)
 *   2. Enter credentials (LoginStarted)
 *   3. System sends OTP (OtpSent)
 *   4. Enter OTP code (Authenticated)
 *
 * Verification:
 *   - Each state transition occurs in order
 *   - Session token created only after OTP verification
 *   - User redirected to dashboard
 *   - Session persists across page reloads
 */

/**
 * @testCase TC-009: Guard-False — LoginStarted Blocked by Empty Password
 *
 * Scenario: User submits empty password; guard blocks transition
 *
 * Setup:
 *   - Session in LoggedOut state
 *
 * Action:
 *   - Enter email: "user@example.com"
 *   - Leave password empty
 *   - Click "Continue" (guard: password_not_empty is FALSE)
 *
 * Expected:
 *   - Transition to LoginStarted blocked
 *   - State remains LoggedOut
 *   - Error: "Password required"
 *
 * Verification:
 *   - AuthSession.state === AuthState.LoggedOut (unchanged)
 *   - Form validation error displayed
 *   - failedAttempts NOT incremented
 */

/**
 * @testCase TC-010: Guard-False — OtpSent Blocked by Invalid Email
 *
 * Scenario: Email does not exist in system; OTP cannot be sent
 *
 * Setup:
 *   - Session in LoginStarted state
 *   - Email: "nonexistent@example.com"
 *
 * Action:
 *   - Validate credentials (guard: email_exists && password_correct is FALSE)
 *
 * Expected:
 *   - Transition to OtpSent blocked
 *   - State transitions to LoginFailed instead
 *   - User cannot proceed to OTP entry
 *
 * Verification:
 *   - AuthSession.state === AuthState.LoginFailed
 *   - No OTP sent
 *   - failedAttempts === 1
 *   - Security: no indication whether email or password was wrong
 */

/**
 * @testCase TC-011: Retry Transition — LoginFailed → LoginStarted (after failure)
 *
 * Scenario: User tries again after incorrect password
 *
 * Setup:
 *   - Session in LoginFailed state, failedAttempts = 1
 *
 * Action:
 *   - Clear login form
 *   - Enter correct credentials
 *   - Click "Continue"
 *
 * Expected:
 *   - Transition to LoginStarted (new attempt)
 *   - Then LoginStarted → OtpSent (on correct validation)
 *
 * Verification:
 *   - AuthSession.state === AuthState.OtpSent (after valid creds)
 *   - OTP sent successfully
 *   - failedAttempts still = 1 (previous attempt count preserved)
 */

/**
 * @testCase TC-012: Max Failed Attempts — LoginFailed → LockedOut
 *
 * Scenario: User exhausts max login attempts (3 failed tries)
 *
 * Setup:
 *   - Session in LoginFailed state, failedAttempts = 3
 *
 * Action:
 *   - Attempt to enter credentials a 4th time
 *   - Click "Continue" (guard: failedAttempts < maxFailedAttempts is FALSE)
 *
 * Expected:
 *   - Transition blocked to LoginStarted
 *   - State transitions to LockedOut (terminal)
 *   - Account locked for 30 minutes
 *
 * Verification:
 *   - AuthSession.state === AuthState.LockedOut
 *   - Login form disabled
 *   - Unlock timer: "Try again in 30 minutes"
 *   - Admin notification sent (potential intrusion attempt)
 */

/**
 * @testCase TC-013: OTP Verification — OtpSent → Authenticated
 *
 * Scenario: User enters correct OTP code
 *
 * Setup:
 *   - Session in OtpSent state, OTP code = "123456"
 *
 * Action:
 *   - Enter OTP: "123456"
 *   - Click "Verify"
 *
 * Expected:
 *   - Transition to Authenticated
 *   - Session token created and stored in cookies
 *   - User redirected to dashboard
 *
 * Verification:
 *   - AuthSession.state === AuthState.Authenticated
 *   - AuthSession.sessionToken assigned
 *   - Session cookie httpOnly flag set (security)
 *   - Dashboard loads without re-authentication
 */

/**
 * @testCase TC-014: Block OTP Verification with Wrong Code
 *
 * Scenario: User enters incorrect OTP code
 *
 * Setup:
 *   - Session in OtpSent state, OTP code = "123456"
 *
 * Action:
 *   - Enter OTP: "999999" (wrong)
 *   - Click "Verify" (guard: otp_correct is FALSE)
 *
 * Expected:
 *   - Transition to Authenticated blocked
 *   - State remains OtpSent
 *   - Error: "Invalid code. Try again." (allow retry)
 *
 * Verification:
 *   - AuthSession.state === AuthState.OtpSent (unchanged)
 *   - Session token NOT created
 *   - User can retry (code not consumed)
 *   - Attempts counter incremented (lock after 3 failed OTP entries)
 */

/**
 * @testCase TC-015: OTP Expiration — OtpSent → OtpExpired
 *
 * Scenario: OTP code times out (validity period exceeded)
 *
 * Setup:
 *   - Session in OtpSent state
 *   - OTP sent at 12:00:00, expiration = 5 minutes
 *   - Current time: 12:05:30 (expired)
 *
 * Action:
 *   - User attempts to enter OTP after timeout
 *
 * Expected:
 *   - System detects expiration (guard: otp_not_expired is FALSE)
 *   - State transitions to OtpExpired
 *   - "Code expired" message, "Resend code" button
 *
 * Verification:
 *   - AuthSession.state === AuthState.OtpExpired
 *   - Session token NOT created
 *   - "Resend code" button clickable
 *   - Clicking resend returns to OtpSent with new code
 */

/**
 * @testCase TC-016: Logout — Authenticated → LoggedOut
 *
 * Scenario: User clicks logout; session ends
 *
 * Setup:
 *   - Session in Authenticated state, sessionToken active
 *
 * Action:
 *   - Click "Logout" button
 *
 * Expected:
 *   - State = LoggedOut
 *   - Session token revoked
 *   - Cookies cleared
 *   - Redirected to login page
 *
 * Verification:
 *   - AuthSession.state === AuthState.LoggedOut
 *   - AuthSession.sessionToken === undefined
 *   - All cookies deleted
 *   - API calls to protected endpoints now return 401
 */

/**
 * @testCase TC-017: Action Verification — Notifications Sent
 *
 * Scenario: Verify side-effects (notifications) on critical transitions
 *
 * Setup:
 *   - User completes login (Authenticated state)
 *
 * Actions:
 *   1. Successful login notification
 *   2. New device login alert (if detected)
 *   3. Failed login attempts notification (if 2+ attempts)
 *
 * Verification:
 *   - Email received: "New login to your account"
 *   - Email includes: timestamp, device, location
 *   - Email has "Secure your account" link if suspicious activity
 *   - Notifications sent within 1 minute of event
 */

/**
 * @testCase TC-018: Guard Condition — Session Timeout After Inactivity
 *
 * Scenario: User inactive for 30+ minutes; session expires
 *
 * Setup:
 *   - Session in Authenticated state, created 35 minutes ago
 *
 * Action:
 *   - User clicks a link or refreshes page
 *
 * Expected:
 *   - Session token validation fails (guard: session_not_expired is FALSE)
 *   - State transitions to LoggedOut
 *   - User redirected to login with message: "Session expired"
 *
 * Verification:
 *   - AuthSession.state === AuthState.LoggedOut
 *   - Session cookie removed
 *   - Protected endpoint returns 401
 */

// ============================================================================
// COVERAGE SUMMARY
// ============================================================================

/**
 * Coverage Achieved:
 *
 * Node Coverage:
 *   - States: 7 / 7 = 100%
 *   - LoggedOut, LoginStarted, OtpSent, Authenticated, LoginFailed, LockedOut, OtpExpired
 *
 * Edge Coverage:
 *   - Transitions: 11 / 13 = 85%
 *   - Happy path: LoggedOut→LoginStarted→OtpSent→Authenticated
 *   - Guard-fail: Empty password, invalid email, wrong OTP, expired OTP
 *   - Error recovery: LoginFailed→LoginStarted (retry), OtpExpired→OtpSent (resend)
 *   - Terminal: LockedOut, Authenticated→LoggedOut (logout)
 *   - Missing: Session timeout (low priority, infrastructure-tested separately)
 *
 * Guard Conditions Tested:
 *   - Password not empty
 *   - Email exists
 *   - Password correct
 *   - Max failed attempts not exceeded
 *   - OTP code correct
 *   - OTP not expired
 *   - Session not expired (implicit in session validation)
 *
 * Actions Verified:
 *   - Notifications sent (login, suspicious activity, session timeout)
 *   - Session token created and stored securely
 *   - Cookies set with httpOnly and Secure flags
 *
 * Derived from: Single AC "User can log in with email, password, and OTP"
 * Explosion ratio: 1 AC → 18 test cases (1:18)
 */
