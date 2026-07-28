const PlatformDatabase = (() => {
  const PLATFORMS = [
    {
      id: "chatgpt",
      name: "ChatGPT",
      provider: "OpenAI",
      models: [
        {
          id: "gpt-4o",
          name: "GPT-4o",
          strengths: ["Multimodal reasoning", "Fast general responses", "Strong tool use"],
          bestUseCases: ["General analysis", "Document review", "Coding assistance", "Image understanding"],
          speed: "fast",
          estimatedCost: "medium",
          contextWindow: 128000,
        },
        {
          id: "gpt-4-1",
          name: "GPT-4.1",
          strengths: ["Long-context reasoning", "Instruction following", "Structured output"],
          bestUseCases: ["Complex planning", "Large document analysis", "Multi-step workflows"],
          speed: "medium",
          estimatedCost: "high",
          contextWindow: 1000000,
        },
        {
          id: "o3",
          name: "o3",
          strengths: ["Deep reasoning", "Multi-step problem solving", "Technical analysis"],
          bestUseCases: ["Hard reasoning tasks", "Tax and legal analysis", "Architecture decisions"],
          speed: "slow",
          estimatedCost: "high",
          contextWindow: 200000,
        },
      ],
      strengths: [
        "Broad general-purpose capability",
        "Strong ecosystem and integrations",
        "Good at structured tasks and coding",
        "Reliable for mixed text and image workflows",
      ],
      weaknesses: [
        "Can be verbose without tight prompting",
        "Advanced reasoning models may be slower and costlier",
        "Behavior can vary by model selection",
      ],
      bestUseCases: [
        "General workflow planning",
        "Document summarization",
        "Drafting and revision",
        "Coding support",
        "Multimodal review",
      ],
      notRecommendedFor: [
        "Tasks requiring guaranteed live web access without tools",
        "Fully autonomous unsupervised execution",
        "Highly regulated outputs without human review",
      ],
      pricing: "Free tier available; paid plans and API usage vary by model",
      contextWindow: "128K to 1M tokens depending on model",
      reasoningAbility: "high",
      codingAbility: "high",
      documentAnalysisAbility: "high",
      imageSupport: true,
      recommendedPromptStyle:
        "Use clear role, objective, inputs, constraints, and desired output format. Break complex work into steps.",
      tips: [
        "Specify the audience and output format up front",
        "Provide examples when the output structure matters",
        "Use follow-up prompts to refine rather than restarting",
        "Choose a reasoning model for complex tax, legal, or technical work",
      ],
      knownLimitations: [
        "May hallucinate facts without source documents",
        "Cannot independently verify external systems unless connected tools are used",
        "Knowledge cutoff applies unless browsing or retrieval tools are enabled",
      ],
      lastUpdated: "2026-07-28",
    },
    {
      id: "claude",
      name: "Claude",
      provider: "Anthropic",
      models: [
        {
          id: "claude-sonnet-4",
          name: "Claude Sonnet 4",
          strengths: ["Balanced speed and quality", "Strong writing", "Reliable coding"],
          bestUseCases: ["Professional writing", "Code review", "Workflow design", "Document analysis"],
          speed: "fast",
          estimatedCost: "medium",
          contextWindow: 200000,
        },
        {
          id: "claude-opus-4",
          name: "Claude Opus 4",
          strengths: ["Deep analysis", "Nuanced reasoning", "High-quality long-form output"],
          bestUseCases: ["Complex research", "Policy analysis", "High-stakes review", "Architecture planning"],
          speed: "slow",
          estimatedCost: "high",
          contextWindow: 200000,
        },
        {
          id: "claude-haiku-4",
          name: "Claude Haiku 4",
          strengths: ["Low latency", "Cost efficiency", "Good for lightweight tasks"],
          bestUseCases: ["Classification", "Quick summaries", "Simple transformations", "Routing tasks"],
          speed: "very fast",
          estimatedCost: "low",
          contextWindow: 200000,
        },
      ],
      strengths: [
        "Strong long-document handling",
        "Clear and professional writing quality",
        "Good at careful reasoning and structured analysis",
        "Useful for review-oriented workflows",
      ],
      weaknesses: [
        "Top-tier models can be slower",
        "May be conservative when information is incomplete",
        "Feature availability depends on product surface",
      ],
      bestUseCases: [
        "Document review",
        "Memo drafting",
        "Research synthesis",
        "Code explanation",
        "Policy and compliance analysis",
      ],
      notRecommendedFor: [
        "Real-time market data tasks without external tools",
        "Fully automated decision-making without review",
        "Tasks needing native IDE execution unless integrated",
      ],
      pricing: "Free tier available; Pro and API pricing vary by model",
      contextWindow: "Up to 200K tokens on current models",
      reasoningAbility: "high",
      codingAbility: "high",
      documentAnalysisAbility: "high",
      imageSupport: true,
      recommendedPromptStyle:
        "Provide context, source material, decision criteria, and the exact deliverable. Ask for assumptions and gaps explicitly.",
      tips: [
        "Attach source documents when accuracy matters",
        "Ask for bullet-point findings before full narrative output",
        "Use Sonnet for daily work and Opus for hard problems",
        "Request explicit risk flags and missing information",
      ],
      knownLimitations: [
        "May refuse or narrow scope for sensitive requests",
        "Still requires human validation for professional advice",
        "External tool access depends on the hosting product",
      ],
      lastUpdated: "2026-07-28",
    },
    {
      id: "gemini",
      name: "Gemini",
      provider: "Google",
      models: [
        {
          id: "gemini-2-5-pro",
          name: "Gemini 2.5 Pro",
          strengths: ["Long-context analysis", "Multimodal input", "Strong reasoning"],
          bestUseCases: ["Large document review", "Research", "Spreadsheet and file analysis", "Planning"],
          speed: "medium",
          estimatedCost: "medium",
          contextWindow: 1000000,
        },
        {
          id: "gemini-2-5-flash",
          name: "Gemini 2.5 Flash",
          strengths: ["Fast responses", "Cost efficiency", "Good general utility"],
          bestUseCases: ["Quick summaries", "Drafting", "Classification", "Routine analysis"],
          speed: "very fast",
          estimatedCost: "low",
          contextWindow: 1000000,
        },
        {
          id: "gemini-2-0-flash",
          name: "Gemini 2.0 Flash",
          strengths: ["Low latency", "Multimodal support", "Everyday tasks"],
          bestUseCases: ["Lightweight workflows", "Brainstorming", "Simple coding help"],
          speed: "very fast",
          estimatedCost: "low",
          contextWindow: 1000000,
        },
      ],
      strengths: [
        "Very large context windows on current models",
        "Strong multimodal capabilities",
        "Good integration potential within Google ecosystem",
        "Useful for large-file and multi-document analysis",
      ],
      weaknesses: [
        "Output quality can vary by task type and model",
        "Feature set differs between consumer and API surfaces",
        "May need tighter prompting for precise formats",
      ],
      bestUseCases: [
        "Large document sets",
        "Research and synthesis",
        "Spreadsheet or file-assisted analysis",
        "Brainstorming and planning",
        "Multimodal review",
      ],
      notRecommendedFor: [
        "Mission-critical work without verification",
        "Tasks requiring guaranteed proprietary enterprise controls unless configured",
        "Highly specialized domain work without source documents",
      ],
      pricing: "Free tier available; Advanced and API pricing vary by model",
      contextWindow: "Up to 1M tokens on current models",
      reasoningAbility: "high",
      codingAbility: "medium",
      documentAnalysisAbility: "high",
      imageSupport: true,
      recommendedPromptStyle:
        "Provide files or excerpts, desired structure, and evaluation criteria. Ask for citations back to supplied material when possible.",
      tips: [
        "Use Pro for complex analysis and Flash for speed",
        "Break very large inputs into labeled sections",
        "Ask for tables or checklists when comparing options",
        "State whether the answer must stick strictly to provided documents",
      ],
      knownLimitations: [
        "May infer beyond supplied material if not constrained",
        "Enterprise and compliance features depend on deployment mode",
        "Tooling and integrations vary by product entry point",
      ],
      lastUpdated: "2026-07-28",
    },
    {
      id: "perplexity",
      name: "Perplexity",
      provider: "Perplexity AI",
      models: [
        {
          id: "sonar-pro",
          name: "Sonar Pro",
          strengths: ["Web-grounded answers", "Citation-oriented research", "Current information"],
          bestUseCases: ["Market research", "Current events", "Source gathering", "Fact checking"],
          speed: "medium",
          estimatedCost: "medium",
          contextWindow: 128000,
        },
        {
          id: "sonar",
          name: "Sonar",
          strengths: ["Fast web search answers", "Citation support", "Efficient research"],
          bestUseCases: ["Quick lookups", "Topic scanning", "Initial research passes"],
          speed: "fast",
          estimatedCost: "low",
          contextWindow: 128000,
        },
        {
          id: "sonar-reasoning-pro",
          name: "Sonar Reasoning Pro",
          strengths: ["Research plus reasoning", "Multi-source synthesis", "Analytical answers"],
          bestUseCases: ["Comparative research", "Decision support", "Evidence-based summaries"],
          speed: "slow",
          estimatedCost: "high",
          contextWindow: 128000,
        },
      ],
      strengths: [
        "Strong at web-grounded research",
        "Useful when freshness and citations matter",
        "Good for discovery and source comparison",
        "Helpful early in research workflows",
      ],
      weaknesses: [
        "Less suited as a primary long-document workspace",
        "Quality depends on available web sources",
        "Not ideal for private document workflows without upload support",
      ],
      bestUseCases: [
        "Current information research",
        "Competitive scans",
        "Citation-backed summaries",
        "Preliminary fact gathering",
        "Topic exploration",
      ],
      notRecommendedFor: [
        "Confidential client work without proper data controls",
        "Deep review of private workpapers as the primary engine",
        "Production coding inside a repository",
        "Final professional sign-off without verification",
      ],
      pricing: "Free tier available; Pro and enterprise plans available",
      contextWindow: "Approximately 128K tokens depending on model",
      reasoningAbility: "medium",
      codingAbility: "low",
      documentAnalysisAbility: "medium",
      imageSupport: false,
      recommendedPromptStyle:
        "Ask focused research questions, specify timeframe, preferred source types, and whether citations are required.",
      tips: [
        "Request citations for every non-obvious claim",
        " Narrow the timeframe when freshness matters",
        "Use it to gather sources, then analyze privately elsewhere",
        "Ask for pros, cons, and open questions separately",
      ],
      knownLimitations: [
        "Web results may be incomplete or biased",
        "Not a replacement for professional judgment",
        "Private document support depends on product mode",
      ],
      lastUpdated: "2026-07-28",
    },
    {
      id: "cursor",
      name: "Cursor",
      provider: "Cursor",
      models: [
        {
          id: "cursor-auto",
          name: "Cursor Auto",
          strengths: ["Model routing", "Balanced quality and speed", "General coding assistance"],
          bestUseCases: ["Day-to-day coding", "Refactors", "Bug fixing", "Project exploration"],
          speed: "fast",
          estimatedCost: "medium",
          contextWindow: 200000,
        },
        {
          id: "cursor-claude-sonnet",
          name: "Cursor Claude Sonnet",
          strengths: ["Strong code reasoning", "Good editing discipline", "Readable explanations"],
          bestUseCases: ["Feature implementation", "Code review", "Test writing", "Documentation"],
          speed: "medium",
          estimatedCost: "medium",
          contextWindow: 200000,
        },
        {
          id: "cursor-gpt-4-1",
          name: "Cursor GPT-4.1",
          strengths: ["Large codebase context", "Structured edits", "Planning across files"],
          bestUseCases: ["Multi-file changes", "Architecture updates", "Complex refactors"],
          speed: "medium",
          estimatedCost: "high",
          contextWindow: 1000000,
        },
      ],
      strengths: [
        "Deep integration with codebases and developer workflows",
        "Strong for iterative implementation and refactoring",
        "Useful for repo-aware changes and debugging",
        "Supports agent-style coding workflows",
      ],
      weaknesses: [
        "Optimized for software development rather than general business analysis",
        "Quality depends on repository context and prompt clarity",
        "Not designed as a primary document review platform",
      ],
      bestUseCases: [
        "Software development",
        "Refactoring",
        "Debugging",
        "Test generation",
        "Repository-aware implementation",
      ],
      notRecommendedFor: [
        "Tax return review workflows",
        "Legal contract analysis as a primary tool",
        "Non-technical business users without code context",
        "Final compliance sign-off",
      ],
      pricing: "Free tier available; Pro and business plans available",
      contextWindow: "Varies by routed model; up to 1M tokens on supported models",
      reasoningAbility: "medium",
      codingAbility: "high",
      documentAnalysisAbility: "low",
      imageSupport: false,
      recommendedPromptStyle:
        "Reference files, expected behavior, constraints, and acceptance criteria. Ask for minimal, focused diffs.",
      tips: [
        "Point to specific files and functions",
        "State what must not change",
        "Ask for a plan before large edits",
        "Use tests or examples to validate behavior",
      ],
      knownLimitations: [
        "Best suited to code-centric tasks",
        "Large changes still require human review",
        "Model availability and routing may change over time",
      ],
      lastUpdated: "2026-07-28",
    },
  ];

  function clonePlatform(platform) {
    return {
      ...platform,
      models: platform.models.map((model) => ({ ...model })),
      strengths: [...platform.strengths],
      weaknesses: [...platform.weaknesses],
      bestUseCases: [...platform.bestUseCases],
      notRecommendedFor: [...platform.notRecommendedFor],
      tips: [...platform.tips],
      knownLimitations: [...platform.knownLimitations],
    };
  }

  function getAllPlatforms() {
    return PLATFORMS.map((platform) => clonePlatform(platform));
  }

  function getPlatformById(platformId) {
    const platform = PLATFORMS.find((entry) => entry.id === platformId);
    return platform ? clonePlatform(platform) : null;
  }

  function getModelById(platformId, modelId) {
    const platform = PLATFORMS.find((entry) => entry.id === platformId);
    if (!platform) return null;

    const model = platform.models.find((entry) => entry.id === modelId);
    return model ? { ...model } : null;
  }

  return {
    getAllPlatforms,
    getPlatformById,
    getModelById,
  };
})();
