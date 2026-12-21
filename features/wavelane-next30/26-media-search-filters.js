// Wavelane feature foundation: Add reusable media search filters
// Area: Search
//
// Standalone data-contract module.
// This module does not modify the existing application interface or storage.

export const definition = Object.freeze({
  id: "media-search-filters",
  title: "Add reusable media search filters",
  area: "Search",
  description: "Store reusable search criteria for media library discovery.",
  version: 1,
  requiredFields: Object.freeze(["filterId","name","criteria","createdAt","updatedAt"])
});

export function validateRecord(record) {
  if (!record || typeof record !== "object" || Array.isArray(record)) {
    return { valid: false, errors: ["A record object is required."] };
  }

  const errors = [];

  for (const field of definition.requiredFields) {
    if (!(field in record)) {
      errors.push("Missing required field: " + field);
    }
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

export function createRecord(values = {}) {
  const record = {
    ...values,
    featureId: definition.id,
    schemaVersion: definition.version
  };

  const result = validateRecord(record);

  if (!result.valid) {
    throw new TypeError(result.errors.join(" "));
  }

  return Object.freeze(record);
}

export function summarizeRecords(records = []) {
  if (!Array.isArray(records)) {
    throw new TypeError("Expected an array of records.");
  }

  const validCount = records.filter(
    (record) => validateRecord(record).valid
  ).length;

  return Object.freeze({
    featureId: definition.id,
    total: records.length,
    valid: validCount,
    invalid: records.length - validCount
  });
}
