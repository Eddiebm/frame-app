"use client";

import { motion, AnimatePresence } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";

import type { ChatMessage } from "@/lib/types";

import styles from "./FrameChat.module.css";

const ENTRY_ASSISTANT: ChatMessage = {
  role: "assistant",
  content: "What's on your mind?",
};

const FREE_SESSION_LIMIT = 3;
const STORAGE_SESSION_KEY = "frame_session_count";
const STORAGE_PRO_KEY = "frame_pro_unlocked";

export function FrameChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([ENTRY_ASSISTANT]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showPaywall, setShowPaywall] = useState(false);
  const [sessionCount, setSessionCount] = useState(0);
  const [isPro, setIsPro] = useState(false);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  // On mount: check pro status, handle ?upgraded=true, load session count
  useEffect(() => {
    const pro = localStorage.getItem(STORAGE_PRO_KEY) === "true";
    setIsPro(pro);

    // Handle Stripe success redirect
    const params = new URLSearchParams(window.location.search);
    if (params.get("upgraded") === "true") {
      localStorage.setItem(STORAGE_PRO_KEY, "true");
      setIsPro(true);
      // Clean up URL
      window.history.replaceState({}, "", "/");
    }

    const count = parseInt(localStorage.getItem(STORAGE_SESSION_KEY) || "0", 10);
    setSessionCount(count);
  }, []);

  const scrollToEnd = useCallback(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => {
    scrollToEnd();
  }, [messages, loading, scrollToEnd]);

  const send = async () => {
    const text = draft.trim();
    if (!text || loading) return;

    // Check session limit for free users
    if (!isPro && sessionCount >= FREE_SESSION_LIMIT) {
      setShowPaywall(true);
      return;
    }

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
          : "I didn't get a clear reply. Try sending that again in a sentence or two.";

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
    if (!isPro && sessionCount >= FREE_SESSION_LIMIT) {
      setShowPaywall(true);
      return;
    }

    // Increment session count on new session
    if (!isPro) {
      const newCount = sessionCount + 1;
      localStorage.setItem(STORAGE_SESSION_KEY, String(newCount));
      setSessionCount(newCount);
    }

    setMessages([ENTRY_ASSISTANT]);
    setDraft("");
    setError("");
  };

  const handleUpgrade = async () => {
    setCheckoutLoading(true);
    try {
      const res = await fetch("/api/checkout", { method: "POST" });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        setError("Could not start checkout. Please try again.");
      }
    } catch {
      setError("Could not reach checkout. Please try again.");
    } finally {
      setCheckoutLoading(false);
    }
  };

  const sessionsLeft = Math.max(0, FREE_SESSION_LIMIT - sessionCount);

  return (
    <div className={styles.shell}>
      {/* Paywall Modal */}
      <AnimatePresence>
        {showPaywall && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(0,0,0,0.7)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 1000,
              padding: "1rem",
            }}
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              transition={{ duration: 0.2 }}
              style={{
                background: "#0a0a0a",
                border: "1px solid #222",
                borderRadius: "16px",
                padding: "2.5rem",
                maxWidth: "420px",
                width: "100%",
                textAlign: "center",
              }}
            >
              <div style={{ fontSize: "2rem", marginBottom: "0.5rem" }}>🔒</div>
              <h2 style={{ color: "#fff", fontSize: "1.4rem", fontWeight: 700, marginBottom: "0.75rem" }}>
                You&apos;ve used your 3 free sessions
              </h2>
              <p style={{ color: "#999", fontSize: "0.95rem", marginBottom: "1.75rem", lineHeight: 1.6 }}>
                Upgrade to <strong style={{ color: "#fff" }}>FRAME Pro</strong> for unlimited structured thinking sessions — $12/month.
              </p>
              <button
                onClick={handleUpgrade}
                disabled={checkoutLoading}
                style={{
                  background: "#fff",
                  color: "#000",
                  border: "none",
                  borderRadius: "8px",
                  padding: "0.85rem 2rem",
                  fontSize: "1rem",
                  fontWeight: 700,
                  cursor: checkoutLoading ? "wait" : "pointer",
                  width: "100%",
                  marginBottom: "0.75rem",
                }}
              >
                {checkoutLoading ? "Redirecting…" : "Upgrade to Pro — $12/mo"}
              </button>
              <button
                onClick={() => setShowPaywall(false)}
                style={{
                  background: "transparent",
                  color: "#666",
                  border: "none",
                  fontSize: "0.875rem",
                  cursor: "pointer",
                  padding: "0.5rem",
                }}
              >
                Maybe later
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <header className={styles.header}>
        <div className={styles.brand}>
          FRAME
          {isPro && (
            <span style={{ fontSize: "0.6rem", background: "#fff", color: "#000", borderRadius: "4px", padding: "2px 6px", marginLeft: "8px", fontWeight: 700, verticalAlign: "middle" }}>
              PRO
            </span>
          )}
        </div>
        <p className={styles.headline}>ChatGPT answers your question. FRAME makes sure you&apos;re asking the right one.</p>
        <p className={styles.tagline}>Structured thinking for hard decisions. Break down the problem before you jump to the solution.</p>
        <p className={styles.loop}>Input → Structure → Clarity → Action</p>
        {!isPro && (
          <p style={{ fontSize: "0.78rem", color: "#666", marginTop: "0.5rem" }}>
            {sessionsLeft > 0 ? `${sessionsLeft} free session${sessionsLeft !== 1 ? "s" : ""} remaining` : "Free sessions used — upgrade to continue"}
          </p>
        )}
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
          Privacy: this MVP runs through your server and OpenAI — don&apos;t paste secrets you
          wouldn&apos;t send to a third party. A future version can add Supabase and stronger
          retention controls.
        </p>
      </footer>
    </div>
  );
}
