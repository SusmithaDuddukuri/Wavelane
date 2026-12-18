const feature = {
  id: "image-thumbnail-metadata",
  name: "Image thumbnail metadata",
  domain: "image processing",
  description: "Validate thumbnail dimensions, source references, and generated variants.",
  requiredFields: ["assetId", "width", "height"],
  repository: "Wavelane",
  version: 1
};

function validateFeatureRecord(record) {
  if (!record || typeof record !== "object" || Array.isArray(record)) {
    return {
      valid: false,
      errors: ["Record must be a non-null object."]
    };
  }

  const errors = [];

  for (const field of feature.requiredFields) {
    if (
      record[field] === undefined ||
      record[field] === null ||
      record[field] === ""
    ) {
      errors.push("Missing required field: " + field);
    }
  }

  if (record.size !== undefined &&
      (!Number.isFinite(record.size) || record.size < 0)) {
    errors.push("size must be a non-negative number.");
  }

  if (record.duration !== undefined &&
      (!Number.isFinite(record.duration) || record.duration < 0)) {
    errors.push("duration must be a non-negative number.");
  }

  if (record.createdAt !== undefined &&
      Number.isNaN(Date.parse(record.createdAt))) {
    errors.push("createdAt must be a valid date.");
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

function summarizeFeature(records) {
  const items = Array.isArray(records) ? records : [];
  const validCount = items.filter(
    item => validateFeatureRecord(item).valid
  ).length;

  return {
    feature: feature.id,
    total: items.length,
    valid: validCount,
    invalid: items.length - validCount
  };
}

export { feature, validateFeatureRecord, summarizeFeature };
