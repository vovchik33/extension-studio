import { useEffect, useRef, useState } from "react";
import type { Phase } from "../types";
export function useLearning(
  identity: string,
  enabled: boolean,
  exampleDelay: number,
  recallDelay: number,
  speaking: boolean,
) {
  const [stage, setStage] = useState<{ identity: string; phase: Phase }>({
    identity,
    phase: "word",
  });
  const [visible, setVisible] = useState(!document.hidden);
  const phase = stage.identity === identity ? stage.phase : "word";
  const clock = useRef({ key: "", remaining: 0 });
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    const changed = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", changed);
    return () => document.removeEventListener("visibilitychange", changed);
  }, []);
  useEffect(() => {
    const key = `${identity}:${enabled}:${phase}:${exampleDelay}:${recallDelay}`;
    if (clock.current.key !== key)
      clock.current = {
        key,
        remaining: phase === "word" ? exampleDelay * 1000 : recallDelay,
      };
    if (!enabled || speaking || !visible || phase === "revealed") return;
    const start = performance.now();
    const current = clock.current;
    timer.current = setTimeout(
      () =>
        setStage({
          identity,
          phase: phase === "word" ? "examples" : "revealed",
        }),
      Math.max(0, current.remaining),
    );
    return () => {
      clearTimeout(timer.current);
      current.remaining = Math.max(
        0,
        current.remaining - (performance.now() - start),
      );
    };
  }, [identity, enabled, phase, exampleDelay, recallDelay, speaking, visible]);
  return {
    phase: enabled ? phase : "revealed",
    reveal: () => {
      clearTimeout(timer.current);
      setStage({ identity, phase: "revealed" });
    },
  };
}
