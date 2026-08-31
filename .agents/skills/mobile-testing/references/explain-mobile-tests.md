# Explaining Mobile Tests — Communication & Evidence

Guide for communicating mobile test results to stakeholders (PO, dev, QA lead).

## Test Result Communication

When a mobile test fails or passes, explain:
- **What was tested**: Feature name, platform (iOS/Android), device type
- **How it was tested**: Automation tool (Detox, Appium), test type (smoke, regression, etc.)
- **What happened**: Expected vs actual behavior
- **Why it matters**: Impact on user experience, business risk

## Evidence Artifacts

Collect and share:
- **Screenshots**: Before/after states for UI tests
- **Videos**: Full test execution recording (especially for flaky tests)
- **Logs**: Device logs, test runner output, CI job logs
- **Crash dumps**: For app crashes during testing

## Reporting Standards

Format mobile test reports for:
- **QA Team**: Detailed, technical, with reproduction steps
- **Developers**: Minimal repro, environment details, error logs
- **Product**: Business impact, user-facing issues only, estimated fix time

---

**Standards**: 
- Mobile testing best practices (ISTQB)
- OWASP Mobile Security Testing Guide (MSTG)
