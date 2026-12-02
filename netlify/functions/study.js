
exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Method not allowed" })
    };
  }

  try {
    const {
      mode,
      text,
      question,
      classLevel,
      style
    } = JSON.parse(event.body || "{}");

    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return {
        statusCode: 500,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          error: "Gemini API key is missing in Netlify."
        })
      };
    }

    let prompt = "";
    const limitedText =
      typeof text === "string" ? text.slice(0, 40000) : "";

    // AI voice assistant question mode
    if (mode === "question") {
      if (!question || !question.trim()) {
        return {
          statusCode: 400,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            error: "Please enter or speak a question."
          })
        };
      }

      prompt = `
You are Study Genius AI, a friendly school study assistant.

Student class: ${classLevel || "Not specified"}

Answer the student's question in clear, age-appropriate language.
Explain step by step when useful.
Define difficult words and give simple examples.
If textbook context is supplied, use it as the main source.
Do not invent textbook facts.
If the context does not contain the answer, say so clearly.

STUDENT QUESTION:
${question.trim().slice(0, 3000)}

TEXTBOOK CONTEXT:
${limitedText || "No textbook context was supplied."}
`;

    } else {
      // Existing PDF notes mode
      if (!limitedText.trim()) {
        return {
          statusCode: 400,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            error: "Please upload a PDF with readable text."
          })
        };
      }

      prompt = `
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
    }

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
            temperature: mode === "question" ? 0.5 : 0.4,
            maxOutputTokens:
              mode === "question" ? 2048 : 4096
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

    const answerText =
      data.candidates?.[0]?.content?.parts
        ?.map(part => part.text || "")
        .join("\n") || "";

    if (!answerText) {
      return {
        statusCode: 500,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          error: "AI returned an empty response. Please try again."
        })
      };
    }

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        mode === "question"
          ? { answer: answerText }
          : { notes: answerText }
      )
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
