
import mongoose from "mongoose";
import Center from "../models/Center.js";
import User from "../models/User.js";
import Student from "../models/Student.js";
import Group from "../models/Group.js";
import Payment from "../models/Payment.js";
import Attendance from "../models/Attendance.js";
import { getCasablancaDateParts, getOverdueCutoff } from "../utils/casablancaDate.js";

const monthStart = (offsetMonths = 0, now = new Date()) => {
  const { year, month } = getCasablancaDateParts(now);
  return new Date(Date.UTC(year, month - 1 + offsetMonths, 1));
};

const byCenter = (rows) => new Map(rows.map((row) => [String(row._id), row]));

// Per-center figures for the super admin, computed with one aggregation per collection
const collectCenterStats = async (centerIds) => {
  const ids = centerIds.map((id) => new mongoose.Types.ObjectId(String(id)));
  const thisMonth = monthStart();
  const overdueCutoff = getOverdueCutoff();
  const since30Days = new Date(Date.now() - 30 * 86400000);

  const [students, users, groups, payments, attendance] = await Promise.all([
    Student.aggregate([
      { $match: { center: { $in: ids } } },
      {
        $group: {
          _id: "$center",
          total: { $sum: 1 },
          active: { $sum: { $cond: [{ $eq: ["$status", "active"] }, 1, 0] } },
          newThisMonth: { $sum: { $cond: [{ $gte: ["$createdAt", thisMonth] }, 1, 0] } },
        },
      },
    ]),
    User.aggregate([
      { $match: { center: { $in: ids } } },
      {
        $group: {
          _id: "$center",
          admins: { $sum: { $cond: [{ $and: [{ $eq: ["$role", "admin"] }, { $eq: ["$status", "active"] }] }, 1, 0] } },
          managers: { $sum: { $cond: [{ $and: [{ $eq: ["$role", "manager"] }, { $eq: ["$status", "active"] }] }, 1, 0] } },
          teachers: { $sum: { $cond: [{ $and: [{ $eq: ["$role", "teacher"] }, { $eq: ["$status", "active"] }] }, 1, 0] } },
          lastActivityAt: { $max: "$lastLoginAt" },
        },
      },
    ]),
    Group.aggregate([
      { $match: { center: { $in: ids } } },
      {
        $group: {
          _id: "$center",
          total: { $sum: 1 },
          active: { $sum: { $cond: [{ $eq: ["$status", "active"] }, 1, 0] } },
        },
      },
    ]),
    Payment.aggregate([
      { $match: { center: { $in: ids } } },
      {
        $project: {
          center: 1,
          amount: 1,
          paidAmount: 1,
          remaining: { $max: [0, { $subtract: ["$amount", "$paidAmount"] }] },
          isOverdue: { $and: [{ $lt: ["$dueDate", overdueCutoff] }, { $lt: ["$paidAmount", "$amount"] }] },
          paidThisMonth: { $gte: ["$paymentDate", thisMonth] },
        },
      },
      {
        $group: {
          _id: "$center",
          billed: { $sum: "$amount" },
          collected: { $sum: "$paidAmount" },
          outstanding: { $sum: "$remaining" },
          overdue: { $sum: { $cond: ["$isOverdue", "$remaining", 0] } },
          overdueCount: { $sum: { $cond: ["$isOverdue", 1, 0] } },
          collectedThisMonth: { $sum: { $cond: ["$paidThisMonth", "$paidAmount", 0] } },
        },
      },
    ]),
    Attendance.aggregate([
      { $match: { center: { $in: ids }, date: { $gte: since30Days } } },
      {
        $group: {
          _id: "$center",
          records: { $sum: 1 },
          attended: { $sum: { $cond: [{ $in: ["$status", ["present", "late"]] }, 1, 0] } },
        },
      },
    ]),
  ]);

  const maps = {
    students: byCenter(students),
    users: byCenter(users),
    groups: byCenter(groups),
    payments: byCenter(payments),
    attendance: byCenter(attendance),
  };

  const stats = new Map();
  for (const id of ids) {
    const key = String(id);
    const s = maps.students.get(key) || {};
    const u = maps.users.get(key) || {};
    const g = maps.groups.get(key) || {};
    const p = maps.payments.get(key) || {};
    const a = maps.attendance.get(key) || {};
    stats.set(key, {
      students: { active: s.active || 0, total: s.total || 0, newThisMonth: s.newThisMonth || 0 },
      staff: { admins: u.admins || 0, managers: u.managers || 0, teachers: u.teachers || 0 },
      groups: { active: g.active || 0, total: g.total || 0 },
      finance: {
        billed: p.billed || 0,
        collected: p.collected || 0,
        outstanding: p.outstanding || 0,
        overdue: p.overdue || 0,
        overdueCount: p.overdueCount || 0,
        collectedThisMonth: p.collectedThisMonth || 0,
      },
      attendance: {
        records30d: a.records || 0,
        rate30d: a.records ? Math.round((a.attended / a.records) * 1000) / 10 : null,
      },
      lastActivityAt: u.lastActivityAt || null,
    });
  }
  return stats;
};

