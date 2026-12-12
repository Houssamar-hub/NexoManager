import { test } from "node:test";
import assert from "node:assert/strict";
import Payment from "../src/models/Payment.js";
import { updatePayment } from "../src/controllers/paymentController.js";
import { updatePaymentSchema } from "../src/validators/schemas.js";

const id = "000000000000000000000001";
const center = "000000000000000000000002";
const response = () => ({
  statusCode: 200,
  status(code) { this.statusCode = code; return this; },
  json(body) { this.body = body; return this; },
});
const request = {
  params: { id },
  user: { center },
  body: { expectedAmount: 100, expectedPaidAmount: 20, paidAmount: 100 },
};

test("settlement checks both expected balances before updating", async (t) => {
  const payment = { amount: 100, paidAmount: 30 };
  t.mock.method(Payment, "findOne", async () => payment);
  const res = response();
  await updatePayment(request, res);
  assert.equal(res.statusCode, 409);
  assert.equal(payment.paidAmount, 30);
  assert.ok(updatePaymentSchema.validate({ expectedAmount: 100, paidAmount: 100 }).error);
});

test("settlement saves with an atomic balance condition", async (t) => {
  const payment = Payment.hydrate({
    _id: id, center, student: id, group: id, recordedBy: id,
    amount: 100, paidAmount: 20, dueDate: new Date("2026-01-01"),
  });
  const update = t.mock.method(Payment.collection, "updateOne", async () => ({ matchedCount: 1 }));
  t.mock.method(Payment, "findOne", async () => payment);
  t.mock.method(Payment, "findById", () => ({
    populate() { return this; },
    lean: async () => payment,
  }));
  const res = response();
  await updatePayment(request, res);
  assert.equal(res.statusCode, 200);
  assert.equal(payment.paidAmount, 100);
  assert.equal(payment.status, "paid");
  const filter = update.mock.calls[0].arguments[0];
  assert.equal(String(filter.center), center);
  assert.equal(filter.amount, 100);
  assert.equal(filter.paidAmount, 20);
});

test("settlement reports a concurrent update instead of overwriting it", async (t) => {
  const error = new Error("condition no longer matches");
  error.name = "DocumentNotFoundError";
  t.mock.method(Payment, "findOne", async () => ({
    amount: 100, paidAmount: 20, dueDate: new Date("2026-01-01"),
    save: async () => { throw error; },
  }));
  const res = response();
  await updatePayment(request, res);
  assert.equal(res.statusCode, 409);
});
