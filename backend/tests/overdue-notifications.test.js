import { test } from "node:test";
import assert from "node:assert/strict";
import Payment from "../src/models/Payment.js";
import Notification from "../src/models/Notification.js";
import Group from "../src/models/Group.js";
import { generateOverduePaymentNotifications } from "../src/services/notificationService.js";
import { getCasablancaDateParts } from "../src/utils/casablancaDate.js";
import {
  getNotifications,
  getNotificationById,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
} from "../src/controllers/notificationController.js";

const center = "000000000000000000000001";
const id = "000000000000000000000002";
const response = () => ({
  statusCode: 200,
  status(code) { this.statusCode = code; return this; },
  json(body) { this.body = body; return this; },
});

test("Casablanca calendar accounts for local midnight and seasonal offsets", () => {
  assert.deepEqual(getCasablancaDateParts(new Date("2026-07-01T23:15:00Z")), {
    year: 2026, month: 7, day: 2, hour: 0,
  });
  assert.deepEqual(getCasablancaDateParts(new Date("2026-02-20T08:00:00Z")), {
    year: 2026, month: 2, day: 20, hour: 8,
  });
});

test("reminders select unpaid past-due payments once per center and survive deletion", async (t) => {
  const now = new Date("2026-07-02T07:00:00Z");
  const student = { _id: id, firstName: "Test", lastName: "Student" };
  const makePayment = (paymentId, dueDate, paidAmount, paymentCenter = center) => ({
    _id: paymentId, center: paymentCenter, student, group: { name: "Math" },
    amount: 100, paidAmount, dueDate: new Date(dueDate), overdueNotificationSentAt: null,
  });
  const payments = [
    makePayment("unpaid", "2026-07-01", 0),
    makePayment("partial", "2026-07-01", 40),
    makePayment("paid", "2026-07-01", 100),
    makePayment("today", "2026-07-02", 0),
    makePayment("other-center", "2026-07-01", 0, "another-center"),
  ];
  const notifications = new Map();
  const find = t.mock.method(Payment, "find", (filter) => ({
    select() { return this; },
    populate() { return this; },
    cursor() {
      return (async function* () {
        for (const payment of payments) {
          if (payment.center === filter.center &&
              payment.dueDate < filter.dueDate.$lt &&
              payment.overdueNotificationSentAt === null &&
              payment.paidAmount < payment.amount) yield payment;
        }
      })();
    },
  }));
  t.mock.method(Notification, "updateOne", async (filter, update) => {
    if (notifications.has(filter.dedupeKey)) return { upsertedCount: 0 };
    notifications.set(filter.dedupeKey, update.$setOnInsert);
    return { upsertedCount: 1 };
  });
  t.mock.method(Payment, "updateOne", async (filter, update) => {
    const payment = payments.find((item) => item._id === filter._id && item.center === filter.center);
    if (payment && payment.overdueNotificationSentAt === null) {
      payment.overdueNotificationSentAt = update.$set.overdueNotificationSentAt;
    }
    return { acknowledged: true };
  });

  assert.deepEqual(await generateOverduePaymentNotifications(center, now), { checked: 2, created: 2 });
  const query = find.mock.calls[0].arguments[0];
  assert.equal(query.dueDate.$lt.toISOString(), "2026-07-02T00:00:00.000Z");
  assert.deepEqual(query.$expr, { $lt: ["$paidAmount", "$amount"] });
  assert.equal(query.overdueNotificationSentAt, null);
  assert.match(notifications.get("payment-overdue:partial").message, /Test Student.*Math.*01\/07\/2026/);
  assert.equal(notifications.get("payment-overdue:partial").type, "payment_overdue");
  notifications.delete("payment-overdue:partial");
  assert.deepEqual(await generateOverduePaymentNotifications(center, now), { checked: 0, created: 0 });
  assert.equal(notifications.has("payment-overdue:partial"), false);
});

