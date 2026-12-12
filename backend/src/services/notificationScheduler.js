import cron from "node-cron";
import Center from "../models/Center.js";
import {
  generateOverduePaymentNotifications,
} from "./notificationService.js";
import { getCasablancaDateParts, TIME_ZONE } from "../utils/casablancaDate.js";

export const runNotificationScheduler = async () => {
  try {
    const centers = await Center.find({
      status: "active",
    }).select("_id");

    for (const center of centers) {
      try {
        const result = await generateOverduePaymentNotifications(center._id);
        console.log(`Center ${center._id}: ${result.created} notifications created`);
      } catch (error) {
        console.error(
          `Notification error for center ${center._id}:`,
          error.message
        );
      }
    }
  } catch (error) {
    console.error("Notification scheduler error:", error.message);
  }
};

const startNotificationScheduler = () => {
  cron.schedule(
    "0 8 * * *",
    runNotificationScheduler,
    {
      timezone: TIME_ZONE,
    }
  );
  if (getCasablancaDateParts().hour >= 8) {
    void runNotificationScheduler();
  }
};

export default startNotificationScheduler;