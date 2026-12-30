
const DEFAULT_CONTEXT = {
  budget: null,
  propertyAvailable: null,
  propertyPreference: null,
  preferredBrand: null,
  preferredCategory: null,
  preferredLocation: null,
  preferredBusinessType: null,
  requirements: [],
  lastIntent: null
};

export function createCustomerContextService() {
  function createInitialContext(initialContext = {}) {
    return {
      ...DEFAULT_CONTEXT,
      ...initialContext,
      requirements: Array.isArray(initialContext.requirements)
        ? [...initialContext.requirements]
        : []
    };
  }

  function updateContext(currentContext = {}, intentResult = {}) {
    if (!intentResult || typeof intentResult !== "object") {
      throw new Error("A valid intentResult is required.");
    }

    const context = createInitialContext(currentContext);
    const entities = intentResult.entities || {};

    const updatedContext = {
      ...context,
      ...entities,
      lastIntent: intentResult.intent || context.lastIntent,
      requirements: Array.isArray(entities.requirements)
        ? [...new Set([...context.requirements, ...entities.requirements])]
        : context.requirements
    };

    return updatedContext;
  }

  function addRequirement(currentContext = {}, requirement) {
    if (typeof requirement !== "string" || !requirement.trim()) {
      throw new Error("A valid requirement is required.");
    }

    const context = createInitialContext(currentContext);

    return {
      ...context,
      requirements: [
        ...new Set([...context.requirements, requirement.trim()])
      ]
    };
  }

  function resetContext() {
    return createInitialContext();
  }

  return {
    createInitialContext,
    updateContext,
    addRequirement,
    resetContext
  };
}
