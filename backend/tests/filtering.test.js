import { test } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import ExcelJS from "exceljs";
import { Writable } from "node:stream";
import { buildStudentFilter } from "../src/utils/studentFilter.js";
import { applyPaymentStatusFilter, calculatePaymentStatus } from "../src/utils/paymentFilter.js";
import { exportPaymentsExcel } from "../src/controllers/reportController.js";
import { getAttendanceStatistics } from "../src/controllers/attendanceController.js";
import { getGroups } from "../src/controllers/groupController.js";
import { getTeachers } from "../src/controllers/teacherController.js";
import Attendance from "../src/models/Attendance.js";
import Group from "../src/models/Group.js";
import Payment from "../src/models/Payment.js";
import User from "../src/models/User.js";

const uri = process.env.MONGO_FILTER_TEST_URI;

test("student and payment filters work against MongoDB without writing data", { skip: !uri }, async (t) => {
  const connection = await mongoose.createConnection(uri, { serverSelectionTimeoutMS: 5000 }).asPromise();
  try {
    const db = connection.db;
    const students = [
      { center: "A", firstName: "Sara", lastName: "El Amrani", schoolLevel: "1ère Bac" },
      { center: "A", firstName: "Ali", lastName: "A.*", schoolLevel: "2ème Bac" },
      { center: "B", firstName: "Sara", lastName: "El Amrani", schoolLevel: "1ère Bac" },
    ];
    const findStudents = (query) => db.aggregate([
      { $documents: students },
      { $match: buildStudentFilter({ center: "A", ...query }) },
    ]).toArray();
    assert.equal((await findStudents({ search: "sara el amrani", schoolLevel: "BAC" })).length, 1);
    assert.equal((await findStudents({ search: "SARA EL AMRANI", schoolLevel: "bac" })).length, 1);
    assert.equal((await findStudents({ search: "A.*" })).length, 1);
    assert.equal((await findStudents({ search: "sara", schoolLevel: "2ème" })).length, 0);

    const groups = [
      { _id: "group-a", center: "A", name: "Math Avancé", subject: "Math", schoolLevel: "Bac", students: [] },
      { _id: "group-b", center: "B", name: "Math Avancé", subject: "Math", schoolLevel: "Bac", students: [] },
    ];
    const teachers = [
      { _id: "teacher-a", center: "A", role: "teacher", fullName: "Samira Test", specialization: "Math" },
      { _id: "teacher-b", center: "B", role: "teacher", fullName: "Samira Test", specialization: "Math" },
    ];
    const mockQuery = (documents, filter) => ({
      populate() { return this; },
      select() { return this; },
      sort() { return this; },
      limit() { return this; },
      lean: () => db.aggregate([{ $documents: documents }, { $match: filter }]).toArray(),
    });
    t.mock.method(Group, "find", (filter) => mockQuery(groups, filter));
    t.mock.method(User, "find", (filter) => mockQuery(teachers, filter));
    const makeResponse = () => ({
      status(code) { this.statusCode = code; return this; },
      json(body) { this.body = body; return this; },
    });
    for (const search of ["math", "MATH"]) {
      const res = makeResponse();
      await getGroups({ user: { center: "A", role: "admin" }, query: { search } }, res);
      assert.equal(res.statusCode, 200);
      assert.deepEqual(res.body.groups.map((group) => group._id), ["group-a"]);
    }
    for (const search of ["samira", "SAMIRA"]) {
      const res = makeResponse();
      await getTeachers({ user: { center: "A", role: "admin" }, query: { search } }, res);
      assert.equal(res.statusCode, 200);
      assert.deepEqual(res.body.teachers.map((teacher) => teacher._id), ["teacher-a"]);
    }

    const now = new Date("2026-06-01T00:00:00Z");
    const payments = [
      { center: "A", id: "paid", amount: 100, paidAmount: 100, dueDate: new Date("2026-01-01") },
      { center: "A", id: "overdue-partial", amount: 100, paidAmount: 25, dueDate: new Date("2026-05-01") },
      { center: "A", id: "overdue-unpaid", amount: 100, paidAmount: 0, dueDate: new Date("2026-05-02") },
      { center: "A", id: "partial", amount: 100, paidAmount: 25, dueDate: new Date("2026-07-01") },
      { center: "A", id: "pending", amount: 100, paidAmount: 0, dueDate: new Date("2026-07-01") },
      { center: "B", id: "other-center", amount: 100, paidAmount: 0, dueDate: new Date("2026-05-01") },
    ];
    for (const [status, ids] of Object.entries({
      paid: ["paid"],
      overdue: ["overdue-partial", "overdue-unpaid"],
      partial: ["partial"],
      pending: ["pending"],
    })) {
      const filter = applyPaymentStatusFilter({ center: "A" }, status, now);
      const found = await db.aggregate([{ $documents: payments }, { $match: filter }]).toArray();
      assert.deepEqual(found.map((payment) => payment.id), ids);
      assert.ok(found.every((payment) => calculatePaymentStatus(payment.amount, payment.paidAmount, payment.dueDate, now) === status));
    }

    const datedFilter = applyPaymentStatusFilter({
      center: "A",
      dueDate: { $gte: new Date("2026-05-01"), $lt: new Date("2026-08-01") },
    }, "overdue", now);
    const dated = await db.aggregate([{ $documents: payments }, { $match: datedFilter }]).toArray();
    assert.deepEqual(dated.map((payment) => payment.id), ["overdue-partial", "overdue-unpaid"]);

    const reportPayments = [
      { center: "A", amount: 100, paidAmount: 25, dueDate: new Date("2000-05-01"), paymentDate: new Date("2000-01-01") },
      { center: "A", amount: 100, paidAmount: 0, dueDate: new Date("2099-05-01"), paymentDate: new Date("2000-01-01") },
      { center: "B", amount: 100, paidAmount: 0, dueDate: new Date("2000-05-01"), paymentDate: new Date("2000-01-01") },
    ];
    t.mock.method(Payment, "find", (filter) => ({
      populate() { return this; },
      sort() { return this; },
      lean: () => db.aggregate([{ $documents: reportPayments }, { $match: filter }]).toArray(),
    }));
    const chunks = [];
    const response = new Writable({
      write(chunk, encoding, callback) {
        chunks.push(Buffer.from(chunk));
        callback();
      },
    });
    response.setHeader = () => {};
    await exportPaymentsExcel({
      user: { center: "A" },
      query: { status: "overdue", startDate: "2000-01-01", endDate: "2099-12-31" },
    }, response);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(Buffer.concat(chunks));
    const sheet = workbook.getWorksheet("Paiements");
    assert.equal(sheet.rowCount, 2);
    assert.equal(sheet.getRow(2).getCell(10).value, "overdue");

    const attendance = [
      { center: "A", status: "present" },
      { center: "A", status: "absent" },
      { center: "B", status: "absent" },
    ];
    t.mock.method(Attendance, "countDocuments", async (filter) => {
      const result = await db.aggregate([{ $documents: attendance }, { $match: filter }, { $count: "total" }]).toArray();
      return result[0]?.total || 0;
    });
    const statsResponse = {
      status(code) { this.statusCode = code; return this; },
      json(body) { this.body = body; return this; },
    };
    await getAttendanceStatistics({ user: { center: "A", role: "admin" }, query: { status: "absent" } }, statsResponse);
    assert.equal(statsResponse.statusCode, 200);
    assert.equal(statsResponse.body.statistics.total, 1);
    assert.equal(statsResponse.body.statistics.absent, 1);
    assert.equal(statsResponse.body.statistics.present, 0);
  } finally {
    await connection.close();
  }
});

test("a payment due today is not overdue until the day ends in Casablanca", () => {
  const due = new Date("2026-07-02T00:00:00Z");
  assert.equal(calculatePaymentStatus(100, 0, due, new Date("2026-07-02T21:00:00Z")), "pending");
  assert.equal(calculatePaymentStatus(100, 40, due, new Date("2026-07-02T21:00:00Z")), "partial");
  assert.equal(calculatePaymentStatus(100, 0, due, new Date("2026-07-02T23:30:00Z")), "overdue");
  const filter = applyPaymentStatusFilter({}, "overdue", new Date("2026-07-02T21:00:00Z"));
  assert.deepEqual(filter.$and, [{ dueDate: { $lt: due } }]);
});
