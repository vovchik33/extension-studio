import { useCallback, useEffect, useRef } from "react";
export interface AutoplayText {
  id: string;
  text: string;
  language: string;
  role: "native" | "target";
}
interface Session {
  queue: (AutoplayText & { readyAt: number })[];
  seen: Set<string>;
  timer?: ReturnType<typeof setTimeout>;
  active?: AutoplayText;
  disposed: boolean;
  suspended: boolean;
}
export function useAutoplay(
  identity: string,
  enabled: boolean,
  items: AutoplayText[],
  speak: (
    text: string,
    language: string,
    role: "native" | "target",
  ) => Promise<boolean>,
  stop: () => void,
  setBusy: (busy: boolean) => void,
) {
  const current = useRef<Session | undefined>(undefined);
  const callbacks = useRef({ speak, stop, setBusy });
  callbacks.current = { speak, stop, setBusy };
  const pump = useCallback(function pump() {
    const session = current.current;
    if (!session || session.disposed || session.suspended || document.hidden)
      return;
    callbacks.current.setBusy(Boolean(session.active || session.queue.length));
    if (session.active || session.timer || !session.queue.length) return;
    const item = session.queue[0];
    session.timer = setTimeout(
      async () => {
        session.timer = undefined;
        if (session.disposed || session.suspended || document.hidden) return;
        session.queue.shift();
        session.active = item;
        const success = await callbacks.current.speak(
          item.text,
          item.language,
          item.role,
        );
        if (session.disposed || current.current !== session) return;
        session.active = undefined;
        // A missing voice should show one error, not repeatedly try every sentence.
        if (!success) session.queue = [];
        pump();
      },
      Math.max(0, item.readyAt - Date.now()),
    );
  }, []);
  useEffect(() => {
    if (!enabled) {
      callbacks.current.setBusy(false);
      return;
    }
    const session: Session = {
      queue: [],
      seen: new Set(),
      disposed: false,
      suspended: false,
    };
    current.current = session;
    const visibility = () => {
      if (document.hidden) {
        clearTimeout(session.timer);
        session.timer = undefined;
        if (session.active) {
          session.suspended = true;
          callbacks.current.stop();
        }
        callbacks.current.setBusy(false);
      } else pump();
    };
    document.addEventListener("visibilitychange", visibility);
    return () => {
      session.disposed = true;
      clearTimeout(session.timer);
      if (session.active) callbacks.current.stop();
      if (current.current === session) current.current = undefined;
      callbacks.current.setBusy(false);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [identity, enabled, pump]);
  useEffect(() => {
    const session = current.current;
    if (!enabled || !session || session.suspended) return;
    const visible = new Set(items.map((item) => item.id));
    session.queue = session.queue.filter((item) => visible.has(item.id));
    for (const item of items) {
      if (!session.seen.has(item.id)) {
        session.seen.add(item.id);
        session.queue.push({ ...item, readyAt: Date.now() + 1000 });
      }
    }
    // Recompute a pending timer if a display toggle removes its queued item.
    clearTimeout(session.timer);
    session.timer = undefined;
    if (session.active && !visible.has(session.active.id)) {
      session.suspended = true;
      callbacks.current.stop();
      callbacks.current.setBusy(false);
      return;
    }
    pump();
  }, [identity, enabled, items, pump]);
  // Manual playback takes priority until the user moves to another card.
  return useCallback(() => {
    const session = current.current;
    if (!session) return;
    session.suspended = true;
    session.queue = [];
    clearTimeout(session.timer);
    session.timer = undefined;
    if (session.active) callbacks.current.stop();
    callbacks.current.setBusy(false);
  }, []);
}
