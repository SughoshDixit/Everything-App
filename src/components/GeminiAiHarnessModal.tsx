import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  RotateCcw,
  Sparkles,
  Sliders,
  Terminal,
  Copy,
  Check,
  Volume2,
  Key,
  ChevronDown,
  ChevronUp,
  Activity,
  Flame,
  ShieldCheck,
  Send,
  Clock
} from 'lucide-react';
import { GeminiAiService, type AiChatMessage } from '../services/geminiAiService';
import { speakText } from '../utils/audioCoach';
import { playMechanicalClick, playLevelUpChime } from '../utils/audio';

interface GeminiAiHarnessModalProps {
  onClose: () => void;
  initialPrompt?: string;
  athleteContext?: {
    athleteName?: string;
    streakCount?: number;
    recentPace?: string;
    weeklyDistanceKm?: number;
    todayActivitiesSummary?: string;
  };
}

const PRESETS = [
  {
    id: 'briefing',
    label: '⚡ Pre-Run Briefing',
    icon: Flame,
    prompt: 'Synthesize a high-energy, 15-second pre-run tactical directive for my morning tempo run. Infuse Arne Slot pressing intensity and Indian Armed Forces resolve.'
  },
  {
    id: 'excuse',
    label: '🛡️ Excuse Buster',
    icon: ShieldCheck,
    prompt: 'My legs feel heavy and sleep was short. Convince me why I should still execute today\'s discipline drill using Captain Vikram Batra ethos and Anfield belief.'
  },
  {
    id: 'captions',
    label: '📸 Social Captions',
    icon: Sparkles,
    prompt: 'Generate 3 crisp captions for my latest workout: 1) Anfield Banter, 2) Indian Armed Forces Grit, 3) Minimalist Athlete Telemetry.'
  },
  {
    id: 'nutrition',
    label: '🥗 Fuel & Recovery',
    icon: Activity,
    prompt: 'Specify post-workout protein, hydration, electrolytes, and carb recovery targets after an intense 90-minute pitch session.'
  },
  {
    id: 'split_cue',
    label: '🎙️ Split Voice Cue',
    icon: Volume2,
    prompt: 'Write a 10-word audio cue spoken through headphones at km 7 when pace slips slightly.'
  }
];

/**
 * Unified Multi-Turn Gemini Coach drawer combining 1-hour persistent conversation memory
 * with optional model selection, sampling controls, and raw payload inspection.
 */
