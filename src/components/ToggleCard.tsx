import styles from "./ToggleCard.module.scss";

interface ToggleCardProps {
  title: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function ToggleCard({ title, description, checked, onChange }: ToggleCardProps) {
  return (
    <div className={styles.card}>
      <div className={styles.content}>
        <div className={styles.text}>
          <h4 className={styles.title}>{title}</h4>
          <p className={styles.description}>{description}</p>
        </div>
        <label className={styles.switch}>
          <input
            type="checkbox"
            aria-label={title}
            className={styles.input}
            checked={checked}
            onChange={(e) => onChange(e.target.checked)}
          />
          <span className={styles.slider} />
        </label>
      </div>
    </div>
  );
}
