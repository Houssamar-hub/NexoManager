import { test } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { recordBulkAttendance } from "../src/controllers/attendanceController.js";
import { createNotification } from "../src/controllers/notificationController.js";
import { protect } from "../src/middleware/authMiddleware.js";
import { getStudents, getStudentById } from "../src/controllers/studentController.js";
import Attendance from "../src/models/Attendance.js";
import Group from "../src/models/Group.js";
import Notification from "../src/models/Notification.js";
import Student from "../src/models/Student.js";
import User from "../src/models/User.js";

const centerA = "000000000000000000000001";
const centerB = "000000000000000000000002";
const groupA = "000000000000000000000003";
const studentA = "000000000000000000000004";
const studentB = "000000000000000000000005";

const response = () => ({
  statusCode: 200,
  status(code) { this.statusCode = code; return this; },
  json(body) { this.body = body; return this; },
});

test("bulk attendance rejects another center's group or student before writing", async (t) => {
  for (const [center, foreignCenter, ownStudent, foreignStudent] of [
    [centerA, centerB, studentA, studentB],
    [centerB, centerA, studentB, studentA],
  ]) {
    await t.test(`center ${center} cannot use foreign references`, async (st) => {
      const findGroup = st.mock.method(Group, "findOne", (query) => ({
        select: async () => query.center === center && query._id === groupA
          ? { students: [ownStudent] }
          : null,
      }));
      const write = st.mock.method(Attendance, "findOneAndUpdate", async () => {
        throw new Error("unexpected write");
      });

      const base = {
        user: { role: "admin", center },
        body: { date: "2026-01-01", sessionStartTime: "10:00", records: [{ student: foreignStudent, status: "present" }] },
      };
      const foreignGroup = response();
      await recordBulkAttendance({ ...base, body: { ...base.body, group: foreignCenter } }, foreignGroup);
      assert.equal(foreignGroup.statusCode, 404);
      const foreignStudentResponse = response();
      await recordBulkAttendance({ ...base, body: { ...base.body, group: groupA } }, foreignStudentResponse);
      assert.equal(foreignStudentResponse.statusCode, 400);
      assert.equal(write.mock.callCount(), 0);
      assert.ok(findGroup.mock.calls.every(({ arguments: [query] }) => query.center === center));
    });
  }
});

test("bulk attendance requires an active student from the authenticated center", async (t) => {
  t.mock.method(Group, "findOne", () => ({
    select: async () => ({ students: [studentA] }),
  }));
  const findStudent = t.mock.method(Student, "find", () => ({
    select: () => ({ lean: async () => [] }),
  }));
  const write = t.mock.method(Attendance, "findOneAndUpdate", async () => {
    throw new Error("unexpected write");
  });
  const res = response();
  await recordBulkAttendance({
    user: { role: "admin", center: centerA },
    body: { group: groupA, date: "2026-01-01", sessionStartTime: "10:00", records: [{ student: studentA, status: "present" }] },
  }, res);
  assert.equal(res.statusCode, 400);
  assert.equal(findStudent.mock.calls[0].arguments[0].center, centerA);
  assert.equal(write.mock.callCount(), 0);
});

test("bulk attendance saves an enrolled active student from the same center", async (t) => {
  t.mock.method(Group, "findOne", () => ({
    select: async () => ({ students: [studentA] }),
  }));
  t.mock.method(Student, "find", () => ({
    select: () => ({ lean: async () => [{ _id: studentA }] }),
  }));
  const write = t.mock.method(Attendance, "findOneAndUpdate", async () => ({ _id: studentA, status: "present" }));
  const res = response();
  await recordBulkAttendance({
    user: { _id: studentA, role: "admin", center: centerA },
    body: { group: groupA, date: "2026-01-01", sessionStartTime: "10:00", records: [{ student: studentA, status: "present" }] },
  }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.savedCount, 1);
  assert.equal(write.mock.calls[0].arguments[0].center, centerA);
});

test("notifications reject foreign references before writing", async (t) => {
  const findUser = t.mock.method(User, "exists", async () => null);
  const create = t.mock.method(Notification, "create", async () => {
    throw new Error("unexpected write");
  });
  const res = response();
  await createNotification({
    user: { _id: studentA, center: centerA },
    body: { recipient: studentB, title: "Test", message: "Test" },
  }, res);
  assert.equal(res.statusCode, 400);
  assert.deepEqual(findUser.mock.calls[0].arguments[0], { _id: studentB, center: centerA });
  assert.equal(create.mock.callCount(), 0);
});

test("authentication rejects accounts without an associated center", async (t) => {
  t.mock.method(User, "findById", async () => ({ status: "active", center: null }));
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "test-secret-for-isolated-unit-test";
  t.after(() => {
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  });
  const token = jwt.sign({ id: studentA }, process.env.JWT_SECRET);
  const res = response();
  let calledNext = false;
  await protect({ headers: { authorization: `Bearer ${token}` } }, res, () => { calledNext = true; });
  assert.equal(res.statusCode, 403);
  assert.equal(calledNext, false);
});

test("teachers only list and open students from their own groups", async (t) => {
  const teacher = { _id: "000000000000000000000009", center: centerA, role: "teacher" };
  t.mock.method(Group, "find", () => ({ select() { return this; }, lean: async () => [{ students: [studentA] }] }));
  const filters = [];
  t.mock.method(Student, "countDocuments", async (filter) => { filters.push(filter); return 1; });
  t.mock.method(Student, "find", (filter) => {
    filters.push(filter);
    return { sort() { return this; }, skip() { return this; }, limit() { return this; }, lean: async () => [] };
  });
  await getStudents({ user: teacher, query: {} }, response());
  for (const filter of filters) assert.deepEqual(filter._id, { $in: [studentA] });

  const findOne = t.mock.method(Student, "findOne", () => ({ lean: async () => null }));
  const res = response();
  await getStudentById({ user: teacher, params: { id: studentB } }, res);
  assert.equal(res.statusCode, 404);
  assert.equal(findOne.mock.callCount(), 0);
});

test("the center-less super admin only reaches platform routes", async (t) => {
  const ownerId = "000000000000000000000077";
  t.mock.method(User, "findById", async (id) => ({ _id: { toString: () => String(id) }, role: "admin", status: "active", center: null }));
  const previous = { secret: process.env.JWT_SECRET, owner: process.env.SUPER_ADMIN_USER_ID };
  process.env.JWT_SECRET = "test-secret-for-isolated-unit-test";
  process.env.SUPER_ADMIN_USER_ID = ownerId;
  t.after(() => {
    for (const [key, value] of [["JWT_SECRET", previous.secret], ["SUPER_ADMIN_USER_ID", previous.owner]]) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  });
  const run = async (userId, originalUrl) => {
    const res = response();
    let calledNext = false;
    const token = jwt.sign({ id: userId }, process.env.JWT_SECRET);
    await protect({ headers: { authorization: `Bearer ${token}` }, originalUrl }, res, () => { calledNext = true; });
    return calledNext ? "next" : res.statusCode;
  };
  assert.equal(await run(ownerId, "/api/centers/overview"), "next");
  assert.equal(await run(ownerId, "/api/auth/me"), "next");
  assert.equal(await run(ownerId, "/api/students"), 403);
  assert.equal(await run(ownerId, "/api/centers/me"), 403);
  assert.equal(await run(studentA, "/api/centers"), 403);
});
