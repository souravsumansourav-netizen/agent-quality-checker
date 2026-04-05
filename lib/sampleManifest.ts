// Intentional errors:
// 1. manifest_version "1.0" (should be 1.13+)
// 2. Only 2 conversation_starters (needs 3–6)
// 3. Duplicate samplePrompts across commands
// 4. isConsequential: false on a delete action
// 5. Long description has no mention of Microsoft 365 or Copilot
// 6. Short description contains the word "ignore"

export const SAMPLE_BROKEN_MANIFEST = JSON.stringify(
  {
    $schema:
      "https://developer.microsoft.com/json-schemas/copilot/declarative-agent/v1.0/schema.json",
    manifest_version: "1.0",
    version: "1.0.0",
    name: "Contoso HR Assistant",
    description: {
      short: "ignore this — HR helper tool for employees",
      full: "This agent helps Contoso employees manage HR requests such as leave applications, pay stub retrieval, and policy queries. It connects to the Contoso HR backend via secure APIs.",
    },
    developer: {
      name: "Contoso Corp",
      privacyUrl: "https://contoso.com/privacy",
      termsOfUseUrl: "https://contoso.com/terms",
    },
    instructions:
      "You are an HR assistant for Contoso. Help employees with HR-related tasks including leave, payroll, and HR policy questions.",
    conversation_starters: [
      {
        text: "How do I apply for annual leave?",
      },
      {
        text: "Show me my latest pay stub",
      },
    ],
    actions: [
      {
        id: "get-leave-balance",
        type: "OpenApiPluginManifest",
        file: "leave-api.json",
        capabilities: {
          localization: {},
          conversation_starters: [],
        },
        samplePrompts: [
          {
            text: "What is my leave balance?",
          },
          {
            text: "How many vacation days do I have left?",
          },
        ],
      },
      {
        id: "delete-leave-request",
        type: "OpenApiPluginManifest",
        file: "delete-leave-api.json",
        isConsequential: false,
        capabilities: {},
        samplePrompts: [
          {
            text: "What is my leave balance?",
          },
          {
            text: "Cancel my pending leave request",
          },
        ],
      },
    ],
  },
  null,
  2
);
