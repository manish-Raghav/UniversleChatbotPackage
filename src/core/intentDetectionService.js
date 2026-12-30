
function normalizeMessage(message) {
  return message
    .normalize("NFKC")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function extractBudget(message) {
  const text = message.toLowerCase().replace(/,/g, "");

  const match = text.match(
    /(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)\s*(crores?|cr|lakhs?|lacs?|lakh|lac|k|thousand|million)?\b/i
  );

  if (!match) return null;

  const amount = Number(match[1]);
  const unit = (match[2] || "").toLowerCase();

  let multiplier = 1;

  if (["crore", "crores", "cr"].includes(unit)) {
    multiplier = 10000000;
  } else if (["lakh", "lakhs", "lac", "lacs"].includes(unit)) {
    multiplier = 100000;
  } else if (unit === "k" || unit === "thousand") {
    multiplier = 1000;
  } else if (unit === "million") {
    multiplier = 1000000;
  }

  return amount * multiplier;
}

function detectBudgetUpdate(message) {
  const patterns = [
    /\b(budget|investment|capital|spend|afford)\b/i,
    /\bmy budget\b/i,
    /\bi can invest\b/i,
    /\bi have .* (?:to invest|budget)\b/i
  ];

  return patterns.some((pattern) => pattern.test(message));
}

function detectPropertyUpdate(message) {
  const text = normalizeMessage(message);

  if (
    /\b(no|don't have|do not have|without|not have)\b.*\b(shop|property|space|land|office|store)\b/.test(text)
  ) {
    return {
      intent: "UPDATE_PROPERTY",
      entities: {
        propertyAvailable: false
      }
    };
  }

  if (
    /\b(have|own|available)\b.*\b(shop|property|space|land|office|store)\b/.test(text)
  ) {
    return {
      intent: "UPDATE_PROPERTY",
      entities: {
        propertyAvailable: true
      }
    };
  }

  if (/\b(rent|rented|rental|lease)\b/.test(text)) {
    return {
      intent: "PROPERTY_RENTAL",
      entities: {
        propertyPreference: "rental"
      }
    };
  }

  if (/\b(owned|own property|my own property)\b/.test(text)) {
    return {
      intent: "UPDATE_PROPERTY",
      entities: {
        propertyPreference: "owned"
      }
    };
  }

  return null;
}

export function createIntentDetectionService(options = {}) {
  const customDetectors = options.customDetectors || [];

  function detectIntent(message) {
    if (typeof message !== "string" || !message.trim()) {
      throw new Error("A valid message is required.");
    }

    const normalizedMessage = normalizeMessage(message);

    // 1. Check budget updates
    if (detectBudgetUpdate(normalizedMessage)) {
      const budget = extractBudget(normalizedMessage);

      if (budget !== null) {
        return {
          intent: "UPDATE_BUDGET",
          entities: { budget },
          shouldRetrieve: false,
          confidence: 0.95
        };
      }
    }

    // 2. Check property-related updates
    const propertyResult = detectPropertyUpdate(normalizedMessage);

    if (propertyResult) {
      return {
        ...propertyResult,
        shouldRetrieve: false,
        confidence: 0.95
      };
    }

    // 3. Check developer-defined custom detectors
    for (const detector of customDetectors) {
      if (typeof detector !== "function") continue;

      const result = detector(message);

      if (result && result.intent) {
        return {
          intent: result.intent,
          entities: result.entities || {},
          shouldRetrieve: result.shouldRetrieve ?? true,
          confidence: result.confidence ?? 0.8
        };
      }
    }

    // 4. Default intent
    return {
      intent: "GENERAL_QUESTION",
      entities: {},
      shouldRetrieve: true,
      confidence: 0.7
    };
  }

  return { detectIntent };
}
