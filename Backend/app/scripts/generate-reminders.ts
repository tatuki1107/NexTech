import { sqlClient } from "../src/db";
import { generateEventNotifications } from "../src/services/notifications";

try {
  console.log(JSON.stringify(await generateEventNotifications()));
} finally {
  await sqlClient.close();
}
