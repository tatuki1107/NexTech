export type RegistrationResult = {
  status: "confirmed" | "waitlisted" | "cancelled";
  waitlistPosition: number | null;
  eventTitle: string;
};
