const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const docsDirectory = path.resolve(__dirname, "..", "docs");
const featureFlagsPath = path.join(docsDirectory, "feature-flags.js");
const trackerPath = path.join(docsDirectory, "experiment-tracker.js");
const featureFlagsSource = fs.readFileSync(featureFlagsPath, "utf8");
const trackerSource = fs.readFileSync(trackerPath, "utf8");

function createTracker(userId, initialStorage = {}, storageWritable = true) {
  const storage = new Map(Object.entries(initialStorage));
  const dispatchedEvents = [];
  const errors = [];
  const window = {
    FEATURE_FLAGS_CONFIG: {},
    location: { search: `?userId=${encodeURIComponent(userId)}` },
    localStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => {
        if (!storageWritable) throw new Error("Storage is read-only");
        storage.set(key, value);
      }
    },
    dispatchEvent: (event) => dispatchedEvents.push(event)
  };
  class MockCustomEvent {
    constructor(type, options) {
      this.type = type;
      this.detail = options.detail;
    }
  }

  const context = {
    window,
    URLSearchParams,
    CustomEvent: MockCustomEvent,
    Date,
    Math,
    Object,
    TypeError,
    RangeError,
    console: { error: (...args) => errors.push(args) }
  };
  new vm.Script(featureFlagsSource, { filename: featureFlagsPath }).runInNewContext(context);
  new vm.Script(trackerSource, { filename: trackerPath }).runInNewContext(context);

  return { tracker: window.ExperimentTracker, storage, dispatchedEvents, errors };
}

test("the same user receives the same variant across page loads", () => {
  const firstLoad = createTracker("learner-17").tracker.getVariant("gradePredictionCta");
  const nextLoad = createTracker("learner-17").tracker.getVariant("gradePredictionCta");

  assert.equal(firstLoad, nextLoad);
  assert.ok(["control", "treatment"].includes(firstLoad));
});

test("the two configured variants are both allocated across users", () => {
  const variants = new Set(
    Array.from({ length: 20 }, (_, index) =>
      createTracker(`learner-${index}`).tracker.getVariant("gradePredictionCta")
    )
  );

  assert.deepEqual([...variants].sort(), ["control", "treatment"]);
});

test("assignment emits one exposure per experiment per page and persists events", () => {
  const { tracker, dispatchedEvents } = createTracker("learner-17");
  const variant = tracker.getVariant("gradePredictionCta");

  assert.equal(tracker.getVariant("gradePredictionCta"), variant);
  assert.equal(dispatchedEvents.length, 1);
  assert.equal(dispatchedEvents[0].type, "study:experiment-event");
  assert.equal(dispatchedEvents[0].detail.eventName, "experiment_exposure");
  assert.equal(tracker.getEvents().length, 1);
});

test("tracking emits and stores events with the assigned user and variant", () => {
  const { tracker, dispatchedEvents } = createTracker("learner-17");
  const variant = tracker.getVariant("gradePredictionCta");
  const event = tracker.track("gradePredictionCta", "grade_prediction_completed");

  assert.equal(event.userId, "learner-17");
  assert.equal(event.variant, variant);
  assert.equal(tracker.getEvents().length, 2);
  assert.equal(dispatchedEvents[1].detail.eventName, "grade_prediction_completed");
});

test("unknown experiments and malformed event names are rejected", () => {
  const { tracker } = createTracker("learner-17");

  assert.throws(() => tracker.getVariant("unknown"), /Unknown experiment/);
  assert.throws(() => tracker.track("gradePredictionCta", "Invalid Event"), /Event names/);
});

test("invalid event storage shapes are rejected by the event reader", () => {
  const { tracker } = createTracker("learner-19", {
    "study-ab-test-events": JSON.stringify({ eventName: "not-an-array" })
  });

  assert.throws(() => tracker.getEvents(), /must be an array/);
});

test("storage errors are reported without preventing event dispatch", () => {
  const failedTracker = createTracker("learner-19", {
    "study-ab-test-events": "not-json"
  });
  failedTracker.tracker.getVariant("gradePredictionCta");

  assert.equal(failedTracker.errors.length, 1);
  assert.equal(failedTracker.dispatchedEvents.length, 1);
});

test("storage write failures are reported while event dispatch still succeeds", () => {
  const { tracker, dispatchedEvents, errors } = createTracker("learner-20", {}, false);
  tracker.getVariant("gradePredictionCta");

  assert.equal(errors.length, 1);
  assert.equal(dispatchedEvents.length, 1);
});

test("event storage retains only the most recent 500 events", () => {
  const previousEvents = Array.from({ length: 500 }, (_, index) => ({ index }));
  const { tracker } = createTracker("learner-19", {
    "study-ab-test-events": JSON.stringify(previousEvents)
  });

  tracker.getVariant("gradePredictionCta");

  const storedEvents = tracker.getEvents();
  assert.equal(storedEvents.length, 500);
  assert.equal(storedEvents[0].index, 1);
  assert.equal(storedEvents[499].eventName, "experiment_exposure");
});

test("grade prediction page includes the experiment tracker and two CTA variants", () => {
  const html = fs.readFileSync(path.join(docsDirectory, "grade-prediction.html"), "utf8");

  assert.match(html, /src="experiment-tracker\.js"/);
  assert.match(html, /"내 예상 성적 확인"/);
  assert.match(html, /grade_prediction_attempted/);
  assert.match(html, /grade_prediction_completed/);
});
