import {
  adminDb,
  verifyUser
} from "../_lib/firebaseAdmin.js";

import {
  checkPlatformAccess
} from "../_lib/access.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");

    return res.status(405).json({
      error: "Method not allowed"
    });
  }

  const allowed = await checkPlatformAccess(req, res);

  if (!allowed) return;

  try {
    const user = await verifyUser(req);

    const {
      planId,
      paymentReference
    } = req.body || {};

    if (
      typeof planId !== "string" ||
      !/^[a-z0-9_-]{2,50}$/.test(planId) ||
      typeof paymentReference !== "string" ||
      paymentReference.trim().length < 3 ||
      paymentReference.trim().length > 150
    ) {
      return res.status(400).json({
        error: "Invalid subscription request"
      });
    }

    const planSnapshot = await adminDb
      .collection("settings")
      .doc("subscriptionPlans")
      .get();

    const plans = planSnapshot.exists
      ? planSnapshot.data().items || []
      : [];

    const plan = plans.find(
      (item) =>
        item.id === planId &&
        item.enabled === true
    );

    if (!plan) {
      return res.status(404).json({
        error: "Subscription plan not found"
      });
    }

    const requestRef = adminDb
      .collection("subscriptionRequests")
      .doc();

    await requestRef.create({
      uid: user.uid,
      email: user.email || "",
      planId: plan.id,
      planName: plan.name,
      price: plan.price,
      durationDays: plan.durationDays,
      points: plan.points,
      paymentReference: paymentReference.trim(),
      status: "pending",
      createdAt: new Date()
    });

    return res.status(201).json({
      success: true,
      requestId: requestRef.id,
      status: "pending",
      message: "Subscription request submitted"
    });

  } catch (error) {
    console.error("Subscription request error:", error);

    const code = error.code || "";
    const message = error.message || "";

    let status = 500;
    let errorMessage = "Unable to submit subscription request";

    if (
      message === "UNAUTHORIZED" ||
      code === "auth/argument-error" ||
      code === "auth/id-token-expired" ||
      code === "auth/invalid-id-token" ||
      code === "auth/id-token-revoked"
    ) {
      status = 401;
      errorMessage = "Unauthorized";
    } else if (
      message === "FORBIDDEN" ||
      message === "ACCOUNT_SUSPENDED" ||
      code === "auth/user-disabled"
    ) {
      status = 403;
      errorMessage = "Access denied";
    } else if (message === "PLAN_NOT_FOUND") {
      status = 404;
      errorMessage = "Subscription plan not found";
    } else if (message === "INVALID_SUBSCRIPTION_REQUEST") {
      status = 400;
      errorMessage = "Invalid subscription request";
    }

    return res.status(status).json({
      error: errorMessage
    });
  }
}
