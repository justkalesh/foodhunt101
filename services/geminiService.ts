export const generateBotResponse = async (userMessage: string, contextData: string): Promise<string> => {
  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ userMessage, contextData }),
    });

    // Too many questions, or too long: the server explains, so pass that on
    if (response.status === 429 || response.status === 400) {
      const data = await response.json().catch(() => ({}));
      return data.error || 'Give me a minute and ask again.';
    }
    if (!response.ok) {
      throw new Error(`Server returned ${response.status}`);
    }

    const data = await response.json();
    return data.response || "Sorry, I couldn't think of an answer.";
  } catch (error) {
    console.warn("Gemini API Error (Using Mock Fallback):", error);
    // FALLBACK FOR DEMO/LOCAL DEV when backend isn't running
    return "I'm having trouble connecting to the AI brain right now (Backend API unreachable). \n\nHowever, I can still tell you that **Northen Delight** is perfect for some real Indian taste.";
  }
};