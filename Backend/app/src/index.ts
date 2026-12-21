import { createApp } from "./app";
import { startNotificationScheduler } from "./services/notification-scheduler";
import { env } from "./env";

const app = createApp().listen(env.PORT);

console.log(`NexTech API is running at ${app.server?.hostname}:${app.server?.port}`);

export type App = typeof app;

startNotificationScheduler();
