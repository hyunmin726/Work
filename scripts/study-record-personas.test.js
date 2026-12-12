const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const StudyRecords = require("../docs/study-records");
const { personas } = require("./study-record-personas");

function runScenario(scenario) {
  let records = [];
  const observations = {};

  for (const action of scenario) {
    switch (action.type) {
      case "add":
        records = StudyRecords.addRecord(records, action.input, action.id);
        break;
      case "update":
        records = StudyRecords.updateRecord(records, action.id, action.input);
        break;
      case "delete":
        records = StudyRecords.deleteRecord(records, action.id);
        break;
      case "filter":
        observations[action.key] = StudyRecords.filterRecords(records, action).map((record) => record.id);
        break;
      case "summary":
        observations[action.key] = StudyRecords.summarizeRecords(records);
        break;
      case "format":
        observations[action.key] = StudyRecords.formatDuration(action.minutes);
        break;
      case "validate":
        try {
          StudyRecords.createRecord(action.input, "validation-probe");
          observations[action.key] = { valid: true, fields: [] };
        } catch (error) {
          if (!(error instanceof StudyRecords.RecordValidationError)) throw error;
          observations[action.key] = { valid: false, fields: Object.keys(error.errors) };
        }
        break;
      default:
        throw new TypeError(`Unknown scenario action: ${action.type}`);
    }
  }

  return {
    ids: records.map((record) => record.id),
    topics: records.map((record) => record.topic),
    ...observations
  };
}

test("the LLM-generated persona set contains at least ten distinct usage patterns", () => {
  assert.ok(personas.length >= 10);
  assert.equal(new Set(personas.map((persona) => persona.id)).size, personas.length);
  assert.equal(new Set(personas.map((persona) => persona.pattern)).size, personas.length);
});

for (const persona of personas) {
  test(`${persona.id} ${persona.persona}: ${persona.pattern}`, () => {
    assert.deepEqual(runScenario(persona.scenario), persona.expected);
    assert.ok(persona.feedback.length > 0);
  });
}

test("input-error persona feedback is addressed accessibly in the study record form", () => {
  const html = fs.readFileSync(path.resolve(__dirname, "..", "docs", "study-record.html"), "utf8");

  assert.match(html, /function showValidationError/);
  assert.match(html, /setAttribute\("aria-invalid", "true"\)/);
  assert.match(html, /firstInvalidField\.focus\(\)/);
  assert.match(html, /<form id="record-form" novalidate>/);
  for (const field of ["topic", "date", "duration", "status", "tags", "notes"]) {
    assert.match(html, new RegExp(`<input id="${field}"[^>]*aria-describedby="${field}-error"|<select id="${field}"[^>]*aria-describedby="${field}-error"|<textarea id="${field}"[^>]*aria-describedby="${field}-error"`));
    assert.match(html, new RegExp(`<p class="field-error" id="${field}-error" hidden>`));
  }
});
