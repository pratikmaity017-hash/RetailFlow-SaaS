import { Router } from "express";
import { getPublicSubscriptionPlansController } from "../controllers/public-subscription-plan.controller.js";

const router = Router();

router.get("/", getPublicSubscriptionPlansController);

export default router;
