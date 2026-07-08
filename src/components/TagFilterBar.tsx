import { useCallback, useEffect, useRef, useState } from "react";
import styles from "./TagFilterBar.module.scss";
import { cn } from "../utils/cn";
import { isAllTagsSelected, normalizeTag, tagInList } from "../utils/tags";

interface TagFilterBarProps {
  tags: string[];
  selectedTags: string[];
  onToggle: (tag: string) => void;
  variant?: "popup" | "options";
}

interface EdgeFadeState {
  left: boolean;
  right: boolean;
}

function getNeighborPeekPx(container: HTMLElement): number {
  return parseFloat(getComputedStyle(container).fontSize) * 5;
}

function getScrollPadding(container: HTMLElement): { left: number; right: number } {
  const style = getComputedStyle(container);
  return {
    left: parseFloat(style.paddingLeft) || 0,
    right: parseFloat(style.paddingRight) || 0,
  };
}

function scrollClickedTagIntoView(container: HTMLElement, button: HTMLElement): void {
  if (container.scrollWidth <= container.clientWidth) return;

  const peekPx = getNeighborPeekPx(container);
  const { left: padLeft, right: padRight } = getScrollPadding(container);
  const { scrollLeft, clientWidth, scrollWidth } = container;
  const maxScroll = Math.max(0, scrollWidth - clientWidth);

  const btnLeft = button.offsetLeft;
  const btnRight = btnLeft + button.offsetWidth;
  const contentLeft = scrollLeft + padLeft;
  const contentRight = scrollLeft + clientWidth - padRight;

  const clippedLeft = btnLeft < contentLeft;
  const clippedRight = btnRight > contentRight;

  const prev = button.previousElementSibling as HTMLElement | null;
  const next = button.nextElementSibling as HTMLElement | null;

  // Scroll range that keeps the clicked tag inside the padded viewport.
  const minScrollForBtn = Math.max(0, btnRight - clientWidth + padRight);
  const maxScrollForBtn = Math.min(maxScroll, btnLeft - padLeft);

  let target = scrollLeft;

  if (clippedRight) {
    target = btnRight - clientWidth + padRight;
    if (next) {
      const nextPeek = Math.min(peekPx, next.offsetWidth);
      target = Math.max(target, next.offsetLeft + nextPeek - clientWidth + padRight);
    }
  } else if (clippedLeft) {
    target = btnLeft - padLeft;
    if (prev) {
      const prevPeek = Math.min(peekPx, prev.offsetWidth);
      const prevRight = prev.offsetLeft + prev.offsetWidth;
      target = Math.min(target, prevRight - prevPeek - padLeft);
    }
  } else {
    if (prev) {
      const prevPeek = Math.min(peekPx, prev.offsetWidth);
      const prevRight = prev.offsetLeft + prev.offsetWidth;
      const prevVisible = prevRight - contentLeft;
      if (prevVisible < prevPeek) {
        target = prevRight - prevPeek - padLeft;
      }
    }
    if (next) {
      const nextPeek = Math.min(peekPx, next.offsetWidth);
      const nextVisible = contentRight - next.offsetLeft;
      if (nextVisible < nextPeek) {
        target = Math.max(target, next.offsetLeft + nextPeek - clientWidth + padRight);
      }
    }
  }

  if (minScrollForBtn > maxScrollForBtn) {
    target = clippedRight ? minScrollForBtn : maxScrollForBtn;
  } else {
    target = Math.max(minScrollForBtn, Math.min(maxScrollForBtn, target));
  }

  target = Math.max(0, Math.min(target, maxScroll));

  container.scrollTo({ left: target, behavior: "smooth" });
}

export function TagFilterBar({
  tags,
  selectedTags,
  onToggle,
  variant = "popup",
}: TagFilterBarProps) {
  const barRef = useRef<HTMLDivElement>(null);
  const lastClickedButtonRef = useRef<HTMLButtonElement | null>(null);
  const [edgeFades, setEdgeFades] = useState<EdgeFadeState>({ left: false, right: false });
  const tagBtnClass = variant === "popup" ? styles.popupTagBtn : styles.optionsTagBtn;

  const updateEdgeFades = useCallback(() => {
    const bar = barRef.current;
    if (!bar) return;

    const canScroll = bar.scrollWidth > bar.clientWidth + 1;
    const maxScroll = bar.scrollWidth - bar.clientWidth;

    setEdgeFades({
      left: canScroll && bar.scrollLeft > 1,
      right: canScroll && bar.scrollLeft < maxScroll - 1,
    });
  }, []);

  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;

    updateEdgeFades();
    bar.addEventListener("scroll", updateEdgeFades, { passive: true });

    const resizeObserver = new ResizeObserver(updateEdgeFades);
    resizeObserver.observe(bar);

    return () => {
      bar.removeEventListener("scroll", updateEdgeFades);
      resizeObserver.disconnect();
    };
  }, [tags, updateEdgeFades]);

  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;

    const onWheel = (event: WheelEvent) => {
      if (bar.scrollWidth <= bar.clientWidth) return;

      const dominantHorizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY);
      const delta = dominantHorizontal ? event.deltaX : event.deltaY;
      if (delta === 0) return;

      event.preventDefault();
      bar.scrollLeft += delta;
    };

    bar.addEventListener("wheel", onWheel, { passive: false });
    return () => bar.removeEventListener("wheel", onWheel);
  }, []);

  useEffect(() => {
    const button = lastClickedButtonRef.current;
    const container = barRef.current;
    if (!button || !container) return;

    const frame = requestAnimationFrame(() => {
      scrollClickedTagIntoView(container, button);
    });
    return () => cancelAnimationFrame(frame);
  }, [selectedTags]);

  const handleTagClick = useCallback(
    (tag: string, button: HTMLButtonElement) => {
      lastClickedButtonRef.current = button;
      onToggle(tag);
    },
    [onToggle]
  );

  return (
    <div className={cn(styles.wrapper, variant === "popup" ? styles.popup : styles.options)}>
      <div
        ref={barRef}
        className={cn(styles.bar, variant === "popup" && styles.barPopup)}
      >
        {tags.map((tag) => {
          const isSelected =
            tag === "all" ? isAllTagsSelected(selectedTags) : tagInList(tag, selectedTags);
          return (
            <button
              key={tag}
              type="button"
              className={cn(tagBtnClass, isSelected && styles.active)}
              onClick={(event) => handleTagClick(tag, event.currentTarget)}
            >
              #{tag}
            </button>
          );
        })}
      </div>
      <div
        className={cn(styles.edgeFade, styles.edgeFadeLeft, edgeFades.left && styles.edgeFadeVisible)}
        aria-hidden
      />
      <div
        className={cn(styles.edgeFade, styles.edgeFadeRight, edgeFades.right && styles.edgeFadeVisible)}
        aria-hidden
      />
    </div>
  );
}

export function toggleSelectedTag(selectedTags: string[], tag: string): string[] {
  if (normalizeTag(tag) === "all") return ["all"];

  const normalizedTag = normalizeTag(tag);
  const filterTags = selectedTags.filter((t) => normalizeTag(t) !== "all");

  if (filterTags.some((t) => normalizeTag(t) === normalizedTag)) {
    const next = filterTags.filter((t) => normalizeTag(t) !== normalizedTag);
    return next.length === 0 ? ["all"] : next;
  }

  return [...filterTags, normalizedTag];
}
