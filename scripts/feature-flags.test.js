const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const featureFlagsPath = path.resolve(__dirname, "..", "docs", "feature-flags.js");
const featureFlagsSource = fs.readFileSync(featureFlagsPath, "utf8");

function createFeatureFlags(config, search = "", storedUserId = null, storageAvailable = true) {
  const window = {
    FEATURE_FLAGS_CONFIG: config,
    location: { search },
    localStorage: {
      getItem: () => {
        if (!storageAvailable) throw new Error("Storage is blocked");
        return storedUserId;
      }
    }
  };
  new vm.Script(featureFlagsSource, { filename: featureFlagsPath })
    .runInNewContext({ window, URLSearchParams });
  return window.FeatureFlags;
}

test("enabled flags with an empty user list apply to every user", () => {
  const flags = createFeatureFlags({ learningInsights: { enabled: true, users: [] } });

  assert.equal(flags.isEnabled("learningInsights"), true);
});

test("user allowlists enable a flag only for matching URL user IDs", () => {
  const config = { gradePrediction: { enabled: true, users: ["alice"] } };

  assert.equal(createFeatureFlags(config, "?userId=alice").isEnabled("gradePrediction"), true);
  assert.equal(createFeatureFlags(config, "?userId=bob").isEnabled("gradePrediction"), false);
});

test("stored user IDs are used when the URL has no user ID", () => {
  const flags = createFeatureFlags(
    { doraCharts: { enabled: true, users: ["learner-1"] } },
    "",
    "learner-1"
  );

  assert.equal(flags.isEnabled("doraCharts"), true);
});

test("invalid URL user IDs fall back to the anonymous identity", () => {
  const flags = createFeatureFlags(
    { learningInsights: { enabled: true, users: ["anonymous"] } },
    "?userId=not%20valid"
  );

  assert.equal(flags.isEnabled("learningInsights"), true);
});

test("blocked storage and missing configuration fail safely", () => {
  const anonymousFlag = createFeatureFlags(
    { learningInsights: { enabled: true, users: ["anonymous"] } },
    "",
    null,
    false
  );
  const noConfig = createFeatureFlags(undefined);

  assert.equal(anonymousFlag.getUserId(), "anonymous");
  assert.equal(noConfig.isEnabled("learningInsights"), false);
});

test("disabled, unknown, and malformed flags fail closed", () => {
  const flags = createFeatureFlags({
    learningInsights: { enabled: false, users: ["alice"] },
    gradePrediction: { enabled: true, users: "alice" }
  }, "?userId=alice");

  assert.equal(flags.isEnabled("learningInsights"), false);
  assert.equal(flags.isEnabled("gradePrediction"), false);
  assert.equal(flags.isEnabled("missing"), false);
});

test("feature pages load and evaluate the shared feature flags", () => {
  const pages = {
    "learning-analysis.html": "learningInsights",
    "grade-prediction.html": "gradePrediction",
    "dora-dashboard.html": "doraCharts"
  };

  for (const [filename, flagName] of Object.entries(pages)) {
    const html = fs.readFileSync(path.resolve(__dirname, "..", "docs", filename), "utf8");
    assert.match(html, /src="feature-flags-config\.js"/);
    assert.match(html, /src="feature-flags\.js"/);
    assert.ok(html.includes(`isEnabled("${flagName}")`), `${filename} should evaluate ${flagName}`);
  }
});
