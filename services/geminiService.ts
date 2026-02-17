
import { GoogleGenAI, Type } from "@google/genai";
import { JobListing, UserPreferences, JobSource } from "../types";

/**
 * Utility to handle API calls with simple retry logic for 500 errors.
 */
async function callGeminiWithRetry(fn: () => Promise<any>, retries = 2): Promise<any> {
  try {
    return await fn();
  } catch (error: any) {
    if (retries > 0 && (error.message?.includes('500') || error.status === 'INTERNAL' || error.status === 500)) {
      console.warn(`Gemini 500 error detected. Retrying... (${retries} left)`);
      await new Promise(resolve => setTimeout(resolve, 2000));
      return callGeminiWithRetry(fn, retries - 1);
    }
    throw error;
  }
}

export async function findAndAnalyzeJobs(
  preferences: UserPreferences,
  resumeBase64: string,
  resumeMimeType: string
): Promise<JobListing[]> {
  const { companyName, jobTitle, location } = preferences;
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

  // Step 1: Search for jobs using Flash
  const searchPrompt = `Find exactly 5 current and active job openings for "${jobTitle}" at "${companyName}" in or near "${location}".
  For each job, provide the Title, Company, Location, and a direct URL.`;

  const searchResponse = await callGeminiWithRetry(() => 
    ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: searchPrompt,
      config: {
        tools: [{ googleSearch: {} }],
      },
    })
  );

  const searchData = searchResponse.text;
  const groundingChunks = searchResponse.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  const extractedSources: JobSource[] = groundingChunks
    .filter(chunk => chunk.web)
    .map(chunk => ({
      uri: chunk.web!.uri,
      title: chunk.web!.title || 'Job Listing'
    }));

  // Step 2: Compare with resume
  const analysisPrompt = `
    Check these job listings against the provided resume.
    
    JOB LISTINGS:
    ${searchData}

    TASK:
    1. Extract individual job listings.
    2. Give each a match score from 0-100 based on the resume.
    3. Explain in 1-2 simple sentences why it's a good fit.
    4. Return the top 3 results in JSON format.
  `;

  const finalResponse = await callGeminiWithRetry(() =>
    ai.models.generateContent({
      model: "gemini-3-pro-preview",
      contents: {
        parts: [
          { text: analysisPrompt },
          { inlineData: { data: resumeBase64, mimeType: resumeMimeType } }
        ]
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            jobs: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  company: { type: Type.STRING },
                  location: { type: Type.STRING },
                  url: { type: Type.STRING },
                  score: { type: Type.NUMBER },
                  matchReason: { type: Type.STRING }
                },
                required: ["title", "company", "score", "matchReason", "url"]
              }
            }
          },
          required: ["jobs"]
        }
      }
    })
  );

  try {
    const result = JSON.parse(finalResponse.text.trim());
    return (result.jobs || []).map((job: any) => ({
      ...job,
      id: Math.random().toString(36).substr(2, 9),
      sources: extractedSources
    }));
  } catch (error) {
    console.error("Parse Error:", finalResponse.text);
    throw new Error("Something went wrong analyzing the jobs. Please try again.");
  }
}

export async function generateNotificationContent(
  method: 'email' | 'telegram',
  jobs: JobListing[]
): Promise<string> {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const simplifiedJobs = jobs.map(j => ({ t: j.title, c: j.company, s: j.score, u: j.url }));
  const prompt = `Write a short, friendly message for these job matches: ${JSON.stringify(simplifiedJobs)}. Mention the match scores and links. Keep it brief.`;

  const response = await callGeminiWithRetry(() =>
    ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt
    })
  );

  return response.text || "Your job matches are ready!";
}

export async function sendNotification(
  method: 'email' | 'telegram',
  handle: string,
  content: string
): Promise<boolean> {
  if (method === 'email' || (handle.includes('@') && !handle.startsWith('@'))) {
    const subject = encodeURIComponent("Scope: We found your next job!");
    const body = encodeURIComponent(content);
    window.location.href = `mailto:${handle}?subject=${subject}&body=${body}`;
  } else {
    await navigator.clipboard.writeText(content);
    const tgHandle = handle.replace('@', '');
    window.open(`https://t.me/${tgHandle}`, '_blank');
  }
  return true;
}
