import app from "../backend/src/server.js";
import { connectDB } from "../backend/src/config/db.js";

export default async function handler(req, res) {
  if (!process.env.JWT_SECRET) {
    console.error("JWT_SECRET must be configured");
    return res.status(500).json({ success: false, message: "Configuration serveur incomplète" });
  }
  try {
    await connectDB();
  } catch {
    return res.status(503).json({ success: false, message: "Base de données indisponible" });
  }
  return app(req, res);
}
