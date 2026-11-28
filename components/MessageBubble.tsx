"use client";
import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { AlertCircle, Check, Copy, RefreshCw, Wallet } from "lucide-react";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  error?: boolean;
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

export function Avatar() {
  return (
    <span className="avatar" aria-hidden>
      <Wallet size={18} />
    </span>
  );
}

export function TypingIndicator() {
  return (
    <div className="msg ai" role="status" aria-label="BudgetBuddy is typing">
      <Avatar />
      <div className="bubble typing">
        <i />
        <i />
        <i />
      </div>
    </div>
  );
}

export function MessageBubble({ message, onRetry }: { message: ChatMessage; onRetry?: () => void }) {
  const [copied, setCopied] = useState(false);

  if (message.role === "user") {
    return (
      <div className="msg user">
        <div className="bubble">{message.content}</div>
      </div>
    );
  }

  if (message.error) {
    return (
      <div className="msg ai">
        <Avatar />
        <div className="bubble error" role="alert">
          <AlertCircle size={18} aria-hidden />
          <div>
            <p>{message.content}</p>
            {onRetry && (
              <button className="link-btn" onClick={onRetry}>
                <RefreshCw size={14} aria-hidden /> Try again
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="msg ai">
      <Avatar />
      <div className="bubble">
        <div className="md">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content}</ReactMarkdown>
        </div>
        <button
          className="copy-btn"
          onClick={async () => {
            if (await copyText(message.content)) {
              setCopied(true);
              setTimeout(() => setCopied(false), 1800);
            }
          }}
          aria-label="Copy response"
        >
          {copied ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />} {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </div>
  );
}
