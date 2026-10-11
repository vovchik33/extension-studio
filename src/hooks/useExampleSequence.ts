import { useEffect, useState } from "react";
export const exampleInterval = 1500;
export function useExampleSequence(
  identity: string,
  enabled: boolean,
  total: number,
) {
  const [visible, setVisible] = useState(!document.hidden);
  useEffect(() => {
    const changed = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", changed);
    return () => document.removeEventListener("visibilitychange", changed);
  }, []);
  const [stage, setStage] = useState({ key: "", count: 1 });
  const key = `${identity}:${enabled}`;
  const count = enabled
    ? Math.min(total, stage.key === key ? stage.count : 1)
    : 0;
  useEffect(() => {
    if (!enabled || count >= total || !visible) return;
    const timer = setTimeout(
      () => setStage({ key, count: count + 1 }),
      exampleInterval,
    );
    return () => clearTimeout(timer);
  }, [key, enabled, count, total, visible]);
  return count;
}
