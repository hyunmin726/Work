const fs = require("node:fs");
const path = require("node:path");

function readJson(filename, required = true) {
  if (!fs.existsSync(filename)) {
    if (required) throw new Error(`Required scan report not found: ${filename}`);
    return null;
  }

  try {
    return JSON.parse(fs.readFileSync(filename, "utf8"));
  } catch (error) {
    throw new Error(`Could not parse scan report ${filename}: ${error.message}`);
  }
}

function markdownValue(value) {
  return String(value ?? "unknown").replace(/[\\`*_{}[\]()#+.!|>~-]/g, "\\$&").replace(/\s+/g, " ");
}

function getNpmAuditFindings(report) {
  if (report.error) {
    throw new Error(`npm audit failed: ${report.error.summary || report.error.message || report.error.code}`);
  }
  if (!report.metadata || !report.metadata.vulnerabilities || !report.vulnerabilities) {
    throw new Error("npm audit report is missing vulnerability metadata");
  }

  return Object.entries(report.vulnerabilities).map(([name, finding]) => ({
    name,
    severity: finding.severity,
    range: finding.range,
    fixAvailable: finding.fixAvailable,
    via: Array.isArray(finding.via)
      ? finding.via.map((entry) => typeof entry === "string" ? entry : entry.title || entry.name)
      : []
  }));
}

function getSnykFindings(report) {
  if (report.error) throw new Error(`Snyk scan failed: ${report.error}`);
  if (!Array.isArray(report.vulnerabilities)) {
    throw new Error("Snyk report is missing its vulnerabilities list");
  }

  return report.vulnerabilities.map((finding) => ({
    name: finding.packageName,
    severity: finding.severity,
    title: finding.title,
    version: finding.version,
    fixedIn: Array.isArray(finding.fixedIn) ? finding.fixedIn.join(", ") : finding.fixedIn,
    url: finding.url
  }));
}

function renderFindings(title, findings, formatFinding) {
  if (findings.length === 0) return `### ${title}\n\nNo vulnerabilities found.\n`;
  return [
    `### ${title} (${findings.length})`,
    "",
    ...findings.map((finding) => `- ${formatFinding(finding)}`),
    ""
  ].join("\n");
}

function buildReport(npmAudit, snykReport) {
  const npmFindings = getNpmAuditFindings(npmAudit);
  const snykFindings = snykReport ? getSnykFindings(snykReport) : null;
  const hasFindings = npmFindings.length > 0 || (snykFindings !== null && snykFindings.length > 0);
  const scansComplete = snykFindings !== null;

  const sections = [
    "# Automated dependency security scan",
    "",
    `- npm audit: ${npmFindings.length} affected package(s)`,
    `- Snyk: ${scansComplete ? `${snykFindings.length} finding(s)` : "not configured (add the SNYK_TOKEN repository secret)"}`,
    "",
    renderFindings("npm audit", npmFindings, (finding) => {
      const via = finding.via.length ? `; advisory: ${finding.via.map(markdownValue).join(", ")}` : "";
      const fix = finding.fixAvailable ? "; fix available" : "";
      return `\`${markdownValue(finding.name)}\` — ${markdownValue(finding.severity)}; affected: ${markdownValue(finding.range)}${fix}${via}`;
    })
  ];

  if (scansComplete) {
    sections.push(renderFindings("Snyk", snykFindings, (finding) => {
      const version = finding.version ? `@${markdownValue(finding.version)}` : "";
      const fix = finding.fixedIn ? `; fixed in ${markdownValue(finding.fixedIn)}` : "";
      const link = finding.url ? `; ${markdownValue(finding.url)}` : "";
      return `\`${markdownValue(finding.name)}${version}\` — ${markdownValue(finding.severity)}: ${markdownValue(finding.title)}${fix}${link}`;
    }));
  } else {
    sections.push("Snyk was not run because the `SNYK_TOKEN` repository secret is not configured.\n");
  }

  const runUrl = process.env.GITHUB_SERVER_URL && process.env.GITHUB_REPOSITORY && process.env.GITHUB_RUN_ID
    ? `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`
    : null;
  if (runUrl) sections.push(`Scan run: ${runUrl}\n`);

  return { body: sections.join("\n"), hasFindings, scansComplete };
}

function main() {
  const [npmAuditPath, snykPath] = process.argv.slice(2);
  if (!npmAuditPath || !snykPath) {
    throw new Error("Usage: node report-security-findings.js <npm-audit.json> <snyk-report.json>");
  }

  const npmAudit = readJson(npmAuditPath);
  const snykReport = process.env.SNYK_TOKEN ? readJson(snykPath, false) : null;
  if (process.env.SNYK_TOKEN && !snykReport) {
    throw new Error("Snyk token is configured, but the Snyk report was not created");
  }

  const result = buildReport(npmAudit, snykReport);
  fs.writeFileSync(path.resolve("security-scan-report.md"), result.body);

  const output = process.env.GITHUB_OUTPUT;
  if (!output) throw new Error("GITHUB_OUTPUT is not set");
  fs.appendFileSync(output, `has_findings=${result.hasFindings}\nscans_complete=${result.scansComplete}\n`);
}

if (require.main === module) {
  try {
    main();
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  }
}

module.exports = { buildReport, getNpmAuditFindings, getSnykFindings };
