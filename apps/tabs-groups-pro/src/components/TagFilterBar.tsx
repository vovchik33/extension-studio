import { useUi } from "../hooks/useUi";
import styles from "./TagFilterBar.module.scss";
import { cn } from "../utils/cn";
import { isAllTagsSelected, normalizeTag, tagInList } from "../utils/tags";

interface TagFilterBarProps {
  tags: string[];
  selectedTags: string[];
  onToggle: (tag: string) => void;
  variant?: "popup" | "options" | "form";
}

export function TagFilterBar({
  tags,
  selectedTags,
  onToggle,
  variant = "popup",
}: TagFilterBarProps) {
  const { t } = useUi(variant === "popup" ? "popup" : "options");
  const tagBtnClass =
    variant === "popup"
      ? styles.popupTagBtn
      : variant === "form"
        ? styles.formTagBtn
        : styles.optionsTagBtn;

  return (
    <div
      className={cn(
        styles.wrapper,
        variant === "popup" ? styles.popup : variant === "form" ? styles.form : styles.options
      )}
    >
      <div className={cn(styles.bar, variant === "popup" && styles.barPopup)}>
        {tags.map((tag) => {
          const isSelected =
            tag === "all" ? isAllTagsSelected(selectedTags) : tagInList(tag, selectedTags);
          return (
            <button
              key={tag}
              type="button"
              className={cn(tagBtnClass, isSelected && styles.active)}
              aria-pressed={isSelected}
              onClick={() => onToggle(tag)}
            >
              #{tag === "all" ? t("All") : tag}
            </button>
          );
        })}
      </div>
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
