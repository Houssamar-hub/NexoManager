import mongoose from "mongoose";
import Notification from "../models/Notification.js";
import User from "../models/User.js";
import Student from "../models/Student.js";
import Payment from "../models/Payment.js";
import Group from "../models/Group.js";

const visibilityFilter = (user) => ({
  center: user.center,
  $or: [{ recipient: user._id }, { recipient: null }],
  hiddenFor: { $ne: user._id },
  ...(user.role === "teacher" ? { type: { $nin: ["payment_due", "payment_overdue"] } } : {}),
});

const unreadCondition = (user) => ({ isRead: false, readBy: { $ne: user._id } });

// Teachers only see absence alerts for students of their own groups
const teacherScope = async (user) => {
  if (user.role !== "teacher") return [];
  const groups = await Group.find({ center: user.center, teacher: user._id }).select("students").lean();
  const studentIds = groups.flatMap((group) => group.students || []);
  return [{ $or: [{ type: { $ne: "absence" } }, { relatedStudent: { $in: studentIds } }] }];
};

const scopedFilter = async (user, extra = {}) => {
  const filter = { ...visibilityFilter(user), ...extra };
  const scope = await teacherScope(user);
  if (scope.length > 0) filter.$and = [...(filter.$and || []), ...scope];
  return filter;
};

const presentNotification = (notification, user) => {
  if (!notification) return notification;
  const plain = typeof notification.toObject === "function" ? notification.toObject() : notification;
  const { readBy = [], hiddenFor, ...rest } = plain;
  return {
    ...rest,
    isRead: Boolean(plain.isRead) || readBy.some((id) => id.toString() === user._id.toString()),
  };
};

export const createNotification = async (req, res) => {
  try {
    const { recipient, title, message, type, relatedStudent, relatedPayment } =
      req.body;

    if (!title || !message) {
      return res.status(400).json({
        success: false,
        message: "Le titre et le message sont obligatoires",
      });
    }

    const references = [
      { id: recipient, model: User },
      { id: relatedStudent, model: Student },
      { id: relatedPayment, model: Payment },
    ];

    for (const { id, model } of references) {
      if (id && (!mongoose.isValidObjectId(id) ||
        !(await model.exists({ _id: id, center: req.user.center })))) {
        return res.status(400).json({
          success: false,
          message: "Une référence est invalide ou n'appartient pas à ce centre",
        });
      }
    }

    const notification = await Notification.create({
      center: req.user.center,
      recipient: recipient || null,
      title: title.trim(),
      message: message.trim(),
      type: type || "general",
      relatedStudent: relatedStudent || null,
      relatedPayment: relatedPayment || null,
      createdBy: req.user._id,
    });

    return res.status(201).json({
      success: true,
      message: "Notification créée avec succès",
      notification,
    });
  } catch (error) {
    console.error("Create notification error:", error);
    return res.status(500).json({
      success: false,
      message: "Erreur lors de la création de la notification",
    });
  }
};

export const getNotifications = async (req, res) => {
  try {
    const { isRead, type } = req.query;

    if (type !== undefined && typeof type !== "string") {
      return res.status(400).json({
        success: false,
        message: "Type de notification invalide",
      });
    }

    const filter = await scopedFilter(req.user);
    if (type) filter.$and = [...(filter.$and || []), { type }];
    if (isRead === "false") filter.$and = [...(filter.$and || []), unreadCondition(req.user)];
    if (isRead === "true") {
      filter.$and = [...(filter.$and || []), { $or: [{ isRead: true }, { readBy: req.user._id }] }];
    }

    const unreadFilter = await scopedFilter(req.user);
    unreadFilter.$and = [...(unreadFilter.$and || []), unreadCondition(req.user)];

    const [notifications, unreadCount] = await Promise.all([
      Notification.find(filter)
        .populate("relatedStudent", "firstName lastName registrationNumber")
        .populate("relatedPayment", "amount paidAmount status dueDate")
        .sort({ createdAt: -1 })
        .limit(100)
        .lean(),
      Notification.countDocuments(unreadFilter),
    ]);

    return res.status(200).json({
      success: true,
      count: notifications.length,
      unreadCount,
      notifications: notifications.map((n) => presentNotification(n, req.user)),
    });
  } catch (error) {
    console.error("Get notifications error:", error);
    return res.status(500).json({
      success: false,
      message: "Erreur lors de la récupération des notifications",
    });
  }
};

export const getNotificationById = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Identifiant invalide",
      });
    }

    const notification = await Notification.findOne(
      await scopedFilter(req.user, { _id: req.params.id })
    )
      .populate("relatedStudent", "firstName lastName registrationNumber")
      .populate("relatedPayment", "amount paidAmount status dueDate");

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: "Notification introuvable",
      });
    }

    return res.status(200).json({
      success: true,
      notification: presentNotification(notification, req.user),
    });
  } catch (error) {
    console.error("Get notification error:", error);
    return res.status(500).json({
      success: false,
      message: "Erreur serveur",
    });
  }
};

export const markNotificationAsRead = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Identifiant invalide",
      });
    }

    const notification = await Notification.findOneAndUpdate(
      await scopedFilter(req.user, { _id: req.params.id }),
      { $addToSet: { readBy: req.user._id } },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: "Notification introuvable",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Notification marquée comme lue",
      notification: presentNotification(notification, req.user),
    });
  } catch (error) {
    console.error("Mark read error:", error);
    return res.status(500).json({
      success: false,
      message: "Erreur lors de la mise à jour de la notification",
    });
  }
};

export const markAllNotificationsAsRead = async (req, res) => {
  try {
    const filter = await scopedFilter(req.user);
    filter.$and = [...(filter.$and || []), unreadCondition(req.user)];
    const result = await Notification.updateMany(filter, {
      $addToSet: { readBy: req.user._id },
    });

    return res.status(200).json({
      success: true,
      message: "Toutes les notifications ont été marquées comme lues",
      updatedCount: result.modifiedCount,
    });
  } catch (error) {
    console.error("Mark all read error:", error);
    return res.status(500).json({
      success: false,
      message: "Erreur lors de la mise à jour des notifications",
    });
  }
};

export const deleteNotification = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Identifiant invalide",
      });
    }

    const notification = await Notification.findOne(
      await scopedFilter(req.user, { _id: req.params.id })
    );

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: "Notification introuvable",
      });
    }

    const isPersonal = notification.recipient?.toString() === req.user._id.toString();
    if (isPersonal || ["admin", "manager"].includes(req.user.role)) {
      await Notification.deleteOne({ _id: notification._id, center: req.user.center });
    } else {
      // Teachers only hide center-wide notifications for themselves
      await Notification.updateOne(
        { _id: notification._id, center: req.user.center },
        { $addToSet: { hiddenFor: req.user._id } }
      );
    }

    return res.status(200).json({
      success: true,
      message: "Notification supprimée avec succès",
    });
  } catch (error) {
    console.error("Delete notification error:", error);
    return res.status(500).json({
      success: false,
      message: "Erreur lors de la suppression de la notification",
    });
  }
};
