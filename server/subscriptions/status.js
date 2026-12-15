import {
  adminDb,
  verifyUser
} from "../_lib/firebaseAdmin.js";

import {
  checkPlatformAccess
} from "../_lib/access.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");

    return res.status(405).json({
      error: "Method not allowed"
    });
  }

  const allowed = await checkPlatformAccess(req, res);

  if (!allowed) return;

  try {
    const user = await verifyUser(req);

    const snapshot = await adminDb
      .collection("users")
      .doc(user.uid)
      .get();

    if (!snapshot.exists) {
      return res.status(404).json({
        error: "Profile not found"
      });
    }

    const subscription =
      snapshot.data().subscription || {};

    const activeUntil = subscription.activeUntil?.toDate
      ? subscription.activeUntil.toDate()
      : subscription.activeUntil
        ? new Date(subscription.activeUntil)
        : null;

    const isActive =
      subscription.status === "active" &&
      activeUntil instanceof Date &&
      !Number.isNaN(activeUntil.getTime()) &&
      activeUntil.getTime() > Date.now();

    return res.status(200).json({
      success: true,
      subscription: {
        planId: subscription.planId || null,
        planName: subscription.planName || null,
        status: isActive ? "active" : "inactive",
        activeUntil: activeUntil
          ? activeUntil.toISOString()
          : null,
        remainingDays: isActive
          ? Math.ceil(
              (activeUntil.getTime() - Date.now()) /
              (24 * 60 * 60 * 1000)
            )
          : 0
      }
    });

  } catch (error) {
    console.error("Subscription status error:", error);

    return res.status(500).json({
      error: "Unable to load subscription status"
    });
  }
}
