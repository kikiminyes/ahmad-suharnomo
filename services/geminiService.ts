import { GoogleGenAI } from "@google/genai";

// Initialize Gemini Client
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

/**
 * Analyzes a late attendance reason/photo and provides a professional (or witty) summary.
 */
export const analyzeLateReason = async (
  name: string,
  reason: string,
  imageBase64?: string
): Promise<string> => {
  try {
    const model = "gemini-2.5-flash";
    
    let promptText = `Employee Name: ${name}. 
    The employee is late to work. 
    Reason provided: "${reason}". 
    
    Please provide a short, 1-sentence professional response acknowledging the reason. 
    If the reason sounds like a common excuse, be slightly witty but professional.
    If it sounds serious, be empathetic.
    Translate the response to Indonesian Language (Bahasa Indonesia).`;

    const parts: any[] = [{ text: promptText }];

    if (imageBase64) {
       // Remove header if present (data:image/jpeg;base64,)
       const cleanBase64 = imageBase64.split(',')[1];
       parts.push({
         inlineData: {
           mimeType: "image/jpeg",
           data: cleanBase64
         }
       });
       promptText += " A photo proof was provided. Check if the photo matches the context of the reason.";
    }

    const response = await ai.models.generateContent({
      model: model,
      contents: {
        parts: parts
      }
    });

    return response.text || "Alasan diterima. Silakan mulai bekerja.";
  } catch (error) {
    console.error("Gemini API Error:", error);
    return "Terima kasih konfirmasinya. Data tersimpan.";
  }
};
