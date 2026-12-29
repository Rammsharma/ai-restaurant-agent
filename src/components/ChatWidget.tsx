"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { context, gaEvent, track } from "@/lib/client";

interface Reservation {
  code: string;
  name: string;
  dateLabel: string;
  timeLabel: string;
  partySize: number;
  status: string;
}

interface Msg {
  role: "user" | "assistant";
  content: string;
  reservation?: Reservation;
  handoff?: boolean;
}

const STORAGE_KEY = "oe_chat";
const GREETING: Msg = {
  role: "assistant",
  content: "Hi, I'm Olive, the virtual host at Olive & Ember. I can answer questions about the menu, hours and parking, or book you a table. What can I help with?",
};
const SUGGESTIONS = ["Book a table for 2 this Friday", "What vegan dishes do you have?", "Do you have parking?", "Are dogs allowed on the patio?"];

/** Renders "- " bullet lines as a list and **bold** as bold. Everything else is plain text. */
function RichText({ text }: { text: string }) {
  const lines = text.split("\n");
  const blocks: React.ReactNode[] = [];
  let bullets: string[] = [];
  const bold = (s: string, k: string) =>
    s.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
      part.startsWith("**") && part.endsWith("**") ? <strong key={`${k}-${i}`}>{part.slice(2, -2)}</strong> : <span key={`${k}-${i}`}>{part}</span>,
    );
  const flush = (k: number) => {
    if (bullets.length) {
      blocks.push(
        <ul key={`ul-${k}`} className="my-1 list-disc space-y-0.5 pl-5">
          {bullets.map((b, i) => <li key={i}>{bold(b, `b${k}-${i}`)}</li>)}
        </ul>,
      );
      bullets = [];
    }
  };
  lines.forEach((line, i) => {
    const m = line.match(/^\s*[-*•]\s+(.*)/);
    if (m) bullets.push(m[1]);
    else {
      flush(i);
      if (line.trim()) blocks.push(<p key={`p-${i}`} className="my-1">{bold(line, `p${i}`)}</p>);
    }
  });
  flush(lines.length);
  return <>{blocks}</>;
}

function ReservationCard({ r }: { r: Reservation }) {
  const cancelled = r.status === "cancelled";
  return (
    <div className={`mt-2 rounded-xl border p-3 text-sm ${cancelled ? "border-stone-300 bg-stone-50" : "border-olive-100 bg-olive-50"}`}>
      <p className={`text-xs font-semibold uppercase tracking-wide ${cancelled ? "text-stone-500" : "text-olive-700"}`}>
        {cancelled ? "Reservation cancelled" : "Reservation confirmed"}
      </p>
      <p className="mt-1 font-semibold">{r.dateLabel} · {r.timeLabel}</p>
      <p className="text-stone-600">{r.partySize} {r.partySize === 1 ? "guest" : "guests"} · {r.name}</p>
      <p className="mt-1 font-mono text-xs text-stone-500">Code {r.code}</p>
    </div>
  );
}

