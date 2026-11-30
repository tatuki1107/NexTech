import { Elysia } from "elysia";
import { cors } from "@elysiajs/cors";
import { env } from "./env";
import { ApiError, toErrorResponse } from "./lib/errors";
import { authRoutes } from "./routes/auth";
import { passwordResetRoutes } from "./routes/password-reset";
import { privacySettingsRoutes } from "./routes/privacy-settings";
import { organizerInvitationRoutes } from "./routes/organizer-invitation";
import { meRoutes } from "./routes/me";
import { publicRoutes } from "./routes/public";
import { registrationRoutes } from "./routes/registrations";
import {
  organizerOperationsRoutes,
  organizerRoutes,
} from "./routes/organizers";
import { adminRoutes } from "./routes/admin";
import { docsRoutes } from "./routes/docs";
import { legacyRoutes } from "./routes/legacy";
import { meLibraryRoutes } from "./routes/me-library";
import { notificationRoutes } from "./routes/notifications";
import { recommendationRoutes } from "./routes/recommendations";
import { adminOperationsRoutes } from "./routes/admin-operations";
import { adminAnalyticsRoutes } from "./routes/admin-analytics";
import { adminReviewQueue } from "./routes/admin-review-queue";
import { eventReportRoutes } from "./routes/event-reports";
import { supportContactRoutes } from "./routes/support-contact";
import { organizerWorkspaceRoutes } from "./routes/organizer-workspace";

export const createApp = () =>
  new Elysia()
    .use(cors({ origin: env.ALLOWED_ORIGINS, credentials: true }))
    .onRequest(({ request, set }) => {
      set.headers["x-request-id"] =
        request.headers.get("x-request-id") ?? crypto.randomUUID();
    })
    .onError(({ error, code, set }) => {
      if (error instanceof ApiError) {
        set.status = error.status;
        return toErrorResponse(error);
      }
      if (code === "VALIDATION") {
        set.status = 400;
        return {
          error: {
            code: "VALIDATION_ERROR",
            message: "入力内容を確認してください",
          },
        };
      }
      if (code === "NOT_FOUND") {
        set.status = 404;
        return {
          error: { code: "NOT_FOUND", message: "対象が見つかりません" },
        };
      }
      const databaseCode =
        "errno" in error
          ? String(error.errno)
          : "code" in error
            ? String(error.code)
            : "";
      if (
        ["23505", "23503", "23514", "22001", "22P02"].includes(databaseCode)
      ) {
        set.status = databaseCode === "23505" ? 409 : 422;
        return {
          error: {
            code: databaseCode === "23505" ? "CONFLICT" : "BUSINESS_RULE_ERROR",
            message: "入力内容またはデータの状態を確認してください",
          },
        };
      }
      const requestId = set.headers["x-request-id"];
      console.error(
        JSON.stringify({
          level: "error",
          event: "request_failed",
          requestId,
          error: error instanceof Error ? error.message : "unknown",
        }),
      );
      set.status = 500;
      return {
        error: {
          code: "INTERNAL_ERROR",
          message: "サーバーエラーが発生しました",
        },
      };
    })
    .use(docsRoutes)
    .use(legacyRoutes)
    .get("/health", () => ({ status: "ok" }))
    .group("/api/v1", (api) =>
      api
        .use(authRoutes)
        .use(passwordResetRoutes)
        .use(meRoutes)
        .use(privacySettingsRoutes)
        .use(organizerInvitationRoutes)
        .use(meLibraryRoutes)
        .use(notificationRoutes)
        .use(recommendationRoutes)
        .use(publicRoutes)
        .use(registrationRoutes)
        .use(organizerRoutes)
        .use(organizerWorkspaceRoutes)
        .use(organizerOperationsRoutes)
        .use(adminRoutes)
        .use(adminOperationsRoutes)
        .use(adminAnalyticsRoutes)
        .use(adminReviewQueue)
        .use(eventReportRoutes)
        .use(supportContactRoutes),
    );

export type App = ReturnType<typeof createApp>;
