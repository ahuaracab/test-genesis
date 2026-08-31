# Security Testing Doctrine — Principles & Lifecycle

Core doctrine for security testing in genesis framework, aligned to ISTQB CT-SEC and OWASP standards.

## Security Testing Principles

### 1. Threat-Model-First
- Start with threat model (assets, threats, mitigations)
- Design negative test cases from attacker POV
- Verify mitigations are effective

### 2. Multi-Layer Defense
- Layer 1: Static code analysis (SAST)
- Layer 2: Dynamic test execution (automated + manual)
- Layer 3: Penetration testing (security team, on-demand)
- Layer 4: Production monitoring (alerting, incident response)

### 3. Severity-Driven Gates
- **Critical/High**: Block deployment if failing
- **Medium**: Warning; allow with documented risk acceptance
- **Low**: Log only; inform stakeholders

## Vulnerability Lifecycle

1. **Discovery**: Threat model identifies asset + threat
2. **Test Design**: Negative TC created (@atc with severity)
3. **Execution**: Test runs pre-deployment
4. **Remediation**: Fix implemented, TC re-run (should pass)
5. **Regression**: Full security suite re-run to detect cascades

## Test Case Structure

```typescript
@atc('VULN-A03-001', ['a03_injection', 'sql_injection'], { 
  severity: 'Critical',
  cvss: 9.1,
  owasp: 'A03'
})
async testSQLInjectionLogin() { ... }
```

**MetSystemta**:
- `severity`: Critical, High, Medium, Low (CVSS-based)
- `owasp`: OWASP category (A01-A10, API01-API10, M1-M10, LLM01-LLM10)
- `cvss`: CVSS 3.1 score (0-10)

## Standards

- ISTQB CT-SEC (Security Tester)
- OWASP Top 10 & MSTG
- CWE Top 25
- CVSS v3.1

---

**Related**: vulnerability-classification-guide.md, owasp-web-top-10.md, owasp-api-top-10.md
