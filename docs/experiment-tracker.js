(function () {
  const experiments = Object.freeze({
    gradePredictionCta: Object.freeze(["control", "treatment"])
  });
  const eventStorageKey = "study-ab-test-events";
  const maxStoredEvents = 500;
  const assignments = Object.create(null);

  function hash(value) {
    let result = 2166136261;
    for (let index = 0; index < value.length; index += 1) {
      result ^= value.charCodeAt(index);
      result = Math.imul(result, 16777619);
    }
    return result >>> 0;
  }

  function getVariant(experimentName) {
    if (!Object.prototype.hasOwnProperty.call(experiments, experimentName)) {
      throw new RangeError(`Unknown experiment: ${experimentName}`);
    }

    if (assignments[experimentName]) return assignments[experimentName].variant;

    const userId = window.FeatureFlags.getUserId();
    const variants = experiments[experimentName];
    const variant = variants[hash(`${experimentName}:${userId}`) % variants.length];
    assignments[experimentName] = { userId, variant };
    track(experimentName, "experiment_exposure");
    return variant;
  }

  function readEvents() {
    const saved = window.localStorage.getItem(eventStorageKey);
    if (saved === null) return [];

    const events = JSON.parse(saved);
    if (!Array.isArray(events)) {
      throw new TypeError(`Stored experiment events in ${eventStorageKey} must be an array`);
    }
    return events;
  }

  function track(experimentName, eventName) {
    if (!Object.prototype.hasOwnProperty.call(experiments, experimentName)) {
      throw new RangeError(`Unknown experiment: ${experimentName}`);
    }
    if (typeof eventName !== "string" || !/^[a-z][a-z0-9_]*$/.test(eventName)) {
      throw new TypeError("Event names must start with a lowercase letter and contain only lowercase letters, digits, or underscores");
    }

    const variant = getVariant(experimentName);
    const assignment = assignments[experimentName];
    const event = Object.freeze({
      eventName,
      experimentName,
      variant,
      userId: assignment.userId,
      timestamp: new Date().toISOString()
    });

    try {
      const events = readEvents();
      events.push(event);
      window.localStorage.setItem(eventStorageKey, JSON.stringify(events.slice(-maxStoredEvents)));
    } catch (error) {
      console.error(`Unable to persist experiment event "${eventName}"`, error);
    }

    window.dispatchEvent(new CustomEvent("study:experiment-event", { detail: event }));
    return event;
  }

  window.ExperimentTracker = Object.freeze({
    getVariant,
    track,
    getEvents: readEvents
  });
})();
