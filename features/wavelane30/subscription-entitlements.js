(function (root) {
    "use strict";

    var definition = {
        key: "subscription-entitlements",
        title: "Add subscription entitlements",
        description: "Define viewing and account capabilities associated with subscription plans.",
        requiredFields: ["id","name"],

        validate: function (record) {
            var errors = [];

            if (!record || typeof record !== "object" || Array.isArray(record)) {
                return ["A record object is required."];
            }

            definition.requiredFields.forEach(function (field) {
                var value = record[field];

                if (value === undefined || value === null ||
                    (typeof value === "string" && value.trim() === "")) {
                    errors.push(field + " is required.");
                }
            });

            return errors;
        },

        createRecord: function (record) {
            var errors = definition.validate(record);

            if (errors.length > 0) {
                return {
                    valid: false,
                    errors: errors,
                    data: null
                };
            }

            return {
                valid: true,
                errors: [],
                data: Object.assign({}, record)
            };
        }
    };

    root.WavelaneExtensions = root.WavelaneExtensions || {};
    root.WavelaneExtensions[definition.key] = definition;
})(typeof globalThis !== "undefined" ? globalThis : this);