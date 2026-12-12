const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const {
  RecordValidationError,
  addRecord,
  createRecord,
  deleteRecord,
  filterRecords,
  formatDuration,
  summarizeRecords,
  updateRecord
} = require("../docs/study-records");

const validInput = {
  topic: " JavaScript ",
  date: "2026-12-10",
  duration: "60",
  status: "completed",
  tags: " frontend, review ,, ",
  notes: " recap "
};

test("validates and normalizes required study record fields", () => {
  assert.deepEqual(createRecord(validInput, "record-1"), {
    id: "record-1",
    topic: "JavaScript",
    date: "2026-12-10",
    duration: 60,
    status: "completed",
    tags: ["frontend", "review"],
    notes: "recap"
  });
});

test("rejects blank topics, impossible dates, invalid durations, and unknown statuses", () => {
  assert.throws(
    () => createRecord({ ...validInput, topic: " " }, "record-1"),
    RecordValidationError
  );
  assert.throws(
    () => createRecord({ ...validInput, date: "2026-02-30" }, "record-1"),
    RecordValidationError
  );
  assert.throws(
    () => createRecord({ ...validInput, duration: "60.5" }, "record-1"),
    RecordValidationError
  );
  assert.throws(
    () => createRecord({ ...validInput, status: "archived" }, "record-1"),
    RecordValidationError
  );
});

test("validates field limits and accepts an array of tags", () => {
  const record = createRecord({
    ...validInput,
    tags: ["frontend", "review"]
  }, "record-1");

  assert.throws(() => createRecord({ ...validInput, topic: "x".repeat(101) }, "record-1"), RecordValidationError);
  assert.throws(() => createRecord({ ...validInput, duration: 1441 }, "record-1"), RecordValidationError);
  assert.throws(() => createRecord({ ...validInput, notes: "x".repeat(1001) }, "record-1"), RecordValidationError);
  assert.throws(() => createRecord({ ...validInput, tags: "x".repeat(121) }, "record-1"), RecordValidationError);
  assert.throws(() => createRecord({ ...validInput, tags: 42 }, "record-1"), RecordValidationError);
  assert.deepEqual(record.tags, ["frontend", "review"]);
});

test("rejects malformed inputs and missing identifiers", () => {
  assert.throws(() => createRecord(null, "record-1"), /must be an object/);
  assert.throws(() => createRecord([], "record-1"), /must be an object/);
  assert.throws(() => createRecord(validInput, ""), /ID is required/);
  assert.throws(() => addRecord({}, validInput, "record-1"), /must be an array/);
  assert.throws(() => updateRecord({}, "record-1", validInput), /must be an array/);
  assert.throws(() => deleteRecord({}, "record-1"), /must be an array/);
});

test("adds records immutably with a caller-provided identifier", () => {
  const existing = [createRecord(validInput, "record-1")];
  const added = addRecord(existing, { ...validInput, topic: "CSS" }, "record-2");

  assert.equal(existing.length, 1);
  assert.deepEqual(added.map((record) => record.id), ["record-1", "record-2"]);
  assert.equal(added[1].topic, "CSS");
});

test("updates one record without changing its ID and rejects missing IDs", () => {
  const existing = [
    createRecord(validInput, "record-1"),
    createRecord({ ...validInput, topic: "CSS" }, "record-2")
  ];
  const updated = updateRecord(existing, "record-1", { ...validInput, topic: "TypeScript" });

  assert.equal(updated[0].id, "record-1");
  assert.equal(updated[0].topic, "TypeScript");
  assert.equal(existing[0].topic, "JavaScript");
  assert.throws(() => updateRecord(existing, "missing", validInput), /not found/);
});

test("deletes only the matching record", () => {
  const existing = [
    createRecord(validInput, "record-1"),
    createRecord({ ...validInput, topic: "CSS" }, "record-2")
  ];

  assert.deepEqual(deleteRecord(existing, "record-1").map((record) => record.id), ["record-2"]);
  assert.equal(deleteRecord(existing, "missing").length, 2);
  assert.equal(existing.length, 2);
});

test("searches all text fields, filters status, and sorts newest first", () => {
  const records = [
    createRecord({ ...validInput, topic: "JavaScript", date: "2026-12-08", notes: "async" }, "old"),
    createRecord({ ...validInput, topic: "CSS", date: "2026-12-10", status: "planned", tags: "frontend" }, "new"),
    createRecord({ ...validInput, topic: "HTML", date: "2026-12-09", tags: "Accessibility" }, "middle")
  ];

  assert.deepEqual(
    filterRecords(records, { query: "FRONTEND", status: "planned" }).map((record) => record.id),
    ["new"]
  );
  assert.deepEqual(
    filterRecords(records, { query: "async" }).map((record) => record.id),
    ["old"]
  );
  assert.deepEqual(filterRecords(records).map((record) => record.id), ["new", "middle", "old"]);
  assert.deepEqual(
    filterRecords([{ topic: "legacy", date: "2026-12-10", notes: null, tags: "invalid" }]).map((record) => record.topic),
    ["legacy"]
  );
});

test("summarizes records and formats durations", () => {
  const records = [
    createRecord(validInput, "record-1"),
    createRecord({ ...validInput, duration: 35, status: "planned" }, "record-2")
  ];

  assert.deepEqual(summarizeRecords(records), {
    recordCount: 2,
    totalMinutes: 95,
    completedCount: 1
  });
  assert.equal(formatDuration(35), "35분");
  assert.equal(formatDuration(95), "1시간 35분");
  assert.equal(formatDuration(120), "2시간 0분");
  assert.deepEqual(summarizeRecords([]), { recordCount: 0, totalMinutes: 0, completedCount: 0 });
  assert.equal(formatDuration(0), "0분");
});

test("study record page wires the tested domain functions", () => {
  const html = fs.readFileSync(path.resolve(__dirname, "..", "docs", "study-record.html"), "utf8");

  assert.match(html, /src="study-records\.js"/);
  assert.match(html, /StudyRecords\.addRecord/);
  assert.match(html, /StudyRecords\.updateRecord/);
  assert.match(html, /StudyRecords\.deleteRecord/);
  assert.match(html, /StudyRecords\.filterRecords/);
  assert.match(html, /StudyRecords\.summarizeRecords/);
});