export default function ChatWidget() {
  const [open, setOpen] = useState(false);
  // Restore this tab's conversation. The panel starts closed, so server and client markup still match.
  const [messages, setMessages] = useState<Msg[]>(() => {
    if (typeof window === "undefined") return [GREETING];
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      return saved ? (JSON.parse(saved) as Msg[]) : [GREETING];
    } catch {
      return [GREETING];
    }
  });
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-40)));
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);

  const send = useCallback(
    async (text: string) => {
      const content = text.trim();
      if (!content || busy) return;
      const next: Msg[] = [...messages, { role: "user", content }];
      setMessages(next);
      setInput("");
      setBusy(true);
      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            // The greeting is UI only; the model starts from the guest's first message.
            messages: next.filter((m) => m !== GREETING && m.content !== GREETING.content).map(({ role, content }) => ({ role, content })),
            ...context(),
          }),
        });
        const data = (await res.json()) as { reply?: string; reservation?: Reservation; handoff?: boolean };
        setMessages((m) => [...m, { role: "assistant", content: data.reply ?? "Sorry, something went wrong.", reservation: data.reservation, handoff: data.handoff }]);
        if (data.reservation && data.reservation.status === "confirmed") {
          gaEvent("reservation_completed", { channel: "chat", party_size: data.reservation.partySize });
        }
      } catch {
        setMessages((m) => [...m, { role: "assistant", content: "I couldn't reach the server. Please check your connection and try again." }]);
      } finally {
        setBusy(false);
        inputRef.current?.focus();
      }
    },
    [busy, messages],
  );

  useEffect(() => {
    const onOpen = (e: Event) => {
      setOpen(true);
      track("chat_opened");
      const prefill = (e as CustomEvent<{ prefill?: string }>).detail?.prefill;
      if (prefill) setInput(prefill);
      setTimeout(() => inputRef.current?.focus(), 50);
    };
    window.addEventListener("open-chat", onOpen);
    return () => window.removeEventListener("open-chat", onOpen);
  }, []);

  const toggle = () => {
    if (!open) track("chat_opened");
    setOpen((o) => !o);
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const reset = () => {
    setMessages([GREETING]);
    sessionStorage.removeItem(STORAGE_KEY);
  };

  return (
    <>
      {open && (
        <section
          aria-label="Chat with Olive, our virtual host"
          className="fixed inset-x-3 bottom-24 z-50 flex max-h-[min(640px,calc(100dvh-8rem))] flex-col overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-2xl sm:inset-x-auto sm:right-6 sm:w-[400px]"
        >
          <header className="flex items-center gap-3 bg-olive-800 px-4 py-3 text-white">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-ember-500 font-display text-lg">O</span>
            <div className="flex-1">
              <p className="font-semibold leading-tight">Olive · Virtual host</p>
              <p className="text-xs text-olive-100">Answers instantly · Books tables 24/7</p>
            </div>
            <button onClick={reset} className="rounded-full px-2 py-1 text-xs text-olive-100 hover:bg-white/10" aria-label="Start a new conversation">New chat</button>
            <button onClick={() => setOpen(false)} className="grid h-8 w-8 place-items-center rounded-full hover:bg-white/10" aria-label="Close chat">✕</button>
          </header>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto bg-cream px-4 py-4 text-[15px] leading-relaxed" aria-live="polite">
            {messages.map((m, i) => (
              <div key={i} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
                <div className={m.role === "user" ? "max-w-[85%] rounded-2xl rounded-br-md bg-olive-700 px-3.5 py-2 text-white" : "max-w-[90%] rounded-2xl rounded-bl-md bg-white px-3.5 py-2 shadow-sm ring-1 ring-stone-200"}>
                  {m.role === "assistant" ? <RichText text={m.content} /> : m.content}
                  {m.reservation && <ReservationCard r={m.reservation} />}
                  {m.handoff && <p className="mt-2 rounded-lg bg-amber-50 px-2 py-1 text-xs text-amber-800">Passed to our team</p>}
                </div>
              </div>
            ))}
            {busy && (
              <div className="flex justify-start">
                <div className="flex gap-1 rounded-2xl bg-white px-4 py-3 shadow-sm ring-1 ring-stone-200" aria-label="Olive is typing">
                  <span className="typing-dot h-2 w-2 rounded-full bg-stone-400" />
                  <span className="typing-dot h-2 w-2 rounded-full bg-stone-400" />
                  <span className="typing-dot h-2 w-2 rounded-full bg-stone-400" />
                </div>
              </div>
            )}
            {messages.length === 1 && !busy && (
              <div className="flex flex-wrap gap-2 pt-1">
                {SUGGESTIONS.map((s) => (
                  <button key={s} onClick={() => send(s)} className="rounded-full border border-olive-100 bg-white px-3 py-1.5 text-sm text-olive-800 hover:bg-olive-50">
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void send(input);
            }}
            className="flex items-end gap-2 border-t border-stone-200 bg-white p-3"
          >
            <label htmlFor="chat-input" className="sr-only">Message</label>
            <textarea
              id="chat-input"
              ref={inputRef}
              rows={1}
              value={input}
              maxLength={1000}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void send(input);
                }
              }}
              placeholder="Ask about the menu or book a table…"
              className="max-h-28 flex-1 resize-none rounded-2xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-[15px] outline-none focus:border-olive-600 focus:bg-white"
            />
            <button type="submit" disabled={busy || !input.trim()} className="h-11 rounded-2xl bg-ember-500 px-4 font-semibold text-white transition hover:bg-ember-600 disabled:opacity-40">
              Send
            </button>
          </form>
          <p className="bg-white px-4 pb-2 text-center text-[11px] text-stone-400">AI assistant. Demo restaurant: bookings aren&apos;t real.</p>
        </section>
      )}

      <button
        onClick={toggle}
        className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full bg-ember-500 py-3 pl-3 pr-5 font-semibold text-white shadow-xl transition hover:bg-ember-600 sm:right-6"
        aria-expanded={open}
        aria-label={open ? "Close chat" : "Chat with Olive"}
      >
        <span className="grid h-8 w-8 place-items-center rounded-full bg-white/20">{open ? "✕" : "💬"}</span>
        {open ? "Close" : "Ask Olive"}
      </button>
    </>
  );
}
