
exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Method not allowed" })
    };
  }

  try {
    const { text, classLevel, style } = JSON.parse(event.body || "{}");

    if (!text || !text.trim()) {
      return {
        statusCode: 400,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: "Please upload a PDF with readable text." })
      };
    }

    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return {
        statusCode: 500,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: "Gemini API key is missing in Netlify." })
      };
    }

    // Limit text size to reduce processing time
    const limitedText = text.slice(0, 40000);

    const prompt = `
You are Study Genius AI, a helpful school study assistant.

Create exam-focused study material from the textbook content.

Student class: ${classLevel || "Not specified"}
Notes style: ${style || "Detailed"}

Follow this structure:

1. Chapter Name and Topic
2. Learning Objectives
3. Explanation in Easy Language
4. Important Key Points
5. Difficult Concepts Explained
6. Important Definitions
7. Exam-Focused Questions and Answers
8. Practice Questions (easy, medium and hard)
9. Quick Revision Summary

Make the notes clear and useful for exams.
Use the supplied textbook as your main source.
Do not invent textbook facts.

TEXTBOOK CONTENT:
${limitedText}
`;

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [{ text: prompt }]
            }
          ],
          generationConfig: {
            temperature: 0.4,
            maxOutputTokens: 4096
          }
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return {
        statusCode: response.status,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          error: data.error?.message || "Gemini request failed."
        })
      };
    }

    const notes =
      data.candidates?.[0]?.content?.parts
        ?.map(part => part.text || "")
        .join("\n") || "";

    if (!notes) {
      return {
        statusCode: 500,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          error: "AI returned no notes. Please try again."
        })
      };
    }

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notes })
    };

  } catch (error) {
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        error: error.message || "Something went wrong."
      })
    };
  }
};
