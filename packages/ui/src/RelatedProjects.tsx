import styles from "./RelatedProjects.module.scss";

type Project = { name: string; description: string; href: string };

export function RelatedProjects({ title, openLabel, projects }: {
  title: string;
  openLabel: string;
  projects: readonly Project[];
}) {
  return (
    <section className={styles.section} aria-label={title}>
      <h2 className={styles.heading}>{title}</h2>
      <ul className={styles.list}>
        {projects.map((project) => (
          <li key={project.href}>
            <a className={styles.link} href={project.href} target="_blank" rel="noopener noreferrer">
              <span className={styles.copy}>
                <strong className={styles.name}>{project.name}</strong>
                <span className={styles.description}>{project.description}</span>
                <span className={styles.srOnly}>{openLabel}</span>
              </span>
              <span className={styles.arrow} aria-hidden="true">↗</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
