import { NextRequest } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";

export const dynamic = "force-dynamic";

const SYSTEM_PROMPT = `You are an expert developer building Microsoft 365 Copilot declarative agents. 
You will be provided with an original JSON manifest and a list of specific issues (quality check failures and warnings) that were found in it.

Your task is to fix ALL the identified issues and output ONLY the corrected JSON manifest.

RULES:
1. Preserve the user's original intent, wording, and non-problematic fields as closely as possible.
2. Only make changes necessary to satisfy the specific "fixes" provided in the prompt.
3. If the fix requires adding missing fields (like conversation_starters or descriptions), invent sensible, contextually appropriate placeholder values.
4. Output ONLY the raw JSON object. Do not use markdown syntax, code fences, or offer any explanations.
5. The result MUST be a valid, parseable JSON object matching the declarative agent schema.`;

export async function POST(request: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return Response.json(
      { error: "GEMINI_API_KEY environment variable is not set." },
      { status: 500 }
    );
  }

  let body: { manifest: string; checkResults: { status: string; criterion: string; finding: string; fix: string }[] };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (!body.manifest || !Array.isArray(body.checkResults)) {
    return Response.json(
      { error: "manifest and checkResults array are required." },
      { status: 400 }
    );
  }

  const failedItems = body.checkResults.filter(
    (r) => r.status === "fail" || r.status === "warning"
  );
  
  if (failedItems.length === 0) {
     return Response.json(
      { error: "There are no failed items to fix." },
      { status: 400 }
    );
  }

  const prompt = `Here is the original manifest:
${body.manifest}

Here are the specific issues that must be fixed:
${JSON.stringify(failedItems, null, 2)}

Return the corrected JSON manifest now.`;

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: "gemini-2.5-flash",
    generationConfig: {
      responseMimeType: "application/json",
      temperature: 0.1, // Slight temperature to allow inventive placeholder generation if needed
    },
    systemInstruction: SYSTEM_PROMPT,
  });

  try {
    const result = await model.generateContent(prompt);
    const rawContent = result.response.text();
    
    // Strip markdown fences if present
    const cleanContent = rawContent.replace(/^```json\s*/g, '').replace(/```\s*$/g, '').trim();

    // Verify it is parseable
    let fixedJson;
    try {
      fixedJson = JSON.parse(cleanContent);
    } catch {
      return Response.json(
        { error: "Gemini failed to output valid JSON." },
        { status: 500 }
      );
    }
    
    // Return formatted JSON string
    const formattedManifest = JSON.stringify(fixedJson, null, 2);

    return Response.json({ fixedManifest: formattedManifest });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Unknown Gemini error.";
    return Response.json({ error: message }, { status: 500 });
  }
}
