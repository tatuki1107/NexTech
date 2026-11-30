import ParticipantStatus from "./ParticipantStatus";

export function ApiState({
  loading,
  error,
  retry,
}: {
  loading: boolean;
  error?: string;
  retry: () => void;
}) {
  if (loading)
    return (
      <p className="empty-state" role="status">
        読み込み中…
      </p>
    );
  if (error)
    return <ParticipantStatus kind="warning" detail={error} action="再読み込み" onAction={retry} />;
  return null;
}
