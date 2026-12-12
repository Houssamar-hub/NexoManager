import { getOverdueCutoff } from "./casablancaDate.js";

export const calculatePaymentStatus = (amount, paidAmount, dueDate, now = new Date()) => {
  if (paidAmount >= amount) return "paid";
  if (new Date(dueDate) < getOverdueCutoff(now)) return "overdue";
  return paidAmount > 0 ? "partial" : "pending";
};

export const applyPaymentStatusFilter = (filter, status, now = new Date()) => {
  if (!status) return filter;
  const cutoff = getOverdueCutoff(now);

  if (status === "paid") {
    filter.$expr = { $gte: ["$paidAmount", "$amount"] };
  } else if (status === "overdue") {
    filter.$expr = { $lt: ["$paidAmount", "$amount"] };
    filter.$and = [...(filter.$and || []), { dueDate: { $lt: cutoff } }];
  } else if (status === "partial") {
    filter.$expr = { $and: [
      { $gt: ["$paidAmount", 0] },
      { $lt: ["$paidAmount", "$amount"] },
    ] };
    filter.$and = [...(filter.$and || []), { dueDate: { $gte: cutoff } }];
  } else if (status === "pending") {
    filter.$expr = { $eq: ["$paidAmount", 0] };
    filter.$and = [...(filter.$and || []), { dueDate: { $gte: cutoff } }];
  } else {
    throw new Error("Statut de paiement invalide.");
  }

  return filter;
};
