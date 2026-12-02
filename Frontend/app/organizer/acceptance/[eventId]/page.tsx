import AcceptanceScreen from "../_components/AcceptanceScreen";

export default async function Page({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  return <AcceptanceScreen eventId={eventId} />;
}
