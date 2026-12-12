import Notification from "../models/Notification.js";
import Payment from "../models/Payment.js";
import Attendance from "../models/Attendance.js";
import { getCasablancaDateParts } from "../utils/casablancaDate.js";

export const generateOverduePaymentNotifications = async (
  centerId,
  now = new Date()
) => {
  const today = getCasablancaDateParts(now);
  const cutoff = new Date(Date.UTC(today.year, today.month - 1, today.day));

  const overduePayments = await Payment.find({
    center: centerId,
    dueDate: { $lt: cutoff },
    overdueNotificationSentAt: null,
    $expr: {
      $lt: ["$paidAmount", "$amount"],
    },
  })
    .select("_id center student group amount paidAmount dueDate")
    .populate({ path: "student", select: "firstName lastName", match: { center: centerId } })
    .populate({ path: "group", select: "name", match: { center: centerId } })
    .cursor();

  let created = 0;
  let checked = 0;

  for await (const payment of overduePayments) {
    checked++;
    const remainingAmount = Math.max(
      0,
      payment.amount - payment.paidAmount
    );

    const dedupeKey = `payment-overdue:${payment._id}`;
    const studentName = payment.student
      ? `${payment.student.firstName} ${payment.student.lastName}`
      : "Élève indisponible";
    const groupName = payment.group?.name || "Groupe indisponible";
    const dueDate = payment.dueDate.toLocaleDateString("fr-FR", { timeZone: "UTC" });
    const amount = new Intl.NumberFormat("fr-MA", {
      style: "currency",
      currency: "MAD",
    }).format(remainingAmount);

    try {
      const result = await Notification.updateOne(
        {
          center: payment.center,
          dedupeKey,
        },
        {
          $setOnInsert: {
            center: payment.center,
            recipient: null,
            title: "Paiement en retard",
            message: `${studentName} — ${groupName} : échéance du ${dueDate}, reste à payer ${amount}.`,
            type: "payment_overdue",
            relatedStudent: payment.student?._id || null,
            relatedPayment: payment._id,
            dedupeKey,
            createdBy: null,
          },
        },
        { upsert: true }
      );

      if (result.upsertedCount > 0) {
        created++;
      }
    } catch (error) {
      if (error.code !== 11000 || !(await Notification.exists({
        center: payment.center,
        dedupeKey,
      }))) {
        throw error;
      }
    }

    await Payment.updateOne(
      { _id: payment._id, center: centerId, overdueNotificationSentAt: null },
      { $set: { overdueNotificationSentAt: now } }
    );
  }

  return {
    checked,
    created,
  };
};

export const generateAbsenceNotifications = async (
  attendanceId
) => {
  const attendance = await Attendance.findById(attendanceId)
    .populate("student", "firstName lastName")
    .select(
      "center student status date group recordedBy"
    );

  if (
    !attendance ||
    attendance.status !== "absent" ||
    !attendance.student
  ) {
    return null;
  }

  const dedupeKey = `absence:${attendance._id}`;

  const notification = await Notification.findOneAndUpdate(
    {
      center: attendance.center,
      dedupeKey,
    },
    {
      $setOnInsert: {
        center: attendance.center,
        recipient: null,
        title: "Absence d'un élève",
        message: `L'élève ${attendance.student.firstName} ${attendance.student.lastName} a été marqué absent.`,
        type: "absence",
        relatedStudent: attendance.student._id,
        relatedAttendance: attendance._id,
        dedupeKey,
        createdBy: attendance.recordedBy ?? null,
      },
    },
    {
      upsert: true,
      new: true,
      runValidators: true,
    }
  );

  return notification;
};