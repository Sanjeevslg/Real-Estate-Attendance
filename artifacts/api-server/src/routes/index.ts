import { Router, type IRouter } from "express";
import healthRouter from "./health.js";
import authRouter from "./auth.js";
import checkinsRouter from "./checkins.js";
import adminRouter from "./admin.js";
import settingsRouter from "./settings.js";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/auth", authRouter);
router.use("/checkins", checkinsRouter);
router.use("/admin", adminRouter);
router.use("/settings", settingsRouter);

export default router;
