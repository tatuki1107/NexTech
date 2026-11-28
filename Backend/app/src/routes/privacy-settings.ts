import { Elysia, t } from "elysia";
import { sqlClient } from "../db";
import { getCurrentUser } from "../lib/auth";

export const privacySettingsRoutes = new Elysia({ prefix: "/me" })
  .get("/privacy-settings", async ({ headers }) => {
    const user = (await getCurrentUser(headers.authorization))!;
    const [data] = await sqlClient`SELECT profile_audience AS "profileAudience",
      personalize_recommendations AS "personalizeRecommendations",improve_service AS "improveService"
      FROM users WHERE id=${user.id}`;
    return { data };
  })
  .patch("/privacy-settings", async ({ headers, body }) => {
    const user = (await getCurrentUser(headers.authorization))!;
    const [data] = await sqlClient`UPDATE users SET profile_audience=${body.profileAudience},
      personalize_recommendations=${body.personalizeRecommendations},improve_service=${body.improveService},updated_at=now()
      WHERE id=${user.id} RETURNING profile_audience AS "profileAudience",
      personalize_recommendations AS "personalizeRecommendations",improve_service AS "improveService"`;
    return { data };
  }, {
    body: t.Object({
      profileAudience: t.Union([t.Literal("organizers"), t.Literal("private")]),
      personalizeRecommendations: t.Boolean(),
      improveService: t.Boolean(),
    }),
  });
