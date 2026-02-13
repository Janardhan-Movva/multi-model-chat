
from fastapi import FastAPI, HTTPException, Header
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
import httpx
import uvicorn

app = FastAPI(title="Multi-model-chat Backend")

# Enhanced CORS configuration for local development and cross-origin fetch
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
    expose_headers=["*"],
)

class Message(BaseModel):
    role: str
    content: str

class ChatRequest(BaseModel):
    model: str
    messages: List[Message]
    temperature: float = 0.7
    include_reasoning: bool = False

@app.get("/")
async def root():
    """Root endpoint to verify backend status."""
    return {"message": "Multi-model-chat Backend is running. Use /api/chat for completions."}

@app.get("/api/health")
async def health_check():
    """Endpoint to verify the backend is running and reachable."""
    return {"status": "ok", "message": "Multi-model-chat backend is active"}

@app.post("/api/chat")
async def chat_completion(
    chat_request: ChatRequest,
    authorization: Optional[str] = Header(None)
):
    if not authorization:
        raise HTTPException(status_code=401, detail="OpenRouter API Key is missing in headers")

    openrouter_url = "https://openrouter.ai/api/v1/chat/completions"
    
    headers = {
        "Authorization": authorization,
        "Content-Type": "application/json",
        "HTTP-Referer": "http://localhost:8000",
        "X-Title": "Multi-model-chat Backend"
    }

    # Pydantic v2 uses model_dump instead of dict
    payload = {
        "model": chat_request.model,
        "messages": [{"role": m.role, "content": m.content} for m in chat_request.messages],
        "temperature": chat_request.temperature,
    }

    # OpenRouter specific: some models use include_reasoning inside a provider object
    # or as a top-level field. Keeping it top-level if True.
    if chat_request.include_reasoning:
        payload["include_reasoning"] = True

    async with httpx.AsyncClient(timeout=120.0) as client:
        try:
            response = await client.post(openrouter_url, json=payload, headers=headers)
            
            if response.status_code != 200:
                try:
                    error_data = response.json()
                    detail = error_data.get("error", {}).get("message", f"OpenRouter error: {response.status_code}")
                except:
                    detail = f"Upstream provider error: {response.status_code}"
                raise HTTPException(status_code=response.status_code, detail=detail)
            
            return response.json()
        except httpx.TimeoutException:
            raise HTTPException(status_code=504, detail="Request to OpenRouter timed out")
        except httpx.RequestError as exc:
            raise HTTPException(status_code=500, detail=f"Backend communication failure: {str(exc)}")

if __name__ == "__main__":
    # Ensure the server runs on all interfaces for better accessibility in dev environments
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
