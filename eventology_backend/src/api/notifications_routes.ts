import { Router, Request, Response } from "express";
import { verifyFirebaseToken } from "../middleware/auth";
import { NotificationDeliveryService } from "../services/notification_delivery_service";

export const notificationsRouter = Router();

notificationsRouter.use(verifyFirebaseToken);

notificationsRouter.get("/delivery-status", (_req: Request, res: Response) => {
  res.json({ success: true, ...NotificationDeliveryService.status() });
});

notificationsRouter.post("/device-token", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const { token, platform } = req.body ?? {};
    const saved = await NotificationDeliveryService.registerDeviceToken(
      user.uid,
      String(token || ""),
      String(platform || "unknown")
    );
    res.status(201).json({ success: true, ...saved });
  } catch (err: any) {
    const status = typeof err?.status === "number" ? err.status : 500;
    res.status(status).json({ error: err?.message || "Could not register device token." });
  }
});

notificationsRouter.delete("/device-token", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const removed = await NotificationDeliveryService.removeDeviceToken(
      user.uid,
      String(req.body?.token || "")
    );
    res.json({ success: true, removed });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || "Could not remove device token." });
  }
});
