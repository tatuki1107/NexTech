
"use client";

import { useRef, useState } from "react";
import { apiRequest, errorMessage } from "@/app/_lib/api";

export function useFeedbackSubmission<T>(path: string) {
  const attempt = useRef<{ payload: string; id: string }>(null);
  const lock = useRef(false);
  const [receipt, setReceipt] = useState<T>();
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit(payload: Record<string, string>) {
    if (lock.current) return;
    lock.current = true;
    setIsSubmitting(true);
    setError("");
    try {
      const serialized = JSON.stringify(payload);
      if (attempt.current?.payload !== serialized)
        attempt.current = { payload: serialized, id: crypto.randomUUID() };
      const response = await apiRequest<{ data: T }>(path, {
        method: "POST",
        body: JSON.stringify({ ...payload, requestId: attempt.current.id }),
      });
      setReceipt(response.data);
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      lock.current = false;
      setIsSubmitting(false);
    }
  }

  return { submit, receipt, error, isSubmitting };
}
