import styles from "../admin.module.css";

export default function AdminPageHeader({
  title,
  description,
  className,
}: {
  title: string;
  description: string;
  className?: string;
}) {
  return (
    <header className={className ? styles.header + " " + className : styles.header}>
      <h1>{title}</h1>
      <p>{description}</p>
    </header>
  );
}
