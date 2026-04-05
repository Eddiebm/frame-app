"use client";

import { motion, AnimatePresence } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";

import type { ChatMessage } from "@/lib/types";

import styles from "./FrameChat.module.css";

const ENTRY_ASSISTANT: ChatMessage = {
  role: "assistant",
  content: "What’s on your mind?",
};

export function FrameChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([ENTRY_ASSISTANT]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  const scrollToEnd = useCallback(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => {
    scrollToEnd();
  }, [messages, loading, scrollToEnd]);

  const send = async () => {
    const text = draft.trim();
    if (!text || loading) return;

    setError("");
    const userMessage: ChatMessage = { role: "user", content: text };
    const prior = messages;
    const next = [...prior, userMessage];
    setMessages(next);
    setDraft("");
    setLoading(true);

    try {
      const res = await fetch("/api/think", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(typeof data.error === "string" ? data.error : "Something went wrong.");
        setMessages(prior);
        setDraft(text);
        return;
      }

      const reply =
        typeof data.output === "string" && data.output.trim()
          ? data.output.trim()
          : "I didn’t get a clear reply. Try sending that again in a sentence or two.";

      setMessages([...next, { role: "assistant", content: reply }]);
    } catch {
      setError("Could not reach the server. Try again.");
      setMessages(prior);
      setDraft(text);
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setMessages([ENTRY_ASSISTANT]);
    setDraft("");
    setError("");
  };

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <div className={styles.brand}>FRAME</div>
        <p className={styles.headline}>ChatGPT answers your question. FRAME makes sure you&apos;re asking the right one.</p>
        <p className={styles.tagline}>Structured thinking for hard decisions. Break down the problem before you jump to the solution.</p>
        <p className={styles.loop}>Input → Structure → Clarity → Action</p>
      </header>

      <div className={styles.thread} role="log" aria-live="polite" aria-relevant="additions">
        <AnimatePresence initial={false}>
          {messages.map((m, i) => (
            <motion.div
              key={i}
              layout
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className={`${styles.row} ${m.role === "user" ? styles.rowUser : styles.rowAssistant}`}
            >
              <div
                className={`${styles.bubble} ${
                  m.role === "user" ? styles.bubbleUser : styles.bubbleAssistant
                }`}
              >
                {m.content}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        {loading ? (
          <div className={`${styles.row} ${styles.rowAssistant}`}>
            <div className={`${styles.bubble} ${styles.bubbleAssistant}`}>
              <span className={styles.typing} aria-hidden>
                <span className={styles.dot} />
                <span className={styles.dot} />
                <span className={styles.dot} />
              </span>
              <span className="sr-only">FRAME is thinking</span>
            </div>
          </div>
        ) : null}

        <div ref={endRef} />
      </div>

      <div className={styles.composer}>
        <div className={styles.composerInner}>
          <label className="sr-only" htmlFor="frame-input">
            Your message
          </label>
          <textarea
            id="frame-input"
            className={styles.textarea}
            rows={2}
            placeholder="What decision are you wrestling with?"
            value={draft}
            disabled={loading}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
          />
          <div className={styles.toolbar}>
            <p className={styles.disclaimer} style={{ margin: 0, flex: "1 1 auto" }}>
              Not therapy or medical advice — a structured thinking tool only.
            </p>
            <div className={styles.actions}>
              <button type="button" className={`${styles.btn} ${styles.btnGhost}`} onClick={reset}>
                New session
              </button>
              <button
                type="button"
                className={`${styles.btn} ${styles.btnPrimary}`}
                disabled={loading || !draft.trim()}
                onClick={() => void send()}
              >
                {loading ? "Structuring…" : "Send"}
              </button>
            </div>
          </div>
          {error ? (
            <p className={styles.error} role="alert">
              {error}
            </p>
          ) : null}
        </div>
      </div>

      <footer className={styles.footer}>
        <p className={styles.disclaimer}>
          Privacy: this MVP runs through your server and OpenAI — don’t paste secrets you
          wouldn’t send to a third party. A future version can add Supabase and stronger
          retention controls.
        </p>
      </footer>
    </div>
  );
}
