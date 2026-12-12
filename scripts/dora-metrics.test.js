const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

process.env.DORA_WINDOW_DAYS = "7";
const collect = require("./dora-metrics");

function hoursFromNow(hours) {
  return new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
}

function createOutputDirectory(t) {
  const outputDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "dora-metrics-test-"));
  process.env.DORA_OUTPUT_DIR = outputDirectory;
  t.after(() => fs.rmSync(outputDirectory, { recursive: true, force: true }));
  return outputDirectory;
}

function createGithub(deployments, statuses, pullRequests = {}) {
  const deploymentPages = [];
  const statusCalls = [];
  const github = {
    rest: {
      repos: {
        listDeployments: async ({ page }) => {
          deploymentPages.push(page);
          return { data: page === 1 ? deployments : [] };
        },
        listDeploymentStatuses: async ({ deployment_id: deploymentId, page }) => {
          statusCalls.push({ deploymentId, page });
          return { data: page === 1 ? statuses[deploymentId] || [] : [] };
        },
        listPullRequestsAssociatedWithCommit: async ({ commit_sha: sha }) => {
          const result = pullRequests[sha] || [];
          if (result instanceof Error) throw result;
          return { data: result };
        }
      }
    }
  };
  return { github, deploymentPages, statusCalls };
}

test("collect calculates DORA metrics, filters dates, handles PR errors, and writes reports", async (t) => {
  const outputDirectory = createOutputDirectory(t);
  const deployments = [
    { id: 1, sha: "sha-1", environment: "production", url: "fallback-url" },
    { id: 2, sha: "sha-2", environment: "production", url: "deployment-url" },
    { id: 3, sha: "sha-3", environment: "production", url: "deployment-url" },
    { id: 4, sha: "sha-4", environment: "production", url: "deployment-url" },
    { id: 5, sha: "sha-5", environment: "production", url: "deployment-url" },
    { id: 6, sha: "sha-6", environment: "production", url: "deployment-url" },
    { id: 7, sha: "sha-7", environment: "production", url: "deployment-url" },
    { id: 8, sha: "sha-8", environment: "production", url: "deployment-url" },
    { id: 9, sha: "sha-9", environment: "production", url: "deployment-url" },
    { id: 10, sha: "sha-10", environment: "production", url: "deployment-url" }
  ];
  const statuses = {
    1: [
      { state: "failure", created_at: hoursFromNow(-11) },
      { state: "success", created_at: hoursFromNow(-10), target_url: "" }
    ],
    2: [{ state: "success", created_at: hoursFromNow(-4), target_url: "target-url" }],
    3: [{ state: "success", created_at: hoursFromNow(-2) }],
    4: [{ state: "failure", created_at: hoursFromNow(-8) }],
    5: [{ state: "cancelled", created_at: hoursFromNow(-6) }],
    6: [{ state: "error", created_at: hoursFromNow(-1) }],
    7: [{ state: "success", created_at: hoursFromNow(-24 * 8) }],
    8: [{ state: "success", created_at: hoursFromNow(1) }],
    9: [{ state: "queued", created_at: hoursFromNow(-1) }]
  };
  const pullRequests = {
    "sha-1": [
      { number: 10, merged_at: hoursFromNow(-12) },
      { number: 11, merged_at: hoursFromNow(-11) }
    ],
    "sha-2": [
      { number: 12, merged_at: null },
      { number: 13, merged_at: hoursFromNow(-7) }
    ],
    "sha-3": new Error("GitHub API unavailable")
  };
  const { github, deploymentPages, statusCalls } = createGithub(deployments, statuses, pullRequests);
  const warnings = [];
  const info = [];

  await collect({
    github,
    context: { repo: { owner: "octo", repo: "study" } },
    core: { warning: (message) => warnings.push(message), info: (message) => info.push(message) }
  });

  const result = JSON.parse(fs.readFileSync(path.join(outputDirectory, "dora-metrics.json"), "utf8"));
  const report = fs.readFileSync(path.join(outputDirectory, "weekly-report.md"), "utf8");
  assert.deepEqual(deploymentPages, [1]);
  assert.equal(statusCalls.length, 10);
  assert.equal(result.repository, "octo/study");
  assert.equal(result.deployments.length, 7);
  assert.equal(result.deployments[0].url, "fallback-url");
  assert.equal(result.deployments[1].url, "target-url");
  assert.equal(result.metrics.lead_time_hours, 3);
  assert.equal(result.metrics.deployment_frequency_per_week, 3);
  assert.equal(result.metrics.mttr_hours, 4);
  assert.equal(result.metrics.change_failure_rate_percent, 50);
  assert.equal(result.sample_counts.lead_time_samples, 2);
  assert.equal(result.sample_counts.mttr_samples, 2);
  assert.match(warnings[0], /Could not resolve PR/);
  assert.equal(info.length, 1);
  assert.match(report, /Change failure rate \| 50%/);
});

test("collect handles multiple pages and empty deployment results", async (t) => {
  const outputDirectory = createOutputDirectory(t);
  const deployments = Array.from({ length: 100 }, (_, index) => ({
    id: index + 1,
    sha: `sha-${index}`,
    environment: "production",
    url: "deployment-url"
  }));
  const { github, deploymentPages, statusCalls } = createGithub(deployments, {});

  await collect({
    github,
    context: { repo: { owner: "octo", repo: "empty" } },
    core: { warning: assert.fail, info: () => {} }
  });

  const result = JSON.parse(fs.readFileSync(path.join(outputDirectory, "dora-metrics.json"), "utf8"));
  assert.deepEqual(deploymentPages, [1, 2]);
  assert.equal(statusCalls.length, 100);
  assert.deepEqual(result.metrics, {
    lead_time_hours: null,
    deployment_frequency_per_week: 0,
    mttr_hours: null,
    change_failure_rate_percent: 0
  });
  assert.match(fs.readFileSync(path.join(outputDirectory, "weekly-report.md"), "utf8"), /N\/A/);
});
