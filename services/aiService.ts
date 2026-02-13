
import { Message, Model, Provider, AppSettings } from '../types';

export class AIService {
  // Use a relative URL if possible, or fallback to the standard localhost
  public static BACKEND_URL = "http://localhost:8000/api/chat";
  private static HEALTH_URL = "http://localhost:8000/api/health";

  /**
   * Pings the backend to see if it is running.
   */
  static async checkBackendHealth(): Promise<boolean> {
    try {
      const response = await fetch(this.HEALTH_URL, { method: 'GET', mode: 'cors' });
      return response.ok;
    } catch (e) {
      return false;
    }
  }

  static async sendMessage(
    model: Model,
    history: Message[],
    userInput: string,
    settings: AppSettings
  ): Promise<Partial<Message>> {
    if (!settings.openRouterKey) {
      throw new Error("OpenRouter API Key is missing. Please add it in settings.");
    }

    const messages = [
      { role: 'system', content: settings.systemPrompt },
      ...history.map(msg => ({ role: msg.role, content: msg.content })),
      { role: 'user', content: userInput }
    ];

    try {
      const response = await fetch(this.BACKEND_URL, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${settings.openRouterKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: model.id,
          messages,
          temperature: settings.temperature,
          include_reasoning: model.id.includes('deepseek-r1') || model.id.includes('thinking')
        })
      });

      // Handle specific HTTP error codes
      if (!response.ok) {
        let errorData;
        try {
          errorData = await response.json();
        } catch (e) {
          throw new Error(`HTTP ${response.status}: The backend returned an unreadable error.`);
        }
        
        const detail = errorData?.detail || `HTTP ${response.status}: Backend communication error`;
        throw new Error(detail);
      }

      const data = await response.json();

      if (!data.choices || data.choices.length === 0) {
        throw new Error("The backend returned an empty response. This may be an issue with the selected model or provider.");
      }

      const assistantMessage = data.choices[0].message;

      return {
        role: 'assistant',
        content: assistantMessage.content || "The model returned an empty message.",
        reasoning: assistantMessage.reasoning || undefined,
        timestamp: Date.now()
      };
    } catch (error) {
      // Catch network errors specifically (TypeError is thrown by fetch on network fail)
      if (error instanceof TypeError && error.message.includes('fetch')) {
        const isUp = await this.checkBackendHealth();
        if (!isUp) {
          throw new Error("Failed to connect to Python Backend. Please ensure 'main.py' is running on http://localhost:8000");
        }
        throw new Error("Network error: The browser blocked the request. Check your browser's console for CORS or Mixed Content warnings.");
      }
      
      console.error("AI Service Error:", error);
      throw error;
    }
  }
}
