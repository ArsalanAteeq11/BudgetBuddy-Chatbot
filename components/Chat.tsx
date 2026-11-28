"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Eraser, History, MessageSquarePlus, SendHorizontal, Sparkles, Trash2, X, Wallet } from "lucide-react";
import { useLocalStorage } from "@/lib/useLocalStorage";
import { MessageBubble, TypingIndicator, type ChatMessage } from "./MessageBubble";

interface Conversation {
  id: string;
  title: string;
  updatedAt: number;
  messages: ChatMessage[];
}

const SUGGESTIONS = [
  "How can I save money from my monthly salary?",
  "Explain the 50/30/20 budgeting rule.",
  "How can I reduce my monthly expenses?",
  "How much should I save every month?",
  "Help me create a monthly budget.",
  "How can I manage my money as a university student?",
];

const MAX_LEN = 2000;
const uid = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now() + Math.random()));
const newConversation = (): Conversation => ({ id: uid(), title: "New chat", updatedAt: Date.now(), messages: [] });

function sanitizeConversations(raw: unknown): Conversation[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((c) => c && typeof c.id === "string" && Array.isArray(c.messages))
    .slice(0, 30)
    .map((c) => ({
      id: String(c.id),
      title: String(c.title ?? "New chat").slice(0, 60),
      updatedAt: Number(c.updatedAt) || Date.now(),
      messages: c.messages
        .filter((m: ChatMessage) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
        .map((m: ChatMessage) => ({ id: String(m.id ?? uid()), role: m.role, content: m.content, error: !!m.error })),
    }));
}

export function Chat() {
  const [chats, setChats, { ready }] = useLocalStorage<Conversation[]>("budgetbuddy:chats:v1", [], sanitizeConversations);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const active = chats.find((c) => c.id === activeId) ?? null;
  const messages = active?.messages ?? [];
  const loading = loadingId !== null && loadingId === activeId;

  // Pick the most recent chat once storage has loaded.
  useEffect(() => {
    if (ready && activeId === null) setActiveId(chats[0]?.id ?? null);
  }, [ready, activeId, chats]);

  // Auto-scroll on new messages / typing indicator.
  useEffect(() => {
    if (messages.length > 0 || loading) bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, loading, activeId]);

  const updateChat = useCallback(
    (id: string, fn: (c: Conversation) => Conversation) => setChats((prev) => prev.map((c) => (c.id === id ? fn(c) : c))),
    [setChats],
  );

  const request = useCallback(
    async (convId: string, history: ChatMessage[]) => {
      setLoadingId(convId);
      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: history.filter((m) => !m.error).map((m) => ({ role: m.role, content: m.content })),
          }),
        });
        const data = await res.json().catch(() => ({}));
        const reply: ChatMessage = res.ok && data.reply
          ? { id: uid(), role: "assistant", content: data.reply }
          : { id: uid(), role: "assistant", content: data.error || "Something went wrong. Please try again.", error: true };
        updateChat(convId, (c) => ({ ...c, updatedAt: Date.now(), messages: [...c.messages, reply] }));
      } catch {
        updateChat(convId, (c) => ({
          ...c,
          messages: [...c.messages, { id: uid(), role: "assistant", content: "I couldn't reach the server. Please check your internet connection and try again.", error: true }],
        }));
      } finally {
        setLoadingId((cur) => (cur === convId ? null : cur));
      }
    },
    [updateChat],
  );

  const send = useCallback(
    (raw: string) => {
      const text = raw.trim();
      if (!text || loading) return;
      let convId = active?.id;
      const userMsg: ChatMessage = { id: uid(), role: "user", content: text.slice(0, MAX_LEN) };
      const history = [...messages, userMsg];

      if (!convId) {
        const c = { ...newConversation(), title: text.slice(0, 40), messages: [userMsg] };
        convId = c.id;
        setChats((prev) => [c, ...prev]);
        setActiveId(c.id);
      } else {
        updateChat(convId, (c) => ({
          ...c,
          title: c.messages.length === 0 ? text.slice(0, 40) : c.title,
          updatedAt: Date.now(),
          messages: [...c.messages, userMsg],
        }));
      }
      setInput("");
      void request(convId, history);
    },
    [active, loading, messages, request, setChats, updateChat],
  );

  const retry = () => {
    if (!active || loading) return;
    const cleaned = active.messages.filter((m, i, arr) => !(m.error && i === arr.length - 1));
    updateChat(active.id, (c) => ({ ...c, messages: cleaned }));
    void request(active.id, cleaned);
  };

  const startNew = () => {
    const c = newConversation();
    // Reuse an existing empty chat instead of piling up blank ones.
    const empty = chats.find((x) => x.messages.length === 0);
    if (empty) setActiveId(empty.id);
    else {
      setChats((prev) => [c, ...prev]);
      setActiveId(c.id);
    }
    setHistoryOpen(false);
    setInput("");
    inputRef.current?.focus();
  };

  const clearConversation = () => {
    if (!active || messages.length === 0) return;
    if (window.confirm("Clear all messages in this conversation?")) {
      updateChat(active.id, (c) => ({ ...c, title: "New chat", messages: [] }));
    }
  };

  const deleteChat = (id: string) => {
    setChats((prev) => prev.filter((c) => c.id !== id));
    if (id === activeId) setActiveId(null);
  };

  const deleteAll = () => {
    if (window.confirm("Delete all saved chats from this browser?")) {
      setChats([]);
      setActiveId(null);
    }
  };

  const visibleChats = chats.filter((c) => c.messages.length > 0);

  return (
    <div className="chat-layout">
      <aside className={`history ${historyOpen ? "open" : ""}`} aria-label="Chat history">
        <div className="history-head">
          <strong>Chat history</strong>
          <button className="icon-btn mobile-only" onClick={() => setHistoryOpen(false)} aria-label="Close history">
            <X size={18} />
          </button>
        </div>
        <button className="btn primary block" onClick={startNew}>
          <MessageSquarePlus size={16} aria-hidden /> New chat
        </button>
        <ul>
          {visibleChats.length === 0 && <li className="empty-note">No saved chats yet.</li>}
          {visibleChats.map((c) => (
            <li key={c.id} className={c.id === activeId ? "active" : ""}>
              <button
                className="history-item"
                onClick={() => {
                  setActiveId(c.id);
                  setHistoryOpen(false);
                }}
              >
                {c.title}
              </button>
              <button className="icon-btn" onClick={() => deleteChat(c.id)} aria-label={`Delete chat: ${c.title}`}>
                <Trash2 size={15} />
              </button>
            </li>
          ))}
        </ul>
        {visibleChats.length > 0 && (
          <button className="link-btn danger" onClick={deleteAll}>
            Delete all chats
          </button>
        )}
      </aside>
      {historyOpen && <div className="scrim" onClick={() => setHistoryOpen(false)} />}

      <section className="chat" aria-label="Chat with BudgetBuddy">
        <div className="chat-bar">
          <button className="icon-btn mobile-only" onClick={() => setHistoryOpen(true)} aria-label="Open chat history">
            <History size={20} />
          </button>
          <div className="chat-title">
            <strong>{active && messages.length ? active.title : "BudgetBuddy"}</strong>
            <small>
              <i className="dot" aria-hidden /> Ready to help
            </small>
          </div>
          <div className="actions">
            <button className="btn ghost sm" onClick={clearConversation} disabled={messages.length === 0}>
              <Eraser size={15} aria-hidden /> <span>Clear</span>
            </button>
            <button className="btn ghost sm" onClick={startNew}>
              <MessageSquarePlus size={15} aria-hidden /> <span>New chat</span>
            </button>
          </div>
        </div>

        <div className="chat-scroll" aria-live="polite">
          {messages.length === 0 ? (
            <div className="welcome">
              <span className="orb" aria-hidden>
                <Wallet size={34} />
                <Sparkles size={16} className="spark" />
              </span>
              <span className="eyebrow">AI Budgeting Assistant</span>
              <h2>Welcome to BudgetBuddy!</h2>
              <p>Let&apos;s make managing your money easier. Ask me anything about budgeting, saving money, managing expenses, or reaching your financial goals.</p>
              <div className="suggest">
                {SUGGESTIONS.map((q) => (
                  <button key={q} className="chip" onClick={() => send(q)} disabled={loading}>
                    <span>{q}</span>
                    <SendHorizontal size={15} aria-hidden />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="messages">
              {messages.map((m, i) => (
                <MessageBubble key={m.id} message={m} onRetry={m.error && i === messages.length - 1 ? retry : undefined} />
              ))}
              {loading && <TypingIndicator />}
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        <div className="composer">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
          >
            <textarea
              ref={inputRef}
              rows={1}
              value={input}
              maxLength={MAX_LEN}
              placeholder="Ask BudgetBuddy anything about money..."
              aria-label="Your message"
              disabled={loading}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  send(input);
                }
              }}
            />
            <button className="send" type="submit" disabled={loading || !input.trim()} aria-label="Send message">
              <SendHorizontal size={20} aria-hidden />
            </button>
          </form>
          <small className="disclaimer">BudgetBuddy gives educational budgeting tips, not professional financial advice. Don&apos;t share bank, card or password details.</small>
        </div>
      </section>
    </div>
  );
}
