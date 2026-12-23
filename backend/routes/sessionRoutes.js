import { Router } from "express";
import { requireAuth, allowRoles } from "../middleware/auth.js";
import { createSession, joinSession, sessionDetails, getResults } from "../controllers/sessionController.js";
const router = Router();
router.post("/", requireAuth, allowRoles("teacher"), createSession);
router.post("/join", (req, res, next) => joinSession(req, res).catch(next));
router.get("/:id", requireAuth, allowRoles("teacher", "admin"), sessionDetails);
router.get("/:sessionId/results", requireAuth, allowRoles("teacher", "admin"), getResults);
export default router;
