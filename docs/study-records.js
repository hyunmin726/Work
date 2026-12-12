(function (root) {
  const statuses = new Set(["completed", "in-progress", "planned"]);

  class RecordValidationError extends Error {
    constructor(errors) {
      super(Object.values(errors).join(" "));
      this.name = "RecordValidationError";
      this.errors = errors;
    }
  }

  function assertRecords(records) {
    if (!Array.isArray(records)) throw new TypeError("Study records must be an array");
  }

  function isValidDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00.000Z`);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }

  function normalizeRecord(input) {
    if (!input || typeof input !== "object" || Array.isArray(input)) {
      throw new TypeError("Study record input must be an object");
    }

    const errors = {};
    const topic = typeof input.topic === "string" ? input.topic.trim() : "";
    const date = input.date;
    const duration = Number(input.duration);
    const status = input.status;
    const notes = typeof input.notes === "string" ? input.notes.trim() : "";
    const rawTags = input.tags === undefined || input.tags === null ? "" : input.tags;
    let tags = [];

    if (!topic) errors.topic = "학습 주제를 입력해 주세요.";
    else if (topic.length > 100) errors.topic = "학습 주제는 100자 이내로 입력해 주세요.";
    if (!isValidDate(date)) errors.date = "올바른 학습일을 입력해 주세요.";
    if (!Number.isInteger(duration) || duration < 1 || duration > 1440) {
      errors.duration = "학습 시간은 1~1440분 사이의 정수로 입력해 주세요.";
    }
    if (!statuses.has(status)) errors.status = "올바른 학습 상태를 선택해 주세요.";
    if (notes.length > 1000) errors.notes = "메모는 1000자 이내로 입력해 주세요.";

    if (typeof rawTags === "string") {
      tags = rawTags.split(",").map((tag) => tag.trim()).filter(Boolean);
    } else if (Array.isArray(rawTags)) {
      tags = rawTags.map((tag) => String(tag).trim()).filter(Boolean);
    } else {
      errors.tags = "태그를 쉼표로 구분해 입력해 주세요.";
    }
    if (tags.join(", ").length > 120) errors.tags = "태그는 120자 이내로 입력해 주세요.";

    if (Object.keys(errors).length) throw new RecordValidationError(errors);
    return { topic, date, duration, status, tags, notes };
  }

  function createRecord(input, id) {
    if (typeof id !== "string" || !id.trim()) throw new TypeError("Study record ID is required");
    return { id, ...normalizeRecord(input) };
  }

  function addRecord(records, input, id) {
    assertRecords(records);
    return [...records, createRecord(input, id)];
  }

  function updateRecord(records, id, input) {
    assertRecords(records);
    if (!records.some((record) => record.id === id)) {
      throw new RangeError(`Study record not found: ${id}`);
    }
    return records.map((record) => record.id === id ? createRecord(input, id) : record);
  }

  function deleteRecord(records, id) {
    assertRecords(records);
    return records.filter((record) => record.id !== id);
  }

  function filterRecords(records, { query = "", status = "all" } = {}) {
    assertRecords(records);
    const normalizedQuery = String(query).trim().toLowerCase();
    return records
      .filter((record) => status === "all" || record.status === status)
      .filter((record) => {
        const tags = Array.isArray(record.tags) ? record.tags.join(" ") : "";
        const searchableText = [record.topic, record.notes, tags]
          .filter((value) => typeof value === "string")
          .join(" ")
          .toLowerCase();
        return searchableText.includes(normalizedQuery);
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }

  function summarizeRecords(records) {
    assertRecords(records);
    return {
      recordCount: records.length,
      totalMinutes: records.reduce((sum, record) => sum + Number(record.duration || 0), 0),
      completedCount: records.filter((record) => record.status === "completed").length
    };
  }

  function formatDuration(minutes) {
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return hours ? `${hours}시간 ${remainingMinutes}분` : `${remainingMinutes}분`;
  }

  const studyRecords = Object.freeze({
    RecordValidationError,
    addRecord,
    createRecord,
    deleteRecord,
    filterRecords,
    formatDuration,
    summarizeRecords,
    updateRecord
  });

  if (typeof module !== "undefined" && module.exports) module.exports = studyRecords;
  root.StudyRecords = studyRecords;
})(typeof window === "undefined" ? globalThis : window);
