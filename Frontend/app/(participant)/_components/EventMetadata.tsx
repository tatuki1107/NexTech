import Image from "next/image";
import styles from "./event-metadata.module.css";

type Props = {
  date: string;
  venue: string;
  organizer: string;
  variant?: "detail" | "confirmation";
};

export function EventMetadata({ date, venue, organizer, variant = "detail" }: Props) {
  const rows = [
    { label: "日時", value: date, icon: "calendar", size: 20 },
    { label: "場所", value: venue, icon: "location", size: 24 },
    { label: "主催", value: organizer, icon: "organizer", size: 20 },
  ];
  return (
    <dl className={`${styles.metadata} ${variant === "confirmation" ? styles.confirmation : ""}`}>
      {rows.map(({ label, value, icon, size }) => (
        <div key={label}>
          <dt><span className={styles.icon}><Image src={`/icons/figma-flow/${icon}.svg`} width={size} height={size} alt="" /></span>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