test("payment notifications are excluded from all teacher notification operations", async (t) => {
  const calls = [];
  const teacherStudent = "000000000000000000000003";
  t.mock.method(Group, "find", () => ({ select() { return this; }, lean: async () => [{ students: [teacherStudent] }] }));
  t.mock.method(Notification, "find", (filter) => {
    calls.push(filter);
    return { populate() { return this; }, sort() { return this; }, limit() { return this; }, lean: async () => [] };
  });
  t.mock.method(Notification, "countDocuments", async (filter) => { calls.push(filter); return 0; });
  t.mock.method(Notification, "findOne", (filter) => {
    calls.push(filter);
    return { populate() { return this; }, then(resolve) { resolve(null); } };
  });
  t.mock.method(Notification, "findOneAndUpdate", async (filter) => { calls.push(filter); return null; });
  t.mock.method(Notification, "updateMany", async (filter) => { calls.push(filter); return { modifiedCount: 0 }; });

  const req = { user: { _id: id, center, role: "teacher" }, params: { id }, query: { type: "payment_overdue" } };
  await getNotifications(req, response());
  await getNotificationById(req, response());
  await markNotificationAsRead(req, response());
  await markAllNotificationsAsRead(req, response());
  await deleteNotification(req, response());
  assert.equal(calls.length, 6);
  for (const filter of calls) {
    assert.equal(filter.center, center);
    assert.deepEqual(filter.type, { $nin: ["payment_due", "payment_overdue"] });
    assert.deepEqual(filter.hiddenFor, { $ne: id });
    assert.deepEqual(filter.$and[0], {
      $or: [{ type: { $ne: "absence" } }, { relatedStudent: { $in: [teacherStudent] } }],
    });
  }
  assert.deepEqual(calls[0].$and[1], { type: "payment_overdue" });
  const invalid = response();
  await getNotifications({ ...req, query: { type: ["general", "payment_overdue"] } }, invalid);
  assert.equal(invalid.statusCode, 400);
});

test("administrators and managers retain access to payment notifications", async (t) => {
  const filters = [];
  t.mock.method(Notification, "find", (filter) => {
    filters.push(filter);
    return { populate() { return this; }, sort() { return this; }, limit() { return this; }, lean: async () => [] };
  });
  t.mock.method(Notification, "countDocuments", async () => 0);
  for (const role of ["admin", "manager"]) {
    const res = response();
    await getNotifications({ user: { _id: id, center, role }, query: { type: "payment_overdue" } }, res);
    assert.equal(res.statusCode, 200);
  }
  for (const filter of filters) {
    assert.equal(filter.type, undefined);
    assert.deepEqual(filter.$and, [{ type: "payment_overdue" }]);
  }
});

test("center-wide notifications keep read state per user and teachers only hide them", async (t) => {
  const other = "000000000000000000000009";
  t.mock.method(Group, "find", () => ({ select() { return this; }, lean: async () => [] }));
  t.mock.method(Notification, "find", () => ({
    populate() { return this; }, sort() { return this; }, limit() { return this; },
    lean: async () => [{ _id: "n1", recipient: null, isRead: false, readBy: [other], hiddenFor: [] }],
  }));
  t.mock.method(Notification, "countDocuments", async () => 1);
  const res = response();
  await getNotifications({ user: { _id: id, center, role: "admin" }, query: {} }, res);
  assert.equal(res.body.notifications[0].isRead, false);
  assert.equal(res.body.notifications[0].readBy, undefined);

  const updates = [];
  const deletes = [];
  t.mock.method(Notification, "findOne", async () => ({ _id: "n1", recipient: null }));
  t.mock.method(Notification, "updateOne", async (filter, update) => { updates.push(update); });
  t.mock.method(Notification, "deleteOne", async (filter) => { deletes.push(filter); });
  await deleteNotification({ user: { _id: id, center, role: "teacher" }, params: { id } }, response());
  assert.deepEqual(updates, [{ $addToSet: { hiddenFor: id } }]);
  assert.equal(deletes.length, 0);
  await deleteNotification({ user: { _id: id, center, role: "manager" }, params: { id } }, response());
  assert.equal(deletes.length, 1);
});
