
const DEFAULT_LANGUAGES = ["en", "hi"];

const LANGUAGE_PATTERNS = {
  en: [
    /\b(?:switch|change|speak|reply|respond)\s+(?:to\s+)?english\b/i,
    /\benglish\s+(?:please|language)\b/i
  ],
  hi: [
    /\b(?:switch|change|speak|reply|respond)\s+(?:to\s+)?hindi\b/i,
    /\bhindi\s+(?:please|language)\b/i,
    /हिंदी में|हिन्दी में|हिंदी भाषा/
  ]
};

const HINGLISH_WORDS = [
  "mujhe",
  "mujhko",
  "mera",
  "meri",
  "mere",
  "aap",
  "aapka",
  "aapki",
  "kya",
  "kaise",
  "kyun",
  "kab",
  "kahan",
  "hai",
  "hain",
  "tha",
  "thi",
  "the",
  "chahiye",
  "batao",
  "bataye",
  "karo",
  "karna",
  "karna",
  "nahi",
  "nahin",
  "haan",
  "aur",
  "mein",
  "me",
  "ke",
  "ki",
  "ka",
  "liye",
  "lakh",
  "crore",
  "kitna",
  "kitne",
  "kitni",
  "accha",
  "achha",
  "matlab",
  "chahte",
  "chahta",
  "chahti"
];

const HINGLISH_PATTERN = new RegExp(
  `\\b(?:${HINGLISH_WORDS.join("|")})\\b`,
  "i"
);

export function createLanguageService({
  supportedLanguages = DEFAULT_LANGUAGES,
  defaultLanguage = "en"
} = {}) {
  if (!Array.isArray(supportedLanguages) || !supportedLanguages.length) {
    throw new Error("At least one supported language is required.");
  }

  const languages = supportedLanguages.map((language) =>
    language.toLowerCase()
  );

  const normalizedDefaultLanguage = defaultLanguage.toLowerCase();

  if (!languages.includes(normalizedDefaultLanguage)) {
    throw new Error("Default language must be supported.");
  }

  function detectLanguage(message, currentLanguage = normalizedDefaultLanguage) {
    if (!message || typeof message !== "string") {
      return currentLanguage;
    }

    const normalizedMessage = message.trim();

    if (!normalizedMessage) {
      return currentLanguage;
    }

    for (const [language, patterns] of Object.entries(LANGUAGE_PATTERNS)) {
      if (
        languages.includes(language) &&
        patterns.some((pattern) => pattern.test(normalizedMessage))
      ) {
        return language;
      }
    }

    if (
      languages.includes("hi") &&
      /[\u0900-\u097F]/.test(normalizedMessage)
    ) {
      return "hi";
    }

    if (
      languages.includes("hi") &&
      HINGLISH_PATTERN.test(normalizedMessage)
    ) {
      return "hi";
    }

    return currentLanguage;
  }

  function resolveLanguage({
    message,
    preferredLanguage,
    defaultLanguage: requestedDefault
  } = {}) {
    const fallback = languages.includes(preferredLanguage)
      ? preferredLanguage
      : languages.includes(requestedDefault)
        ? requestedDefault
        : normalizedDefaultLanguage;

    const detectedLanguage = detectLanguage(message, fallback);

    return {
      language: detectedLanguage,
      changed: detectedLanguage !== fallback,
      supported: languages.includes(detectedLanguage)
    };
  }

  function getSupportedLanguages() {
    return [...languages];
  }

  return {
    detectLanguage,
    resolveLanguage,
    getSupportedLanguages
  };
}
