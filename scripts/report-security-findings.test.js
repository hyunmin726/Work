const assert = require("node:assert/strict");
const test = require("node:test");
const { buildReport } = require("./report-security-findings");

test("security report includes npm and Snyk findings", () => {
  const result = buildReport({
    metadata: { vulnerabilities: { total: 1 } },
    vulnerabilities: {
      example: {
        severity: "high",
        range: "<2.0.0",
        fixAvailable: true,
        via: [{ title: "Example advisory" }]
      }
    }
  }, {
    ok: false,
    vulnerabilities: [{
      packageName: "example",
      version: "1.0.0",
      severity: "high",
      title: "Example Snyk advisory",
      fixedIn: ["2.0.0"],
      url: "https://example.invalid/advisory"
    }]
  });

  assert.equal(result.hasFindings, true);
  assert.equal(result.scansComplete, true);
  assert.match(result.body, /npm audit \(1\)/);
  assert.match(result.body, /Snyk \(1\)/);
  assert.match(result.body, /Example Snyk advisory/);
});

test("missing Snyk report is incomplete and cannot resolve findings", () => {
  const result = buildReport({
    metadata: { vulnerabilities: { total: 0 } },
    vulnerabilities: {}
  }, null);

  assert.equal(result.hasFindings, false);
  assert.equal(result.scansComplete, false);
  assert.match(result.body, /SNYK_TOKEN/);
});

test("markdown values are escaped before adding untrusted package data to an issue", () => {
  const result = buildReport({
    metadata: { vulnerabilities: { total: 1 } },
    vulnerabilities: {
      "| injected |": {
        severity: "high",
        range: "<1.0.0",
        fixAvailable: false,
        via: []
      }
    }
  }, { vulnerabilities: [] });

  assert.ok(result.body.includes("\\| injected \\|"));
  assert.equal(result.scansComplete, true);
});