export const GeminiAiHarnessModal: React.FC<GeminiAiHarnessModalProps> = ({
  onClose,
  initialPrompt,
  athleteContext
}) => {
  const athleteName = athleteContext?.athleteName || 'Sughosh Dixit';
  const [customKey, setCustomKey] = useState<string>(() => {
    try {
      return typeof localStorage !== 'undefined' ? (localStorage.getItem('gemini_api_key') || '') : '';
    } catch {
      return '';
    }
  });
  const [tempKey, setTempKey] = useState<string>(customKey);
  const effectiveApiKey = GeminiAiService.getEffectiveApiKey(customKey);
  const proxyUrl = GeminiAiService.getProxyUrl();
  const hasBuiltInKey = GeminiAiService.hasBuiltInKey();
  const hasCloudAccess = Boolean(proxyUrl || effectiveApiKey);

  const [showKeyInput, setShowKeyInput] = useState<boolean>(false);
  const [showTuning, setShowTuning] = useState<boolean>(false);
  const [model, setModel] = useState<string>('gemini-3.5-flash-lite');
  const [temperature, setTemperature] = useState<number>(0.8);
  const [topP, setTopP] = useState<number>(0.95);
  const [maxTokens, setMaxTokens] = useState<number>(600);

  const [messages, setMessages] = useState<AiChatMessage[]>(() =>
    GeminiAiService.get1HourThread(athleteName).messages
  );
  const [remainingMinutes, setRemainingMinutes] = useState<number>(() =>
    GeminiAiService.get1HourThread(athleteName).remainingMinutes
  );
  const [input, setInput] = useState<string>(initialPrompt || '');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [expandedJsonId, setExpandedJsonId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const activeAthleteContext = {
    athleteName,
    streakCount: athleteContext?.streakCount ?? 14,
    recentPace: athleteContext?.recentPace || '4:40 /km',
    weeklyDistanceKm: athleteContext?.weeklyDistanceKm ?? 28.5,
    todayActivitiesSummary: athleteContext?.todayActivitiesSummary
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const handleSendMessage = async (textToSend?: string) => {
    const query = (textToSend ?? input).trim();
    if (!query || isLoading) return;

    playMechanicalClick();
    if (!textToSend) {
      setInput('');
    }

    const userMsg: AiChatMessage = {
      id: `usr_${Date.now()}`,
      sender: 'user',
      text: query,
      timestamp: Date.now()
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    GeminiAiService.saveThread(nextHistory);
    setRemainingMinutes(60);
    setIsLoading(true);

    try {
      const aiMsg = await GeminiAiService.askAi(
        query,
        nextHistory,
        activeAthleteContext,
        {
          overrideKey: customKey,
          model,
          temperature,
          topP,
          maxOutputTokens: maxTokens
        }
      );

      const updatedThread = [...nextHistory, aiMsg];
      setMessages(updatedThread);
      GeminiAiService.saveThread(updatedThread);
      playLevelUpChime();
    } catch (err: any) {
      const errorMsg: AiChatMessage = {
        id: `ai_err_${Date.now()}`,
        sender: 'assistant',
        text: `Execution failed: ${err?.message || err}`,
        timestamp: Date.now(),
        badge: '⚠️ Fallback Notice',
        modelUsed: model
      };
      const updatedThread = [...nextHistory, errorMsg];
      setMessages(updatedThread);
      GeminiAiService.saveThread(updatedThread);
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetThread = () => {
    playMechanicalClick();
    GeminiAiService.clearThread();
    const fresh = GeminiAiService.get1HourThread(athleteName);
    setMessages(fresh.messages);
    setRemainingMinutes(fresh.remainingMinutes);
    setExpandedJsonId(null);
  };

  const handleCopyText = (msg: AiChatMessage) => {
    navigator.clipboard.writeText(msg.text);
    setCopiedMsgId(msg.id);
    setTimeout(() => setCopiedMsgId(null), 2000);
  };

  const handleSpeak = (msg: AiChatMessage) => {
    setSpeakingMsgId(msg.id);
    speakText(msg.text);
    setTimeout(() => setSpeakingMsgId(null), 8000);
  };

  const latestAssistantId = [...messages].reverse().find((m) => m.sender === 'assistant')?.id;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/85 backdrop-blur-md p-0 sm:p-4 animate-in fade-in duration-150">
      <div className="w-full max-w-2xl h-[94dvh] sm:h-[88vh] max-h-[860px] bg-[#0E131B] border border-white/10 rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden text-white font-sans">
        {/* Mobile pull indicator */}
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-white/20 sm:hidden shrink-0" />

        {/* Header Bar */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-white/10 bg-[#121824]/90 backdrop-blur-md shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#CCFF00]/15 text-[#CCFF00] border border-[#CCFF00]/30 shadow-sm">
              <Sparkles size={16} />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h2 className="text-sm sm:text-base font-extrabold tracking-tight font-display text-white">
                  Gemini Coach
                </h2>
                <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase font-mono bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                  {model === 'on-device' || !hasCloudAccess
                    ? 'ON-DEVICE'
                    : proxyUrl
                      ? 'PROXY CLOUD'
                      : 'LIVE CLOUD'}
                </span>
              </div>
              <p className="text-[10px] text-zinc-400 flex items-center gap-1.5 truncate">
                <span>
                  {activeAthleteContext.athleteName} · {activeAthleteContext.streakCount}d streak · {activeAthleteContext.recentPace}
                </span>
                <span className="hidden sm:inline-flex items-center gap-1 text-zinc-500">
                  · <Clock size={10} /> {remainingMinutes}m thread
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={handleResetThread}
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white transition cursor-pointer"
              title="Start fresh 1-hour conversation"
              aria-label="Reset conversation thread"
            >
              <RotateCcw size={15} />
            </button>
            <button
              onClick={() => setShowKeyInput(!showKeyInput)}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-bold transition cursor-pointer ${
                hasCloudAccess
                  ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/25'
                  : 'bg-amber-500/15 text-amber-300 border-amber-500/30 hover:bg-amber-500/25'
              }`}
              title="Configure Google Gemini API Key"
            >
              <Key size={12} />
              <span className="hidden xs:inline">
                {customKey.trim()
                  ? 'Custom Key'
                  : proxyUrl
                    ? 'Proxy Active'
                    : hasBuiltInKey
                      ? 'Cloud Key'
                      : 'Add Key'}
              </span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white transition cursor-pointer"
              aria-label="Close Gemini AI"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* API Key Drawer (Expandable) */}
        {showKeyInput && (
          <div className="px-4 py-3 bg-[#151c2a] border-b border-white/10 space-y-2 animate-in slide-in-from-top-2 shrink-0">
            <div className="flex items-center justify-between text-xs text-zinc-300">
              <div className="flex items-center gap-1.5 font-bold text-white text-[11px]">
                <Key size={13} className="text-[#CCFF00]" />
                <span>
                  {proxyUrl
                    ? 'Server Gemini Proxy Configured (Optional Key Override)'
                    : hasBuiltInKey
                      ? 'Built-in Cloud Key Active (Optionally Override)'
                      : 'Google Gemini API Key'}
                </span>
              </div>
              <a
                href="https://aistudio.google.com/app/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[10px] text-[#CCFF00] hover:underline font-mono"
              >
                Get Key ↗
              </a>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="password"
                value={tempKey}
                onChange={(e) => setTempKey(e.target.value)}
                placeholder={hasBuiltInKey ? 'Using built-in cloud routing (paste to override)...' : 'Paste Gemini API key...'}
                className="flex-1 bg-black/50 border border-white/15 rounded-xl px-3 py-1.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#CCFF00] font-mono"
              />
              <button
                onClick={() => {
                  const trimmed = tempKey.trim();
                  setCustomKey(trimmed);
                  if (trimmed) {
                    localStorage.setItem('gemini_api_key', trimmed);
                    setShowKeyInput(false);
                  }
                }}
                className="px-3 py-1.5 rounded-xl bg-[#CCFF00] hover:bg-[#b8e600] text-black font-extrabold text-xs transition cursor-pointer shrink-0"
              >
                Save
              </button>
              {customKey && (
                <button
                  onClick={() => {
                    setCustomKey('');
                    setTempKey('');
                    localStorage.removeItem('gemini_api_key');
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 font-bold text-xs border border-rose-500/20 transition cursor-pointer shrink-0"
                >
                  Reset
                </button>
              )}
            </div>
          </div>
        )}

        {/* Model + Tuning Bar */}
        <div className="px-4 py-2 bg-[#111620] border-b border-white/10 shrink-0 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <select
              aria-label="Gemini model"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="flex-1 bg-[#1A2232] border border-white/10 rounded-xl px-2.5 py-1.5 text-xs font-bold text-white focus:outline-none focus:border-[#CCFF00] truncate"
            >
              <option value="gemini-3.5-flash-lite">Gemini 3.5 Flash-Lite (Recommended)</option>
              <option value="gemini-3.5-flash">Gemini 3.5 Flash</option>
              <option value="gemini-3.8-flash">Gemini 3.8 Flash</option>
              <option value="on-device">On-Device Synthesizer (Offline)</option>
            </select>

            <button
              type="button"
              onClick={() => setShowTuning(!showTuning)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer shrink-0 ${
                showTuning
                  ? 'bg-[#CCFF00]/15 text-[#CCFF00] border-[#CCFF00]/40'
                  : 'bg-white/5 border-white/10 text-zinc-300 hover:text-white'
              }`}
            >
              <Sliders size={13} />
              <span>{showTuning ? 'Done' : 'Tune'}</span>
            </button>
          </div>

          {showTuning && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-2xl bg-[#161E2C] border border-white/10 animate-in fade-in duration-150">
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
                    Temperature
                  </label>
                  <span className="font-mono text-[10px] font-bold text-[#CCFF00]">{temperature}</span>
                </div>
                <input
                  type="range"
                  min="0.0"
                  max="1.0"
                  step="0.05"
                  value={temperature}
                  onChange={(e) => setTemperature(parseFloat(e.target.value))}
                  className="w-full accent-[#CCFF00] cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
                    Top-P
                  </label>
                  <span className="font-mono text-[10px] font-bold text-[#CCFF00]">{topP}</span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="1.0"
                  step="0.05"
                  value={topP}
                  onChange={(e) => setTopP(parseFloat(e.target.value))}
                  className="w-full accent-[#CCFF00] cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
                    Max Tokens
                  </label>
                  <span className="font-mono text-[10px] font-bold text-[#CCFF00]">{maxTokens}</span>
                </div>
                <input
                  type="range"
                  min="150"
                  max="1200"
                  step="50"
                  value={maxTokens}
                  onChange={(e) => setMaxTokens(parseInt(e.target.value, 10))}
                  className="w-full accent-[#CCFF00] cursor-pointer"
                />
              </div>
            </div>
          )}
        </div>

        {/* Scrollable Multi-Turn Conversation Feed */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.map((msg) => {
            const isUser = msg.sender === 'user';
            const isLatestAssistant = msg.id === latestAssistantId;
            const isJsonOpen = expandedJsonId === msg.id;

            if (isUser) {
              return (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-[#CCFF00] px-3.5 py-2.5 text-xs sm:text-sm font-medium text-black shadow-md">
                    {msg.text}
                  </div>
                </div>
              );
            }

            return (
              <div key={msg.id} className="space-y-2">
                <div className="rounded-2xl rounded-bl-sm bg-[#121824] border border-white/10 p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-bold text-[#CCFF00]">
                        {msg.badge || '✨ Gemini Coach'}
                      </span>
                      {typeof msg.latencyMs === 'number' && (
                        <span className="text-[10px] font-mono text-zinc-400">
                          ⚡ {msg.latencyMs}ms {msg.modelUsed ? `· ${msg.modelUsed}` : ''}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleSpeak(msg)}
                        disabled={speakingMsgId === msg.id}
                        className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[10px] font-bold text-zinc-200 transition cursor-pointer"
                        title="Listen"
                      >
                        <Volume2
                          size={11}
                          className={speakingMsgId === msg.id ? 'text-[#CCFF00] animate-pulse' : 'text-zinc-400'}
                        />
                        <span>{speakingMsgId === msg.id ? 'Playing' : 'Listen'}</span>
                      </button>

                      <button
                        onClick={() => handleCopyText(msg)}
                        className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[10px] font-bold text-zinc-200 transition cursor-pointer"
                        title="Copy reply"
                      >
                        {copiedMsgId === msg.id ? <Check size={11} className="text-emerald-400" /> : <Copy size={11} />}
                        <span>{copiedMsgId === msg.id ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="text-xs sm:text-sm text-zinc-100 leading-relaxed whitespace-pre-wrap select-text">
                    {msg.text}
                  </div>

                  {Boolean(msg.rawRequest || msg.rawResponse) && (
                    <div className="pt-1">
                      <button
                        onClick={() => setExpandedJsonId(isJsonOpen ? null : msg.id)}
                        className="flex items-center gap-1 text-[10px] font-mono text-zinc-500 hover:text-zinc-300 cursor-pointer"
                      >
                        <Terminal size={11} />
                        <span>{isJsonOpen ? 'Hide Raw JSON' : 'Inspect JSON Payload'}</span>
                        {isJsonOpen ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
                      </button>

                      {isJsonOpen && (
                        <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[10px] font-mono animate-in fade-in">
                          <div className="p-2 rounded-xl bg-black/60 border border-white/10 overflow-x-auto max-h-40">
                            <div className="text-zinc-400 font-bold mb-1">REQUEST:</div>
                            <pre className="text-sky-300">{JSON.stringify(msg.rawRequest, null, 2)}</pre>
                          </div>
                          <div className="p-2 rounded-xl bg-black/60 border border-white/10 overflow-x-auto max-h-40">
                            <div className="text-zinc-400 font-bold mb-1">RESPONSE:</div>
                            <pre className="text-emerald-300">{JSON.stringify(msg.rawResponse, null, 2)}</pre>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {isLatestAssistant && msg.suggestedPrompts && msg.suggestedPrompts.length > 0 && (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {msg.suggestedPrompts.slice(0, 3).map((suggestion) => (
                      <button
                        key={suggestion}
                        onClick={() => handleSendMessage(suggestion)}
                        disabled={isLoading}
                        className="px-2.5 py-1 rounded-full bg-white/5 hover:bg-[#CCFF00]/15 border border-white/10 hover:border-[#CCFF00]/40 text-[11px] text-zinc-300 hover:text-[#CCFF00] transition cursor-pointer"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          {isLoading && (
            <div className="rounded-2xl bg-[#121824] border border-white/10 px-4 py-3 text-xs text-zinc-400 flex items-center gap-2">
              <RotateCcw size={13} className="animate-spin text-[#CCFF00]" />
              <span>Gemini Coach analyzing your telemetry...</span>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Sticky Bottom Preset Chips & Multi-Turn Composer */}
        <div className="px-4 pt-2.5 pb-4 border-t border-white/10 bg-[#121824]/95 space-y-2.5 shrink-0">
          <div className="flex items-center gap-2 overflow-x-auto scrollbar-none py-0.5 -mx-1 px-1">
            {PRESETS.map((p) => {
              const Icon = p.icon;
              return (
                <button
                  key={p.id}
                  onClick={() => handleSendMessage(p.prompt)}
                  disabled={isLoading}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-white/10 bg-white/5 hover:bg-[#CCFF00] hover:text-black hover:border-[#CCFF00] text-zinc-300 text-[11px] font-semibold whitespace-nowrap shrink-0 transition cursor-pointer active:scale-95 disabled:opacity-50"
                >
                  <Icon size={12} />
                  <span>{p.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-end gap-2">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSendMessage();
                }
              }}
              rows={2}
              placeholder="Ask follow-ups, request pacing splits, or tap a tactical pill above..."
              className="flex-1 bg-[#0B0F17] border border-white/15 rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-[#CCFF00] resize-none"
            />
            <button
              onClick={() => handleSendMessage()}
              disabled={isLoading || !input.trim()}
              aria-label="Send message to Gemini Coach"
              className="flex h-10 px-4 items-center justify-center gap-1.5 rounded-2xl bg-[#CCFF00] hover:bg-[#b8e600] disabled:opacity-45 text-black font-extrabold text-xs shadow-md shadow-[#CCFF00]/20 transition cursor-pointer active:scale-95 shrink-0"
            >
              {isLoading ? <RotateCcw size={14} className="animate-spin" /> : <Send size={14} />}
              <span className="hidden xs:inline">Ask</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
export const GeminiCoachModal = GeminiAiHarnessModal;
