
import mongoose from "mongoose";
import Center from "../models/Center.js";
import User from "../models/User.js";
import Student from "../models/Student.js";

export const listCenters = async (req, res) => {
  try {
    const [centers, studentCounts, userCounts, admins] = await Promise.all([
      Center.find().sort({ createdAt: -1 }).lean(),
      Student.aggregate([
        { $match: { status: "active" } },
        { $group: { _id: "$center", count: { $sum: 1 } } },
      ]),
      User.aggregate([
        { $match: { status: "active" } },
        { $group: { _id: { center: "$center", role: "$role" }, count: { $sum: 1 } } },
      ]),
      User.find({ role: "admin" }).select("center fullName email").sort({ createdAt: 1 }).lean(),
    ]);

    const students = new Map(studentCounts.map((s) => [String(s._id), s.count]));
    const teachers = new Map(
      userCounts.filter((u) => u._id.role === "teacher").map((u) => [String(u._id.center), u.count])
    );
    const owners = new Map();
    for (const admin of admins) {
      if (!owners.has(String(admin.center))) owners.set(String(admin.center), admin);
    }

    return res.status(200).json({
      success: true,
      centers: centers.map((center) => {
        const owner = owners.get(String(center._id));
        return {
          _id: center._id,
          name: center.name,
          email: center.email,
          phone: center.phone,
          status: center.status,
          createdAt: center.createdAt,
          isOwnCenter: String(center._id) === String(req.user.center),
          activeStudents: students.get(String(center._id)) || 0,
          activeTeachers: teachers.get(String(center._id)) || 0,
          admin: owner ? { fullName: owner.fullName, email: owner.email } : null,
        };
      }),
    });
  } catch (error) {
    console.error("List centers error:", error.message);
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
