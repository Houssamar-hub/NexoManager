import express from "express";
import {
  getMyCenter,
  updateMyCenter,
  listCenters,
  updateCenterStatus,
  getPlatformOverview,
  getCenterDetail,
} from "../controllers/centerController.js";
import { protect, requireSuperAdmin } from "../middleware/authMiddleware.js";
import { authorize } from "../middleware/roleMiddleware.js";
import { validateBody } from "../middleware/validate.js";
import { updateCenterSchema } from "../validators/schemas.js";

const router = express.Router();

router.use(protect);

router.get("/", requireSuperAdmin, listCenters);
router.get("/overview", requireSuperAdmin, getPlatformOverview);
router.patch("/:id/status", requireSuperAdmin, updateCenterStatus);
router.get("/me", getMyCenter);
router.patch("/me", authorize("admin", "manager"), validateBody(updateCenterSchema), updateMyCenter);
router.put("/me", authorize("admin", "manager"), validateBody(updateCenterSchema), updateMyCenter);
router.get("/:id", requireSuperAdmin, getCenterDetail);

export default router;
