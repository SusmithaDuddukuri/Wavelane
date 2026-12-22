const requiredFields = ["profileId","mediaId","deviceId","errorCode","occurredAt"];

export const feature = Object.freeze({
  key: "playback-error-reports",
  title: "Add playback error reporting",
  description: "Playback failure diagnostics and error records",
  requiredFields
});

export function validateRecord(record) {
  const errors = [];

  if (!record || typeof record !== "object" || Array.isArray(record)) {
    return { valid: false, errors: ["A record object is required."] };
  }

  for (const field of requiredFields) {
    const value = record[field];

    if (value === undefined || value === null || String(value).trim() === "") {
      errors.push(`${field} is required.`);
    }
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

export function createRecord(record, options = {}) {
  const validation = validateRecord(record);

  if (!validation.valid) {
    return {
      success: false,
      errors: validation.errors
    };
  }

  const now = options.now || new Date().toISOString();

  return {
    success: true,
    data: {
      ...record,
      featureKey: feature.key,
      createdAt: now,
      updatedAt: now
    }
  };
}

export function summarizeRecords(records = []) {
  const safeRecords = Array.isArray(records) ? records : [];

  return {
    featureKey: feature.key,
    total: safeRecords.length,
    valid: safeRecords.filter((record) => validateRecord(record).valid).length,
    invalid: safeRecords.filter((record) => !validateRecord(record).valid).length
  };
}
