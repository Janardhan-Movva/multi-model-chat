
import React, { useState, useEffect, useRef } from 'react';
import { AVAILABLE_MODELS, INITIAL_SETTINGS } from './constants';
import { ChatSession, Message, Model, AppSettings } from './types';
import { AIService } from './services/aiService';

const App: React.FC = () => {
  const [sessions, setSessions] = useState<ChatSession[]>(() => {
    const saved = localStorage.getItem('mmchat_sessions');
    return saved ? JSON.parse(saved) : [{
      id: 'default',
      title: 'New Conversation',
      messages: [],
      updatedAt: Date.now()
    }];
  });
  const [activeSessionId, setActiveSessionId] = useState<string>(sessions[0].id);
  const [currentModel, setCurrentModel] = useState<Model>(AVAILABLE_MODELS[0]);
  const [settings, setSettings] = useState<AppSettings>(() => {
    const saved = localStorage.getItem('mmchat_settings');
    return saved ? JSON.parse(saved) : INITIAL_SETTINGS;
  });
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [backendStatus, setBackendStatus] = useState<'checking' | 'online' | 'offline'>('checking');
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const activeSession = sessions.find(s => s.id === activeSessionId) || sessions[0];

  // Check backend health on mount and periodically
  useEffect(() => {
    const checkStatus = async () => {
      const isUp = await AIService.checkBackendHealth();
      setBackendStatus(isUp ? 'online' : 'offline');
    };
    checkStatus();
    const interval = setInterval(checkStatus, 30000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    localStorage.setItem('mmchat_sessions', JSON.stringify(sessions));
  }, [sessions]);

  useEffect(() => {
    localStorage.setItem('mmchat_settings', JSON.stringify(settings));
  }, [settings]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeSession.messages, isLoading]);

  const handleSendMessage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMessage: Message = {
      role: 'user',
      content: input,
      timestamp: Date.now()
    };

    const updatedMessages = [...activeSession.messages, userMessage];
    updateSessionMessages(activeSessionId, updatedMessages);
    setInput('');
    setIsLoading(true);

    try {
      const aiResponse = await AIService.sendMessage(
        currentModel,
        activeSession.messages,
        input,
        settings
      );

      const assistantMessage: Message = {
        role: 'assistant',
        content: aiResponse.content || '',
        timestamp: Date.now(),
        modelId: currentModel.id,
        reasoning: aiResponse.reasoning
      };

      updateSessionMessages(activeSessionId, [...updatedMessages, assistantMessage]);
    } catch (error) {
      const errorMessage: Message = {
        role: 'assistant',
        content: `❌ Error: ${error instanceof Error ? error.message : 'An unexpected error occurred.'}`,
        timestamp: Date.now()
      };
      updateSessionMessages(activeSessionId, [...updatedMessages, errorMessage]);
      // If a fetch error occurs, re-check backend status
      if (error instanceof Error && error.message.includes("Failed to connect")) {
        setBackendStatus('offline');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const updateSessionMessages = (sessionId: string, messages: Message[]) => {
    setSessions(prev => prev.map(s => {
      if (s.id === sessionId) {
        let title = s.title;
        if (messages.length === 2 && s.title === 'New Conversation') {
          title = messages[0].content.slice(0, 30) + (messages[0].content.length > 30 ? '...' : '');
        }
        return { ...s, messages, title, updatedAt: Date.now() };
      }
      return s;
    }));
  };

  const createNewSession = () => {
    const newSession: ChatSession = {
      id: Date.now().toString(),
      title: 'New Conversation',
      messages: [],
      updatedAt: Date.now()
    };
    setSessions([newSession, ...sessions]);
    setActiveSessionId(newSession.id);
  };

  const deleteSession = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (sessions.length === 1) {
      updateSessionMessages(id, []);
      return;
    }
    const newSessions = sessions.filter(s => s.id !== id);
    setSessions(newSessions);
    if (activeSessionId === id) {
      setActiveSessionId(newSessions[0].id);
    }
  };

  return (
    <div className="flex h-screen bg-slate-900 text-slate-100 overflow-hidden">
      {/* Sidebar */}
      <aside className={`${isSidebarOpen ? 'w-72' : 'w-0'} flex-shrink-0 bg-slate-950 border-r border-slate-800 transition-all duration-300 flex flex-col overflow-hidden`}>
        <div className="p-4 border-b border-slate-800 flex justify-between items-center">
          <h1 className="font-bold text-xl flex items-center gap-2">
            <i className="fa-solid fa-cube text-blue-500"></i>
            <span className="truncate">Multi-model-chat</span>
          </h1>
          <button onClick={createNewSession} className="text-slate-400 hover:text-white p-2">
            <i className="fa-solid fa-plus"></i>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-2 space-y-1">
          {sessions.map(session => (
            <div
              key={session.id}
              onClick={() => setActiveSessionId(session.id)}
              className={`p-3 rounded-lg cursor-pointer flex justify-between items-center group transition-colors ${activeSessionId === session.id ? 'bg-slate-800 text-white' : 'text-slate-400 hover:bg-slate-900'}`}
            >
              <div className="truncate flex-1 flex items-center gap-2">
                <i className="fa-regular fa-comment text-xs opacity-50"></i>
                <span className="truncate">{session.title}</span>
              </div>
              <button 
                onClick={(e) => deleteSession(session.id, e)}
                className="opacity-0 group-hover:opacity-100 hover:text-red-400 p-1"
              >
                <i className="fa-solid fa-trash-can text-xs"></i>
              </button>
            </div>
          ))}
        </div>

        <div className="p-4 border-t border-slate-800 space-y-2">
          <div className="flex items-center justify-between px-2 text-[10px] uppercase font-bold text-slate-500 tracking-wider">
             <span>Backend Status</span>
             <span className={`flex items-center gap-1 ${backendStatus === 'online' ? 'text-emerald-500' : backendStatus === 'offline' ? 'text-red-500' : 'text-yellow-500'}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${backendStatus === 'online' ? 'bg-emerald-500' : backendStatus === 'offline' ? 'bg-red-500 animate-pulse' : 'bg-yellow-500 animate-pulse'}`}></span>
                {backendStatus}
             </span>
          </div>
          <button 
            onClick={() => setIsSettingsOpen(true)}
            className="w-full flex items-center gap-3 p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
          >
            <i className="fa-solid fa-gear"></i>
            <span>Settings</span>
          </button>
        </div>
      </aside>

      {/* Main Chat Area */}
      <main className="flex-1 flex flex-col min-w-0 bg-slate-900 relative">
        <header className="h-16 border-b border-slate-800 flex items-center justify-between px-6 bg-slate-900/50 backdrop-blur-md sticky top-0 z-10">
          <div className="flex items-center gap-4">
            <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="p-2 hover:bg-slate-800 rounded-lg text-slate-400">
              <i className={`fa-solid ${isSidebarOpen ? 'fa-indent' : 'fa-outdent'}`}></i>
            </button>
            <div className="relative group">
              <button className="flex items-center gap-2 bg-slate-800 px-4 py-2 rounded-xl text-sm font-medium hover:bg-slate-700 transition-colors">
                <i className={`fa-solid ${currentModel.icon} text-blue-400`}></i>
                {currentModel.name}
                <i className="fa-solid fa-chevron-down text-[10px] ml-1 opacity-50"></i>
              </button>
              <div className="absolute top-full left-0 mt-2 w-72 bg-slate-800 border border-slate-700 rounded-xl shadow-2xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50 p-2">
                <div className="text-[10px] uppercase tracking-wider text-slate-500 font-bold px-2 py-1 mb-1">OpenRouter Models</div>
                <div className="max-h-96 overflow-y-auto custom-scrollbar">
                  {AVAILABLE_MODELS.map(model => (
                    <button
                      key={model.id}
                      onClick={() => setCurrentModel(model)}
                      className={`w-full text-left p-3 rounded-lg flex items-start gap-3 transition-colors ${currentModel.id === model.id ? 'bg-blue-600/20 text-blue-300' : 'hover:bg-slate-700'}`}
                    >
                      <i className={`fa-solid ${model.icon} mt-1`}></i>
                      <div>
                        <div className="font-medium text-sm">{model.name}</div>
                        <div className="text-[10px] opacity-60 leading-tight mt-0.5">{model.description}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-4 text-xs font-mono text-slate-500">
             <span className="bg-emerald-900/30 text-emerald-400 px-2 py-1 rounded border border-emerald-800/50">FASTAPI PORT: 8000</span>
             <div className={`h-2 w-2 rounded-full ${isLoading ? 'bg-yellow-500 animate-pulse' : backendStatus === 'online' ? 'bg-green-500' : 'bg-red-500'}`}></div>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-6 space-y-8 custom-scrollbar">
          {backendStatus === 'offline' && activeSession.messages.length === 0 && (
            <div className="p-4 bg-red-900/20 border border-red-500/30 rounded-2xl flex gap-4 max-w-2xl mx-auto items-center animate-in slide-in-from-top-4 duration-300">
              <i className="fa-solid fa-triangle-exclamation text-red-400 text-xl"></i>
              <div className="text-sm">
                <p className="font-bold text-red-200">Backend Unreachable</p>
                <p className="text-red-400/80">The frontend cannot talk to the Python FastAPI server. Make sure <code className="bg-black/30 px-1 rounded">main.py</code> is running on <code className="bg-black/30 px-1 rounded">localhost:8000</code>.</p>
              </div>
            </div>
          )}

          {activeSession.messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-lg mx-auto space-y-4">
              <div className="w-16 h-16 bg-slate-800 rounded-2xl flex items-center justify-center text-3xl mb-4">
                 <i className="fa-solid fa-layer-group text-blue-500"></i>
              </div>
              <h2 className="text-2xl font-bold">Multi-model-chat Architecture</h2>
              <p className="text-slate-400">Modern stack: FastAPI Backend + React Frontend. Securely routing requests through OpenRouter for elite AI performance.</p>
              <div className="grid grid-cols-2 gap-3 w-full mt-8">
                 <button onClick={() => setInput("Explain why FastAPI is great for LLM proxying.")} className="p-4 rounded-xl border border-slate-800 hover:border-slate-700 hover:bg-slate-800/50 text-left text-sm transition-all">
                    "FastAPI benefits for AI..."
                 </button>
                 <button onClick={() => setInput("How does OpenRouter handle model routing?")} className="p-4 rounded-xl border border-slate-800 hover:border-slate-700 hover:bg-slate-800/50 text-left text-sm transition-all">
                    "OpenRouter routing logic..."
                 </button>
              </div>
            </div>
          ) : (
            activeSession.messages.map((msg, i) => (
              <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] md:max-w-[75%] rounded-2xl p-4 ${msg.role === 'user' ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/20' : 'bg-slate-800 text-slate-200 border border-slate-700'}`}>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-[10px] font-bold uppercase tracking-widest opacity-60">
                      {msg.role === 'user' ? 'You' : (msg.modelId?.split('/').pop() || 'AI')}
                    </span>
                    <span className="text-[10px] opacity-40">
                      {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  {msg.reasoning && (
                    <details className="mb-3 bg-slate-900/50 rounded-lg p-3 border border-slate-700/50">
                      <summary className="text-xs font-medium text-slate-400 cursor-pointer list-none flex items-center gap-2">
                        <i className="fa-solid fa-microchip text-[10px]"></i> Reasoning Trace
                      </summary>
                      <div className="mt-2 text-xs text-slate-500 whitespace-pre-wrap italic">
                        {msg.reasoning}
                      </div>
                    </details>
                  )}
                  <div className="prose prose-invert prose-sm max-w-none whitespace-pre-wrap leading-relaxed">
                    {msg.content}
                  </div>
                </div>
              </div>
            ))
          )}
          {isLoading && (
            <div className="flex justify-start">
              <div className="bg-slate-800 border border-slate-700 rounded-2xl p-4 flex items-center gap-3">
                <div className="flex gap-1">
                  <div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                  <div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                  <div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                </div>
                <span className="text-xs text-slate-500 font-medium">FastAPI processing...</span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <div className="p-6 pt-0 bg-gradient-to-t from-slate-900 via-slate-900 to-transparent">
          <form 
            onSubmit={handleSendMessage}
            className="max-w-4xl mx-auto bg-slate-800 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden focus-within:ring-2 focus-within:ring-blue-500/50 transition-all"
          >
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSendMessage();
                }
              }}
              placeholder={`Query ${currentModel.name} via Python Backend...`}
              rows={Math.min(5, input.split('\n').length || 1)}
              className="w-full bg-transparent p-4 resize-none outline-none text-slate-200 placeholder-slate-500 custom-scrollbar"
            />
            <div className="flex items-center justify-between px-4 py-2 bg-slate-800/50 border-t border-slate-700/50">
              <div className="flex items-center gap-4 text-slate-500 text-xs">
                <span className="flex items-center gap-1.5">
                   <kbd className="px-1.5 py-0.5 rounded border border-slate-700 bg-slate-900 text-[10px]">Enter</kbd> to send
                </span>
              </div>
              <button 
                disabled={!input.trim() || isLoading}
                className="bg-blue-600 hover:bg-blue-500 disabled:bg-slate-700 disabled:text-slate-500 text-white p-2 rounded-xl transition-all w-10 h-10 flex items-center justify-center shadow-lg"
              >
                <i className={`fa-solid ${isLoading ? 'fa-spinner fa-spin' : 'fa-paper-plane'}`}></i>
              </button>
            </div>
          </form>
        </div>
      </main>

      {/* Settings Modal */}
      {isSettingsOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setIsSettingsOpen(false)}></div>
          <div className="relative w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="p-6 border-b border-slate-800 flex justify-between items-center">
              <h3 className="text-xl font-bold flex items-center gap-2">
                 <i className="fa-solid fa-sliders text-blue-500"></i>
                 Configuration
              </h3>
              <button onClick={() => setIsSettingsOpen(false)} className="text-slate-500 hover:text-white">
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>
            
            <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto custom-scrollbar">
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-300 flex items-center gap-2">
                  <i className="fa-solid fa-key text-xs opacity-50"></i>
                  OpenRouter API Key
                </label>
                <input
                  type="password"
                  value={settings.openRouterKey}
                  onChange={(e) => setSettings({ ...settings, openRouterKey: e.target.value })}
                  placeholder="sk-or-v1-..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-slate-200 outline-none focus:border-blue-500 transition-all"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-300 flex items-center gap-2">
                  <i className="fa-solid fa-terminal text-xs opacity-50"></i>
                  Global System Prompt
                </label>
                <textarea
                  value={settings.systemPrompt}
                  onChange={(e) => setSettings({ ...settings, systemPrompt: e.target.value })}
                  rows={4}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-slate-200 outline-none focus:border-blue-500 transition-all resize-none text-sm"
                />
              </div>

              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <label className="text-sm font-medium text-slate-300">Temperature</label>
                  <span className="text-xs font-mono bg-slate-800 px-2 py-1 rounded text-blue-400">{settings.temperature}</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="2"
                  step="0.1"
                  value={settings.temperature}
                  onChange={(e) => setSettings({ ...settings, temperature: parseFloat(e.target.value) })}
                  className="w-full accent-blue-500"
                />
              </div>

              <div className={`p-4 rounded-2xl flex gap-4 border transition-colors ${backendStatus === 'online' ? 'bg-emerald-600/10 border-emerald-600/20' : 'bg-red-600/10 border-red-600/20'}`}>
                 <i className={`fa-solid ${backendStatus === 'online' ? 'fa-server text-emerald-400' : 'fa-plug-circle-exclamation text-red-400'} mt-1`}></i>
                 <div className="text-xs leading-relaxed">
                   {backendStatus === 'online' 
                    ? "Backend is active on port 8000. All requests proxied through local FastAPI."
                    : "Backend is currently unreachable. Make sure your FastAPI server is running locally."}
                 </div>
              </div>
            </div>

            <div className="p-6 bg-slate-950/50 border-t border-slate-800 flex justify-end">
              <button 
                onClick={() => setIsSettingsOpen(false)}
                className="bg-blue-600 hover:bg-blue-500 text-white font-bold px-6 py-2.5 rounded-xl transition-all"
              >
                Apply Settings
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