const findOwners = async (centerIds) => {
  const admins = await User.find({ center: { $in: centerIds }, role: "admin" })
    .select("center fullName email phone")
    .sort({ createdAt: 1 })
    .lean();
  const owners = new Map();
  for (const admin of admins) {
    if (!owners.has(String(admin.center))) owners.set(String(admin.center), admin);
  }
  return owners;
};

// Centers provisioned by the super admin (a legacy home center, if any, is excluded)
const loadManagedCenters = async (req) => {
  const filter = req.user.center ? { _id: { $ne: req.user.center } } : {};
  const centers = await Center.find(filter).sort({ createdAt: -1 }).lean();
  const ids = centers.map((c) => c._id);
  const [stats, owners] = await Promise.all([collectCenterStats(ids), findOwners(ids)]);
  return centers.map((center) => {
    const owner = owners.get(String(center._id));
    return {
      _id: center._id,
      name: center.name,
      email: center.email,
      phone: center.phone,
      address: center.address,
      status: center.status,
      createdAt: center.createdAt,
      admin: owner ? { fullName: owner.fullName, email: owner.email, phone: owner.phone } : null,
      ...stats.get(String(center._id)),
    };
  });
};

export const listCenters = async (req, res) => {
  try {
    const centers = await loadManagedCenters(req);
    return res.status(200).json({ success: true, centers });
  } catch (error) {
    console.error("List centers error:", error.message);
    return res.status(500).json({ success: false, message: "Erreur serveur" });
  }
};

export const getPlatformOverview = async (req, res) => {
  try {
    const centers = await loadManagedCenters(req);
    const sum = (pick) => centers.reduce((total, center) => total + pick(center), 0);
    const ratedCenters = centers.filter((c) => c.attendance.rate30d !== null);

    const months = Array.from({ length: 6 }, (_, i) => monthStart(i - 5));
    const centerIds = centers.map((c) => c._id);
    const [studentsByMonth] = await Promise.all([
      Student.aggregate([
        { $match: { center: { $in: centerIds }, createdAt: { $gte: months[0] } } },
        { $group: { _id: { y: { $year: "$createdAt" }, m: { $month: "$createdAt" } }, count: { $sum: 1 } } },
      ]),
    ]);
    const monthly = months.map((start) => {
      const y = start.getUTCFullYear();
      const m = start.getUTCMonth() + 1;
      const next = new Date(Date.UTC(y, m, 1));
      return {
        month: `${y}-${String(m).padStart(2, "0")}`,
        newCenters: centers.filter((c) => c.createdAt >= start && c.createdAt < next).length,
        newStudents: studentsByMonth.find((row) => row._id.y === y && row._id.m === m)?.count || 0,
      };
    });

    return res.status(200).json({
      success: true,
      overview: {
        centers: {
          total: centers.length,
          active: centers.filter((c) => c.status === "active").length,
          suspended: centers.filter((c) => c.status === "inactive").length,
          newThisMonth: centers.filter((c) => c.createdAt >= monthStart()).length,
        },
        students: { active: sum((c) => c.students.active), total: sum((c) => c.students.total) },
        staff: {
          teachers: sum((c) => c.staff.teachers),
          managers: sum((c) => c.staff.managers),
          admins: sum((c) => c.staff.admins),
        },
        groups: { active: sum((c) => c.groups.active) },
        finance: {
          collected: sum((c) => c.finance.collected),
          collectedThisMonth: sum((c) => c.finance.collectedThisMonth),
          outstanding: sum((c) => c.finance.outstanding),
          overdue: sum((c) => c.finance.overdue),
        },
        attendanceRate30d: ratedCenters.length
          ? Math.round((ratedCenters.reduce((t, c) => t + c.attendance.rate30d, 0) / ratedCenters.length) * 10) / 10
          : null,
        inactiveCenters: centers.filter(
          (c) => (c.lastActivityAt || c.createdAt) < new Date(Date.now() - 14 * 86400000)
        ).length,
        monthly,
      },
      centers,
    });
  } catch (error) {
    console.error("Platform overview error:", error.message);
    return res.status(500).json({ success: false, message: "Erreur serveur" });
  }
};

