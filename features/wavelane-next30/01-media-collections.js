export const definition = Object.freeze({
  id: "media-collections",
  title: "Add media collection management",
  area: "Library organization",
  description: "Define and validate named collections for grouping photos, videos and audio files.",
  version: 2,
  requiredFields: Object.freeze([
    "collectionId",
    "name",
    "description",
    "createdAt",
    "updatedAt"
  ])
});

export function validateRecord(record) {
  if (!record || typeof record !== "object" || Array.isArray(record)) {
    return { valid: false, errors: ["A record object is required."] };
  }

  const errors = [];

  for (const field of definition.requiredFields) {
    if (record[field] === undefined || record[field] === null) {
      errors.push("Missing required field: " + field);
    }
  }

  for (const field of ["collectionId", "name"]) {
    if (typeof record[field] !== "string" || !record[field].trim()) {
      errors.push(field + " must be a non-empty string.");
    }
  }

  if (typeof record.description !== "string") {
    errors.push("description must be a string.");
  }

  const dates = {};

  for (const field of ["createdAt", "updatedAt"]) {
    if (typeof record[field] !== "string" || Number.isNaN(Date.parse(record[field]))) {
      errors.push(field + " must be a valid date string.");
    } else {
      dates[field] = Date.parse(record[field]);
    }
  }

  if (
    dates.createdAt !== undefined &&
    dates.updatedAt !== undefined &&
    dates.updatedAt < dates.createdAt
  ) {
    errors.push("updatedAt cannot be earlier than createdAt.");
  }

  return { valid: errors.length === 0, errors };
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
    record => validateRecord(record).valid
  ).length;

  return Object.freeze({
    featureId: definition.id,
    total: records.length,
    valid: validCount,
    invalid: records.length - validCount
  });
}
