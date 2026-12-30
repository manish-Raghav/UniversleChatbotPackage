
import { GoogleGenAI } from "@google/genai";

export function createGeminiProvider({ apiKey, model }) {
  if (!apiKey) {
    throw new Error("Gemini API key is required.");
  }

  if (!model) {
    throw new Error("Gemini model is required.");
  }

  const ai = new GoogleGenAI({ apiKey });

  async function generateText(prompt, options = {}) {
    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
      throw new Error("A valid prompt is required.");
    }

    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          ...(options.maxOutputTokens !== undefined
            ? { maxOutputTokens: options.maxOutputTokens }
            : {}),
          ...(options.temperature !== undefined
            ? { temperature: options.temperature }
            : {})
        }
      });

      return response.text;
    } catch (error) {
      throw new Error(`Gemini API request failed: ${error.message}`, {
        cause: error
      });
    }
  }

  async function* generateTextStream(prompt, options = {}) {
    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
      throw new Error("A valid prompt is required.");
    }

    try {
      const stream = await ai.models.generateContentStream({
        model,
        contents: prompt,
        config: {
          ...(options.maxOutputTokens !== undefined
            ? { maxOutputTokens: options.maxOutputTokens }
            : {}),
          ...(options.temperature !== undefined
            ? { temperature: options.temperature }
            : {})
        }
      });

      for await (const chunk of stream) {
        if (typeof chunk.text === "string" && chunk.text.length > 0) {
          yield chunk.text;
        }
      }
    } catch (error) {
      throw new Error(`Gemini streaming request failed: ${error.message}`, {
        cause: error
      });
    }
  }

  return {
    generateText,
    generateTextStream
  };
}