export const getCenterDetail = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id) || String(req.params.id) === String(req.user.center)) {
      return res.status(404).json({ success: false, message: "Centre introuvable" });
    }
    const center = await Center.findById(req.params.id).lean();
    if (!center) {
      return res.status(404).json({ success: false, message: "Centre introuvable" });
    }

    const [stats, users, groups] = await Promise.all([
      collectCenterStats([center._id]),
      User.find({ center: center._id })
        .select("fullName email phone role status specialization lastLoginAt createdAt")
        .sort({ role: 1, fullName: 1 })
        .lean(),
      Group.find({ center: center._id })
        .select("name subject schoolLevel status capacity students teacher")
        .populate("teacher", "fullName")
        .sort({ name: 1 })
        .lean(),
    ]);

    return res.status(200).json({
      success: true,
      center: {
        _id: center._id,
        name: center.name,
        email: center.email,
        phone: center.phone,
        address: center.address,
        status: center.status,
        createdAt: center.createdAt,
        ...stats.get(String(center._id)),
      },
      users,
      groups: groups.map((group) => ({
        _id: group._id,
        name: group.name,
        subject: group.subject,
        schoolLevel: group.schoolLevel,
        status: group.status,
        capacity: group.capacity,
        enrolled: (group.students || []).length,
        teacher: group.teacher?.fullName || null,
      })),
    });
  } catch (error) {
    console.error("Center detail error:", error.message);
    return res.status(500).json({ success: false, message: "Erreur serveur" });
  }
};

export const updateCenterStatus = async (req, res) => {
  try {
    const { status } = req.body;
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Identifiant invalide" });
    }
    if (!["active", "inactive"].includes(status)) {
      return res.status(400).json({ success: false, message: "Statut invalide" });
    }
    if (String(req.params.id) === String(req.user.center)) {
      return res.status(400).json({
        success: false,
        message: "Vous ne pouvez pas suspendre votre propre centre.",
      });
    }

    const center = await Center.findByIdAndUpdate(
      req.params.id,
      { $set: { status } },
      { new: true, runValidators: true }
    );
    if (!center) {
      return res.status(404).json({ success: false, message: "Centre introuvable" });
    }

    return res.status(200).json({
      success: true,
      message: status === "inactive" ? "Centre suspendu" : "Centre réactivé",
      center: { _id: center._id, status: center.status },
    });
  } catch (error) {
    console.error("Update center status error:", error.message);
    return res.status(500).json({ success: false, message: "Erreur serveur" });
  }
};

export const getMyCenter = async (req, res) => {
  try {
    if (!req.user.center) {
      return res.status(404).json({
        success: false,
        message: "Aucun centre associé à ce compte",
      });
    }

    const center = await Center.findById(req.user.center);

    if (!center) {
      return res.status(404).json({
        success: false,
        message: "Centre introuvable",
      });
    }

    return res.status(200).json({
      success: true,
      center,
    });
  } catch (error) {
    console.error("Get center error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Erreur serveur",
    });
  }
};

export const updateMyCenter = async (req, res) => {
  try {
    if (!req.user.center) {
      return res.status(404).json({
        success: false,
        message: "Aucun centre associé à ce compte",
      });
    }

    const { name, email, phone, address } = req.body;

    if (
      name === undefined &&
      email === undefined &&
      phone === undefined &&
      address === undefined
    ) {
      return res.status(400).json({
        success: false,
        message: "Aucune information à modifier",
      });
    }

    const updates = {};

    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim()) {
        return res.status(400).json({
          success: false,
          message: "Le nom du centre est invalide",
        });
      }

      updates.name = name.trim();
    }

    if (email !== undefined) {
      if (typeof email !== "string") {
        return res.status(400).json({
          success: false,
          message: "L'email est invalide",
        });
      }

      const normalizedEmail = email.trim().toLowerCase();

      if (
        normalizedEmail &&
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
      ) {
        return res.status(400).json({
          success: false,
          message: "Format d'email invalide",
        });
      }

      updates.email = normalizedEmail || undefined;
    }

    if (phone !== undefined) {
      if (typeof phone !== "string") {
        return res.status(400).json({
          success: false,
          message: "Le numéro de téléphone est invalide",
        });
      }

      updates.phone = phone.trim();
    }

    if (address !== undefined) {
      if (typeof address !== "string") {
        return res.status(400).json({
          success: false,
          message: "L'adresse est invalide",
        });
      }

      updates.address = address.trim();
    }

    const center = await Center.findByIdAndUpdate(
      req.user.center,
      { $set: updates },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!center) {
      return res.status(404).json({
        success: false,
        message: "Centre introuvable",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Informations du centre mises à jour avec succès",
      center,
    });
  } catch (error) {
    console.error("Update center error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Erreur serveur",
    });
  }
};
