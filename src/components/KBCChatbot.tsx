
"use client";

import {
  FormEvent,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Bot,
  X,
  Send,
  Sparkles,
  Minimize2,
  RotateCcw,
  Mic,
  Volume2,
  VolumeX,
} from "lucide-react";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

type VoiceLanguage = "ta-IN" | "en-IN";

type SpeechRecognitionAlternative = {
  transcript: string;
};

type SpeechRecognitionResult = {
  0: SpeechRecognitionAlternative;
  isFinal: boolean;
  length: number;
};

type SpeechRecognitionEvent = {
  resultIndex: number;
  results: SpeechRecognitionResult[];
};

type SpeechRecognitionErrorEvent = {
  error: string;
};

type SpeechRecognitionInstance = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  }
}

const welcomeMessage: ChatMessage = {
  role: "assistant",
  content:
    "Vanakkam! வணக்கம்! ✨ Welcome to KBC Salon Academy. I'm your KBC Beauty Assistant. Ask me about our courses, makeup lessons, hair styling or enrolment. How can I help you today?",
};

const quickQuestions = [
  "What courses are available?",
  "Makeup course details",
  "How can I enrol?",
  "What is the course duration?",
];

export default function KBCChatbot() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const [messages, setMessages] = useState<ChatMessage[]>([
    welcomeMessage,
  ]);

  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voiceLanguage, setVoiceLanguage] =
    useState<VoiceLanguage>("ta-IN");

  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [voiceError, setVoiceError] = useState("");

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const recognitionRef =
    useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages, isLoading]);

  useEffect(() => {
    if (isOpen) {
      const timer = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 200);

      return () => window.clearTimeout(timer);
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
      window.speechSynthesis?.cancel();
    };
  }, []);

  const closeChat = () => {
    recognitionRef.current?.abort();
    window.speechSynthesis?.cancel();

    setIsListening(false);
    setIsSpeaking(false);
    setIsOpen(false);
  };

  const startListening = () => {
    setVoiceError("");

    if (isLoading) return;

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const SpeechRecognition =
      window.SpeechRecognition ||
      window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setVoiceError(
        "Voice recognition is unavailable in this browser. Please try Chrome."
      );
      return;
    }

    try {
      recognitionRef.current?.abort();

      const recognition = new SpeechRecognition();

      recognition.lang = voiceLanguage;
      recognition.continuous = false;
      recognition.interimResults = false;

      recognition.onstart = () => {
        setIsListening(true);
        setVoiceError("");
      };

      recognition.onresult = (event) => {
        let transcript = "";

        for (
          let i = event.resultIndex;
          i < event.results.length;
          i++
        ) {
          transcript += event.results[i][0].transcript;
        }

        if (transcript.trim()) {
          setInput((previous) =>
            previous
              ? `${previous} ${transcript.trim()}`
              : transcript.trim()
          );
        }
      };

      recognition.onerror = (event) => {
        setIsListening(false);

        if (event.error === "not-allowed") {
          setVoiceError(
            "Please allow microphone permission in your browser."
          );
        } else if (event.error === "no-speech") {
          setVoiceError(
            "No speech detected. Please try speaking again."
          );
        } else if (event.error !== "aborted") {
          setVoiceError(
            "Voice recognition failed. Please try again."
          );
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsListening(false);
      setVoiceError("Unable to start microphone. Please try again.");
    }
  };

  const speakText = (text: string) => {
    if (!voiceEnabled) return;

    if (!("speechSynthesis" in window)) {
      setVoiceError(
        "Speech playback is not supported in this browser."
      );
      return;
    }

    window.speechSynthesis.cancel();

    const containsTamil = /[\u0B80-\u0BFF]/.test(text);

    const utterance = new SpeechSynthesisUtterance(text);

    utterance.lang = containsTamil ? "ta-IN" : "en-IN";
    utterance.rate = 0.9;
    utterance.pitch = 1.05;
    utterance.volume = 1;

    const voices = window.speechSynthesis.getVoices();

    const preferredVoice = voices.find((voice) => {
      const lang = voice.lang.toLowerCase();

      if (containsTamil) {
        return lang.startsWith("ta");
      }

      return lang === "en-in";
    });

    const fallbackVoice = voices.find((voice) =>
      voice.lang.toLowerCase().startsWith(
        containsTamil ? "ta" : "en"
      )
    );

    const selectedVoice = preferredVoice || fallbackVoice;

    if (selectedVoice) {
      utterance.voice = selectedVoice;
    }

    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    window.speechSynthesis.speak(utterance);
  };

  const stopSpeaking = () => {
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
  };

  const sendMessage = async (text?: string) => {
    const messageText = (text ?? input).trim();

    if (!messageText || isLoading) return;

    recognitionRef.current?.abort();
    setIsListening(false);

    window.speechSynthesis.cancel();
    setIsSpeaking(false);

    setVoiceError("");

    const updatedMessages: ChatMessage[] = [
      ...messages,
      {
        role: "user",
        content: messageText,
      },
    ];

    setMessages(updatedMessages);
    setInput("");
    setIsLoading(true);

    try {
      const conversation = updatedMessages
        .filter(
          (message, index) =>
            !(index === 0 && message.role === "assistant")
        )
        .slice(-12);

      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messages: conversation,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error ||
            "Unable to connect to the KBC AI assistant."
        );
      }

      if (!data.answer) {
        throw new Error("The assistant returned an empty response.");
      }

      const assistantMessage: ChatMessage = {
        role: "assistant",
        content: data.answer,
      };

      setMessages((previous) => [
        ...previous,
        assistantMessage,
      ]);

      speakText(data.answer);
    } catch (error) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again.";

      setMessages((previous) => [
        ...previous,
        {
          role: "assistant",
          content: `I'm sorry! ${errorMessage}`,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    sendMessage();
  };

  const resetChat = () => {
    recognitionRef.current?.abort();
    window.speechSynthesis.cancel();

    setMessages([welcomeMessage]);
    setInput("");
    setIsListening(false);
    setIsSpeaking(false);
    setVoiceError("");
  };

  return (
    <>
      {/* FLOATING KBC LOGO BUTTON */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="kbc-ai-launcher"
          aria-label="Open KBC AI assistant"
        >
          <span className="kbc-ai-launcher-glow" />

          <img
            src="/api/public/academy-logo"
            alt="KBC Salon Academy Logo"
            className="kbc-ai-launcher-logo"
          />

          <span className="kbc-ai-launcher-dot" />
        </button>
      )}

      {/* CHAT WINDOW */}
      {isOpen && (
        <div
          className="kbc-ai-window"
          role="dialog"
          aria-label="KBC Beauty AI Assistant"
        >
          {/* HEADER */}
          <div className="kbc-ai-header">
            <div className="kbc-ai-brand">
              <div className="kbc-ai-avatar">
                <img
                  src="/kavyas-logo.png"
                  alt="KBC Logo"
                  className="kbc-ai-header-logo"
                />
                <span />
              </div>

              <div>
                <h3>KBC Beauty Assistant</h3>
                <p>
                  <span className="kbc-ai-online-dot" />
                  AI Assistant · Online
                </p>
              </div>
            </div>

            <div className="kbc-ai-header-actions">
              <button
                type="button"
                onClick={resetChat}
                aria-label="New conversation"
                title="New conversation"
              >
                <RotateCcw size={17} />
              </button>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Minimize chat"
                title="Minimize"
              >
                <Minimize2 size={18} />
              </button>

              <button
                type="button"
                onClick={closeChat}
                aria-label="Close chat"
                title="Close"
              >
                <X size={20} />
              </button>
            </div>
          </div>

          {/* VOICE STATUS */}
          {(isListening || isSpeaking) && (
            <div className="kbc-ai-voice-status">
              {isListening ? (
                <>
                  <span className="kbc-ai-listening-indicator" />
                  Listening to your voice...
                </>
              ) : (
                <>
                  <Volume2 size={14} />
                  KBC Assistant is speaking...
                </>
              )}
            </div>
          )}

          {/* CHAT MESSAGES */}
          <div className="kbc-ai-messages">
            <div className="kbc-ai-date">
              <span />
              WELCOME TO KBC
              <span />
            </div>

            {messages.map((message, index) => (
              <div
                key={index}
                className={`kbc-ai-message-row ${
                  message.role === "user"
                    ? "kbc-ai-user-row"
                    : "kbc-ai-bot-row"
                }`}
              >
                {message.role === "assistant" && (
                  <div className="kbc-ai-small-avatar">
                    <img
                     src="/api/public/academy-logo"
                      alt=""
                      className="kbc-ai-small-logo"
                    />
                  </div>
                )}

                <div
                  className={`kbc-ai-message ${
                    message.role === "user"
                      ? "kbc-ai-user-message"
                      : "kbc-ai-bot-message"
                  }`}
                >
                  {message.content}

                  {message.role === "assistant" && (
                    <button
                      type="button"
                      className="kbc-ai-message-speak"
                      onClick={() => speakText(message.content)}
                      aria-label="Read this answer aloud"
                      title="Listen to answer"
                    >
                      <Volume2 size={14} />
                    </button>
                  )}
                </div>
              </div>
            ))}

            {isLoading && (
              <div className="kbc-ai-message-row kbc-ai-bot-row">
                <div className="kbc-ai-small-avatar">
                  <img
                   src="/api/public/academy-logo"
                    alt=""
                    className="kbc-ai-small-logo"
                  />
                </div>

                <div className="kbc-ai-typing">
                  <span />
                  <span />
                  <span />
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* QUICK QUESTIONS */}
          {messages.length === 1 && (
            <div className="kbc-ai-quick-area">
              <p>QUICK QUESTIONS</p>

              <div className="kbc-ai-quick-buttons">
                {quickQuestions.map((question) => (
                  <button
                    type="button"
                    key={question}
                    disabled={isLoading}
                    onClick={() => sendMessage(question)}
                  >
                    {question}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* VOICE CONTROLS */}
          <div className="kbc-ai-voice-controls">
            <div className="kbc-ai-language-select">
              <span>VOICE</span>

              <select
                value={voiceLanguage}
                onChange={(event) =>
                  setVoiceLanguage(
                    event.target.value as VoiceLanguage
                  )
                }
                aria-label="Voice recognition language"
              >
                <option value="ta-IN">தமிழ்</option>
                <option value="en-IN">English</option>
              </select>
            </div>

            <button
              type="button"
              className={`kbc-ai-voice-toggle ${
                voiceEnabled ? "voice-enabled" : ""
              }`}
              onClick={() => {
                if (voiceEnabled) stopSpeaking();
                setVoiceEnabled((previous) => !previous);
              }}
              title={
                voiceEnabled
                  ? "Turn off automatic voice replies"
                  : "Turn on automatic voice replies"
              }
            >
              {voiceEnabled ? (
                <Volume2 size={15} />
              ) : (
                <VolumeX size={15} />
              )}

              {voiceEnabled ? "Voice ON" : "Voice OFF"}
            </button>

            {isSpeaking && (
              <button
                type="button"
                className="kbc-ai-stop-voice"
                onClick={stopSpeaking}
              >
                Stop
              </button>
            )}
          </div>

          {/* ERROR MESSAGE */}
          {voiceError && (
            <div className="kbc-ai-error">
              {voiceError}
            </div>
          )}

          {/* MESSAGE INPUT */}
          <form
            className="kbc-ai-input-area"
            onSubmit={handleSubmit}
          >
            <input
              ref={inputRef}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Ask in Tamil or English..."
              aria-label="Type your message"
              maxLength={1500}
              disabled={isLoading}
            />

            <button
              type="button"
              className={`kbc-ai-mic ${
                isListening ? "listening" : ""
              }`}
              onClick={startListening}
              disabled={isLoading}
              aria-label={
                isListening
                  ? "Stop listening"
                  : "Start voice input"
              }
              title={
                isListening
                  ? "Stop listening"
                  : "Speak to KBC assistant"
              }
            >
              <Mic size={19} />
            </button>

            <button
              type="submit"
              disabled={!input.trim() || isLoading}
              aria-label="Send message"
            >
              <Send size={19} />
            </button>
          </form>

          {/* FOOTER */}
          <div className="kbc-ai-footer">
            <Sparkles size={11} />
            Powered by AI · KBC Salon Academy
          </div>
        </div>
      )}

      <style jsx global>{`
        /* FLOATING ASSISTANT BUTTON */

        .kbc-ai-launcher {
          position: fixed;
          z-index: 9998;
          right: 26px;
          bottom: 26px;
          width: 64px;
          height: 64px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 7px;
          color: #17130c;
          background: linear-gradient(
            135deg,
            #fff1c7,
            #d9b56c,
            #a77c36
          );
          border: 2px solid #f6e2ad;
          box-shadow:
            0 0 16px rgba(201, 164, 92, 0.45),
            0 0 38px rgba(201, 164, 92, 0.2);
          cursor: pointer;
          transition:
            transform 0.3s ease,
            box-shadow 0.3s ease;
          animation: kbcAiPulse 3s ease-in-out infinite;
        }

        .kbc-ai-launcher:hover {
          transform: scale(1.09);
          box-shadow:
            0 0 24px rgba(201, 164, 92, 0.7),
            0 0 55px rgba(201, 164, 92, 0.3);
        }

        .kbc-ai-launcher-logo {
          position: relative;
          z-index: 1;
          width: 100%;
          height: 100%;
          border-radius: 50%;
          object-fit: contain;
          background: #fff;
          padding: 3px;
        }

        .kbc-ai-launcher-glow {
          position: absolute;
          inset: -8px;
          border: 1px solid rgba(215, 181, 110, 0.5);
          border-radius: 50%;
          animation: kbcAiRing 2.5s ease-out infinite;
          pointer-events: none;
        }

        .kbc-ai-launcher-dot {
          position: absolute;
          z-index: 2;
          top: 3px;
          right: 3px;
          width: 12px;
          height: 12px;
          border-radius: 50%;
          background: #4ebc77;
          border: 2px solid #17130c;
        }

        @keyframes kbcAiPulse {
          0%, 100% {
            box-shadow: 0 0 16px rgba(201, 164, 92, 0.4);
          }
          50% {
            box-shadow: 0 0 29px rgba(201, 164, 92, 0.7);
          }
        }

        @keyframes kbcAiRing {
          0% {
            transform: scale(0.9);
            opacity: 0.8;
          }
          100% {
            transform: scale(1.45);
            opacity: 0;
          }
        }

        /* CHAT WINDOW */

        .kbc-ai-window {
          position: fixed;
          z-index: 9999;
          right: 25px;
          bottom: 25px;
          width: min(390px, calc(100vw - 30px));
          height: min(650px, calc(100dvh - 45px));
          display: flex;
          flex-direction: column;
          overflow: hidden;
          color: #f5f1e6;
          background: #151512;
          border: 1px solid rgba(215, 181, 110, 0.7);
          border-radius: 19px;
          box-shadow:
            0 20px 70px rgba(0, 0, 0, 0.55),
            0 0 30px rgba(201, 164, 92, 0.12);
          animation: kbcAiWindowEnter 0.3s ease both;
        }

        @keyframes kbcAiWindowEnter {
          from {
            opacity: 0;
            transform: translateY(20px) scale(0.96);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        /* HEADER */

        .kbc-ai-header {
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          padding: 17px 15px;
          background: linear-gradient(
            110deg,
            #292318,
            #18160f,
            #30261a
          );
          border-bottom: 1px solid rgba(201, 164, 92, 0.35);
        }

        .kbc-ai-brand {
          display: flex;
          align-items: center;
          gap: 11px;
          min-width: 0;
        }

        .kbc-ai-avatar {
          position: relative;
          display: flex;
          align-items: center;
          justify-content: center;
          width: 43px;
          height: 43px;
          flex-shrink: 0;
          padding: 3px;
          border-radius: 50%;
          background: linear-gradient(
            135deg,
            #fff0c5,
            #c9a45c
          );
        }

        .kbc-ai-header-logo {
          width: 100%;
          height: 100%;
          border-radius: 50%;
          object-fit: contain;
          background: #fff;
          padding: 2px;
        }

        .kbc-ai-avatar span {
          position: absolute;
          right: 0;
          bottom: 0;
          width: 11px;
          height: 11px;
          border-radius: 50%;
          background: #4ebc77;
          border: 2px solid #211b10;
        }

        .kbc-ai-brand h3 {
          margin: 0;
          color: #f8e8c3;
          font-family: Georgia, serif;
          font-size: 15px;
          font-weight: 600;
        }

        .kbc-ai-brand p {
          display: flex;
          align-items: center;
          gap: 6px;
          margin: 5px 0 0;
          color: #c8b991;
          font-size: 10px;
        }

        .kbc-ai-online-dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: #55c67c;
        }

        .kbc-ai-header-actions {
          display: flex;
          align-items: center;
          gap: 3px;
        }

        .kbc-ai-header-actions button {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 31px;
          height: 31px;
          padding: 0;
          border: 0;
          border-radius: 50%;
          background: transparent;
          color: #d8c59c;
          cursor: pointer;
          transition: background 0.2s ease;
        }

        .kbc-ai-header-actions button:hover {
          background: rgba(201, 164, 92, 0.18);
        }

        /* VOICE STATUS */

        .kbc-ai-voice-status {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          flex-shrink: 0;
          padding: 9px;
          color: #e8c77e;
          background: rgba(201, 164, 92, 0.08);
          border-bottom: 1px solid rgba(201, 164, 92, 0.15);
          font-size: 11px;
        }

        .kbc-ai-listening-indicator {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #e65b4f;
          animation: kbcListeningPulse 0.8s infinite alternate;
        }

        @keyframes kbcListeningPulse {
          from {
            opacity: 0.4;
            transform: scale(0.8);
          }
          to {
            opacity: 1;
            transform: scale(1.4);
          }
        }

        /* MESSAGES */

        .kbc-ai-messages {
          flex: 1;
          min-height: 0;
          overflow-y: auto;
          padding: 17px 13px;
          display: flex;
          flex-direction: column;
          gap: 16px;
          scrollbar-width: thin;
          scrollbar-color: #806538 transparent;
        }

        .kbc-ai-date {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 9px;
          color: #ad9567;
          font-size: 9px;
          letter-spacing: 2px;
          margin: 2px 0 5px;
        }

        .kbc-ai-date span {
          width: 28px;
          height: 1px;
          background: rgba(201, 164, 92, 0.4);
        }

        .kbc-ai-message-row {
          display: flex;
          align-items: flex-end;
          gap: 8px;
          max-width: 95%;
        }

        .kbc-ai-user-row {
          align-self: flex-end;
          justify-content: flex-end;
        }

        .kbc-ai-bot-row {
          align-self: flex-start;
        }

        .kbc-ai-small-avatar {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 27px;
          height: 27px;
          flex-shrink: 0;
          padding: 2px;
          background: linear-gradient(
            135deg,
            #f8e8c3,
            #c9a45c
          );
          border-radius: 50%;
        }

        .kbc-ai-small-logo {
          width: 100%;
          height: 100%;
          border-radius: 50%;
          object-fit: contain;
          background: #fff;
        }

        .kbc-ai-message {
          padding: 11px 13px;
          border-radius: 14px;
          font-size: 13px;
          line-height: 1.65;
          white-space: pre-wrap;
          overflow-wrap: anywhere;
        }

        .kbc-ai-bot-message {
          color: #e9e0ce;
          background: #25231d;
          border: 1px solid rgba(201, 164, 92, 0.2);
          border-bottom-left-radius: 4px;
        }

        .kbc-ai-user-message {
          color: #fff5dd;
          background: linear-gradient(
            135deg,
            #71572e,
            #4b391e
          );
          border: 1px solid rgba(232, 199, 126, 0.3);
          border-bottom-right-radius: 4px;
        }

        .kbc-ai-message-speak {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 25px;
          height: 25px;
          margin-left: 7px;
          vertical-align: middle;
          color: #e8c77e;
          background: rgba(201, 164, 92, 0.12);
          border: 1px solid rgba(201, 164, 92, 0.25);
          border-radius: 50%;
          cursor: pointer;
        }

        .kbc-ai-typing {
          display: flex;
          align-items: center;
          gap: 5px;
          padding: 14px 15px;
          border-radius: 13px;
          background: #25231d;
        }

        .kbc-ai-typing span {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: #d5b16a;
          animation: kbcTyping 1s infinite ease-in-out;
        }

        .kbc-ai-typing span:nth-child(2) {
          animation-delay: 0.15s;
        }

        .kbc-ai-typing span:nth-child(3) {
          animation-delay: 0.3s;
        }

        @keyframes kbcTyping {
          0%, 60%, 100% {
            opacity: 0.35;
            transform: translateY(0);
          }
          30% {
            opacity: 1;
            transform: translateY(-5px);
          }
        }

        /* QUICK QUESTIONS */

        .kbc-ai-quick-area {
          flex-shrink: 0;
          padding: 0 14px 13px;
        }

        .kbc-ai-quick-area > p {
          color: #b79a62;
          font-size: 9px;
          font-weight: 700;
          letter-spacing: 2px;
          margin: 0 0 9px;
        }

        .kbc-ai-quick-buttons {
          display: flex;
          flex-wrap: wrap;
          gap: 7px;
        }

        .kbc-ai-quick-buttons button {
          padding: 8px 10px;
          color: #e6d4ae;
          background: #242117;
          border: 1px solid rgba(201, 164, 92, 0.35);
          border-radius: 20px;
          font-size: 10px;
          cursor: pointer;
          transition: all 0.25s ease;
        }

        .kbc-ai-quick-buttons button:hover:not(:disabled) {
          background: #44351f;
          border-color: #d5b16a;
        }

        .kbc-ai-quick-buttons button:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        /* VOICE CONTROLS */

        .kbc-ai-voice-controls {
          display: flex;
          align-items: center;
          gap: 10px;
          flex-shrink: 0;
          padding: 9px 14px;
        }

        .kbc-ai-language-select {
          display: flex;
          align-items: center;
          gap: 6px;
          color: #ad9567;
          font-size: 9px;
          letter-spacing: 1px;
        }

        .kbc-ai-language-select select {
          padding: 6px 7px;
          color: #e8c77e;
          background: #292318;
          border: 1px solid rgba(201, 164, 92, 0.4);
          border-radius: 18px;
          font-size: 10px;
          outline: none;
        }

        .kbc-ai-language-select option {
          color: #f5f1e6;
          background: #17130c;
        }

        .kbc-ai-voice-toggle {
          display: flex;
          align-items: center;
          gap: 5px;
          padding: 6px 9px;
          color: #b9aa8a;
          background: #25231d;
          border: 1px solid rgba(201, 164, 92, 0.2);
          border-radius: 20px;
          font-size: 10px;
          cursor: pointer;
        }

        .kbc-ai-voice-toggle.voice-enabled {
          color: #e8c77e;
          border-color: rgba(201, 164, 92, 0.5);
        }

        .kbc-ai-stop-voice {
          margin-left: auto;
          padding: 6px 11px;
          color: #ffd6ca;
          background: #542a23;
          border: 1px solid #9e5445;
          border-radius: 20px;
          font-size: 10px;
          cursor: pointer;
        }

        .kbc-ai-error {
          flex-shrink: 0;
          padding: 6px 13px;
          color: #ffc1b6;
          background: rgba(155, 50, 40, 0.15);
          font-size: 10px;
          line-height: 1.5;
        }

        /* INPUT */

        .kbc-ai-input-area {
          flex-shrink: 0;
          display: flex;
          align-items: center;
          gap: 8px;
          margin: 0 12px;
          padding: 7px 8px 7px 14px;
          border: 1px solid rgba(201, 164, 92, 0.4);
          border-radius: 30px;
          background: #201e18;
        }

        .kbc-ai-input-area:focus-within {
          border-color: #d5b16a;
          box-shadow: 0 0 14px rgba(201, 164, 92, 0.1);
        }

        .kbc-ai-input-area input {
          flex: 1;
          min-width: 0;
          height: 36px;
          padding: 0;
          border: 0;
          outline: none;
          color: #f5f1e6;
          background: transparent;
          font-size: 12px;
        }

        .kbc-ai-input-area input::placeholder {
          color: #968c77;
        }

        .kbc-ai-input-area button {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 37px;
          height: 37px;
          flex-shrink: 0;
          border: 0;
          border-radius: 50%;
          cursor: pointer;
          transition: transform 0.2s ease;
        }

        .kbc-ai-mic {
          color: #e8c77e;
          background: #302719;
          border: 1px solid rgba(201, 164, 92, 0.6) !important;
        }

        .kbc-ai-mic.listening {
          color: white;
          background: #a83d32;
          border-color: #ff8678 !important;
          animation: kbcMicPulse 1s infinite;
        }

        @keyframes kbcMicPulse {
          50% {
            box-shadow: 0 0 0 9px rgba(220, 75, 60, 0.15);
          }
        }

        .kbc-ai-input-area button:last-child {
          color: #21180b;
          background: linear-gradient(
            135deg,
            #f7e4b5,
            #c9a45c
          );
        }

        .kbc-ai-input-area button:hover:not(:disabled) {
          transform: scale(1.07);
        }

        .kbc-ai-input-area button:disabled {
          opacity: 0.45;
          cursor: not-allowed;
        }

        /* FOOTER */

        .kbc-ai-footer {
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 5px;
          padding: 11px 5px 12px;
          color: #99865f;
          font-size: 9px;
        }

        /* MOBILE */

        @media (max-width: 480px) {
          .kbc-ai-launcher {
            right: 16px;
            bottom: 17px;
            width: 57px;
            height: 57px;
          }

          .kbc-ai-window {
            right: 8px;
            bottom: 8px;
            width: calc(100vw - 16px);
            height: min(650px, calc(100dvh - 16px));
            border-radius: 16px;
          }

          .kbc-ai-voice-controls {
            gap: 7px;
            padding: 8px 10px;
          }
        }

        /* ACCESSIBILITY */

        @media (prefers-reduced-motion: reduce) {
          .kbc-ai-launcher,
          .kbc-ai-launcher-glow,
          .kbc-ai-window,
          .kbc-ai-typing span,
          .kbc-ai-mic.listening,
          .kbc-ai-listening-indicator {
            animation: none;
          }
        }
      `}</style>
    </>
  );
}
