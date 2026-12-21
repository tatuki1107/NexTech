"use client";
import { useRef, useState } from "react";
import { apiRequest, errorMessage } from "../_lib/api";
import { formatEventDate, formatEventVenue, type EventDetailData } from "../_lib/event-detail";
import { useParticipant } from "./ParticipantProvider";
import { EventMetadata } from "./EventMetadata";
import type { RegistrationResult } from "../_lib/registration-result";
import { getEventActionPolicy } from "../_lib/event-action";
export function EventAction({
  event,
  now,
  onChanged,
}: {
  event: EventDetailData;
  now: number;
  onChanged: (result: RegistrationResult) => void;
}) {
  const session = useParticipant();
  const [busy, setBusy] = useState(false);
  const confirmation = useRef<HTMLDialogElement>(null);
  const submitting = useRef(false);
  const [confirmationError, setConfirmationError] = useState("");
  const [message, setMessage] = useState("");
  const policy = getEventActionPolicy(event, now);
  const registered = policy.kind === "cancel";
  const waitlisted = !registered && !policy.disabledReason && event.seatsLeft === 0;
  const applyLabel = waitlisted ? "キャンセル待ちに申し込む" : "申し込む";
  const confirmationTitle = registered
    ? "申込をキャンセルしますか？"
    : waitlisted
      ? "キャンセル待ちに申し込みますか？"
      : "このイベントに参加を申し込みますか？";
  const venue = formatEventVenue(event.venueName, event.format);
  const isFloatingApply = policy.kind === "apply" && !policy.disabledReason;
  async function submit() {
    if (submitting.current || busy || policy.disabledReason) return;
    if (!session.user) {
      window.location.assign(
        `/login?returnTo=${encodeURIComponent("/events/" + event.id)}`,
      );
      return;
    }
    submitting.current = true;
    setBusy(true);
    setMessage("");
    setConfirmationError("");
    try {
      const result = await apiRequest<{
        data: { status: "confirmed" | "waitlisted" | "cancelled"; waitlistPosition: number | null };
      }>(
        `/events/${event.id}/${registered ? "registration" : "registrations"}`,
        {
          method: registered ? "DELETE" : "POST",
          ...(registered ? {} : { body: "{}" }),
        },
      );
      confirmation.current?.close();
      onChanged({
        status: registered ? "cancelled" : result.data.status,
        waitlistPosition: result.data.waitlistPosition,
        eventTitle: event.title,
      });
      await session.reload();
    } catch (error) {
      if (confirmation.current?.open) setConfirmationError(errorMessage(error));
      else setMessage(errorMessage(error));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  return (
    <div className="event-action">
      {policy.kind === "history" ? (
        <p>現在公開されていないイベントの申込履歴です。</p>
      ) : (
        <>
          {event.registrationStatus === "confirmed" && (
            <p role="status">参加確定で申込済みです。</p>
          )}
          {event.registrationStatus === "waitlisted" && (
            <p>キャンセル待ちで申込済み</p>
          )}
          <div className={isFloatingApply ? "event-apply-dock" : undefined}>
            <button
              type="button"
              className="primary-button"
              disabled={busy || session.loading || Boolean(policy.disabledReason)}
              aria-haspopup={session.user ? "dialog" : undefined}
              onClick={() => {
                if (session.user) {
                  setConfirmationError("");
                  confirmation.current?.showModal();
                } else {
                  void submit();
                }
              }}
            >
              {busy
                ? "処理中…"
                : policy.disabledReason
                  ? policy.disabledReason
                  : registered
                    ? "申込をキャンセルする"
                    : !session.user
                      ? "ログインして申し込む"
                      : applyLabel}
            </button>
          </div>
        </>
      )}
      {policy.kind !== "history" && session.user && (
        <dialog
          ref={confirmation}
          className="action-modal registration-confirmation-dialog"
          aria-labelledby="confirm-registration-title"
          aria-describedby="confirm-registration-description"
          onCancel={(event) => {
            if (busy) event.preventDefault();
          }}
        >
          <h2 id="confirm-registration-title">
            {registered || waitlisted ? confirmationTitle : <>このイベントに<br />参加を申し込みますか？</>}
          </h2>
          <div id="confirm-registration-description" className="registration-confirmation-details">
            <strong>{event.title}</strong>
            <EventMetadata variant="confirmation"
              date={formatEventDate(event.effectiveStartAt ?? event.startAt, event.endAt)}
              venue={venue} organizer={event.organizerName} />
          </div>
          {confirmationError && <p role="alert">{confirmationError}</p>}
          <div className="modal-actions">
            <button
              className="modal-secondary"
              type="button"
              onClick={() => confirmation.current?.close()}
              disabled={busy}
            >
              {registered ? "申込を残す" : "戻る"}
            </button>
            <button
              className={registered ? "modal-danger" : "primary-button"}
              type="button"
              onClick={() => void submit()}
              disabled={busy || Boolean(policy.disabledReason)}
            >
              {busy ? "処理中…" : registered ? "キャンセルを確定" : "申し込む"}
            </button>
          </div>
        </dialog>
      )}
      {message && <p role="alert">{message}</p>}
    </div>
  );
}
