import { NextRequest } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";

export const dynamic = "force-dynamic";

const SYSTEM_PROMPT = `You are an expert validator for Microsoft 365 Copilot declarative agent manifests. 
You will receive a JSON manifest and must evaluate it against exactly 22 validation rules below.

For each rule, return a JSON object with:
- criterion: short name of the rule (string)
- status: one of "pass", "fail", "warning", "na" (string)
- severity: rate the inherent severity of the rule. YOU MUST INCLUDE THIS FIELD FOR EVERY RULE, even if it passes. Must be one of: "Critical", "High", "Medium", "Low" (string). Use this classification:
  - Critical: safety or security issues like missing isConsequential on delete actions, or prompt injection in descriptions.
  - High: rules that will definitely cause validation rejection like wrong manifest version or missing conversation starters.
  - Medium: rules likely to cause rejection like grammar errors or missing M365 mention.
  - Low: best practice violations.
- finding: what you found in the manifest (string, be specific)
- fix: actionable recommendation if status is fail/warning, or "N/A" if pass (string)

Return ONLY a JSON array of exactly 22 objects — no markdown fences, no explanation. One object per rule.

THE 22 VALIDATION RULES:
1. Manifest Version — Must be "1.13" or higher (semantic versioning). Reject older versions.
2. Name Present — "$schema" and "name" fields must exist and be non-empty strings.
3. Description Short Length — "description.short" must be 1–80 characters long.
4. Description Long Length — "description.full" must be 1–4000 characters long.
5. Description Short No Banned Words — "description.short" must not contain words like "test", "ignore", "todo", "placeholder", "sample", "example".
6. Description Long M365 Mention — "description.full" should mention "Microsoft 365" or "Copilot" to pass app store certification.
7. Conversation Starters Count — "conversation_starters" must have 3–6 items. Fewer than 3 or more than 6 is a fail.
8. Conversation Starters Non-Empty — Each conversation starter "text" field must be a non-empty string.
9. Conversation Starters No Duplicates — All conversation starter texts must be unique (case-insensitive).
10. Actions Present — "actions" array must exist (can be empty, but must be present).
11. Action IDs Unique — Each action object must have a unique "id" field.
12. Action Capabilities Schema — Each action must have a valid "capabilities" or "file" property.
13. isConsequential Safety — Any action whose "id" or description implies deletion, removal, reset, or destructive behavior must have "isConsequential" set to true (not false).
14. Sample Prompts No Duplicates Across Actions — "samplePrompts" values across all actions must be globally unique (case-insensitive).
15. Capabilities Array Valid — If "capabilities" is present at root level, it must be an array.
16. Privacy URL Format — If "developer.privacyUrl" is present, it must start with "https://".
17. Terms of Use URL Format — If "developer.termsOfUseUrl" is present, it must start with "https://".
18. Developer Name Present — "developer.name" must be a non-empty string if developer object exists.
19. Valid JSON Structure — The manifest must be valid parseable JSON with no syntax errors (you already parsed it, so mark pass unless otherwise noted).
20. No Placeholder URLs — URLs must not contain "example.com", "localhost", "TODO", or "placeholder".
21. Instructions Present — "instructions" field (or equivalent) should be present and non-empty for the agent to be functional.
22. Schema URL Valid — "$schema" must be a valid URL starting with "https://".

Evaluate the manifest strictly. For rules that check things not present in the manifest, mark as "na" if the field is truly absent and the rule is conditional, or "fail" if the field is required.

ADDITIONAL CONTEXT RULES:
- If submission type is "Resubmission after Rejection", be extra strict and flag any rule that was previously likely fixable or borderline.
- If agent type is "API Plugin", focus extra attention on action definitions and ensure "isConsequential" flags are correctly applied.`;

export async function POST(request: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return Response.json(
      { error: "GEMINI_API_KEY environment variable is not set." },
      { status: 500 }
    );
  }

  let body: { manifest: string; agentType?: string; submissionType?: string };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (!body.manifest || typeof body.manifest !== "string") {
    return Response.json(
      { error: "manifest field is required." },
      { status: 400 }
    );
  }

  // Validate that the manifest is parseable JSON
  try {
    JSON.parse(body.manifest);
  } catch {
    return Response.json(
      {
        error:
          "The provided manifest is not valid JSON. Please fix syntax errors before running the quality check.",
      },
      { status: 400 }
    );
  }

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: "gemini-2.5-flash",
    generationConfig: {
      responseMimeType: "application/json",
      temperature: 0,
    },
    systemInstruction: SYSTEM_PROMPT,
  });

  try {
    const prompt = `Agent Type: ${body.agentType ?? "Unknown"}, Submission Type: ${body.submissionType ?? "Unknown"}. Evaluate this manifest:\n\n${body.manifest}\n\nReturn a JSON object with key "results" containing an array of exactly 22 check objects.`;

    const result = await model.generateContent(prompt);
    const rawContent = result.response.text();
    console.log("RAW CONTENT FROM GEMINI:", rawContent);

    let parsed;
    try {
      const cleanContent = rawContent.replace(/^```json\s*/g, '').replace(/```\s*$/g, '').trim();
      parsed = JSON.parse(cleanContent);
    } catch {
      return Response.json(
        { error: "Failed to parse Gemini response as JSON." },
        { status: 500 }
      );
    }

    const results = Array.isArray(parsed) ? parsed : (parsed.results ?? []);

    return Response.json({ results });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Unknown Gemini error.";
    return Response.json({ error: message }, { status: 500 });
  }
}
