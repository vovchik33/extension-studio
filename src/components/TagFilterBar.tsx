import styles from "./TagFilterBar.module.scss";
import { cn } from "../utils/cn";

interface TagFilterBarProps {
  tags: string[];
  selectedTags: string[];
  onToggle: (tag: string) => void;
  variant?: "popup" | "options";
}

export function TagFilterBar({
  tags,
  selectedTags,
  onToggle,
  variant = "popup",
}: TagFilterBarProps) {
  const tagBtnClass = variant === "popup" ? styles.popupTagBtn : styles.optionsTagBtn;

  return (
    <div className={cn(styles.bar, variant === "popup" ? styles.popup : styles.options)}>
      {tags.map((tag) => {
        const isSelected = selectedTags.includes(tag);
        return (
          <button
            key={tag}
            type="button"
            className={cn(tagBtnClass, isSelected && styles.active)}
            onClick={() => onToggle(tag)}
          >
            {tag === "All" ? "#All" : `#${tag}`}
          </button>
        );
      })}
    </div>
  );
}

export function toggleSelectedTag(selectedTags: string[], tag: string): string[] {
  if (tag === "All") return ["All"];

  if (selectedTags.includes("All")) {
    return [tag];
  }

  if (selectedTags.includes(tag)) {
    const next = selectedTags.filter((t) => t !== tag);
    return next.length === 0 ? ["All"] : next;
  }

  return [...selectedTags, tag];
}
