import jwt from "jsonwebtoken";
import User from "../models/User.js";
import Center from "../models/Center.js";

export const isSuperAdmin = (user) =>
  user?.role === "admin" && !!process.env.SUPER_ADMIN_USER_ID &&
  user._id.toString() === process.env.SUPER_ADMIN_USER_ID;

const SUPER_ADMIN_PATHS = /^\/api\/(auth\/(me|password|profile|centers)|centers(?!\/me))(\/|\?|$)/;

export const requireSuperAdmin = (req, res, next) => {
  if (!isSuperAdmin(req.user)) {
    return res.status(403).json({ success: false, message: "Accès réservé au super administrateur." });
  }
  next();
};

export const protect = async (req, res, next) => {
  try {
    let token;

    if (
      req.headers.authorization &&
      req.headers.authorization.startsWith("Bearer ")
    ) {
      token = req.headers.authorization.split(" ")[1];
    } else if (req.query && req.query.token) {
      token = req.query.token;
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Accès refusé. Token d'authentification manquant.",
      });
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      console.error("JWT_SECRET is not configured");
      return res.status(500).json({
        success: false,
        message: "Erreur de configuration de l'authentification.",
      });
    }
    let decoded;
    try {
      decoded = jwt.verify(token, secret);
    } catch (err) {
      return res.status(401).json({
        success: false,
        message: "Token invalide ou expiré.",
      });
    }

    const user = await User.findById(decoded.id);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Utilisateur introuvable.",
      });
    }

    // 401 makes the client end the session; the login form then explains why
    if (user.status === "inactive") {
      return res.status(401).json({
        success: false,
        message: "Votre compte est désactivé. Veuillez contacter votre administrateur.",
      });
    }

    if (!user.center) {
      // The platform owner has no center and may only reach platform-level routes
      if (isSuperAdmin(user) && SUPER_ADMIN_PATHS.test(req.originalUrl || "")) {
        req.user = user;
        req.center = null;
        return next();
      }
      return res.status(403).json({
        success: false,
        message: "Centre associé introuvable.",
      });
    }

    const center = await Center.findById(user.center);
    if (!center) {
      return res.status(403).json({
        success: false,
        message: "Centre associé introuvable.",
      });
    }
    if (center.status === "inactive") {
      return res.status(401).json({
        success: false,
        message: "L'accès à ce centre a été suspendu.",
      });
    }
    req.center = center;

    req.user = user;
    next();
  } catch (error) {
    console.error("Auth middleware error:", error);
    return res.status(500).json({
      success: false,
      message: "Erreur d'authentification interne.",
    });
  }
};
