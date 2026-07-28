const WorkflowSession = (() => {
  const STORAGE_KEY = "ai-workflow-advisor-session";

  function createEmptySession() {
    return {
      sessionId: null,
      currentStep: "goal",
      completedSteps: [],
      goal: "",
      taskUnderstanding: null,
      intakeAnswers: {},
      workflowAnalysis: null,
      platformRecommendation: null,
      modelRecommendation: null,
      promptResult: null,
      iterativeSession: null,
      lastIterativeResult: null,
      error: null,
    };
  }

  function load() {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (!raw) return createEmptySession();
      return { ...createEmptySession(), ...JSON.parse(raw) };
    } catch (error) {
      return createEmptySession();
    }
  }

  function save(session) {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    return session;
  }

  function clear() {
    sessionStorage.removeItem(STORAGE_KEY);
    return createEmptySession();
  }

  return {
    STORAGE_KEY,
    createEmptySession,
    load,
    save,
    clear,
  };
})();
