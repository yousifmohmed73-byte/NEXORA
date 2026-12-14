import {
  adminDb,
  verifyOwner
} from "../_lib/firebaseAdmin.js";

const plansRef = adminDb
  .collection("settings")
  .doc("subscriptionPlans");

function validPlan(plan) {
  return (
    plan &&
    typeof plan.id === "string" &&
    /^[a-z0-9_-]{2,50}$/.test(plan.id) &&
    typeof plan.name === "string" &&
    plan.name.trim().length > 0 &&
    plan.name.length <= 80 &&
    typeof plan.description === "string" &&
    plan.description.length <= 500 &&
    Number.isSafeInteger(plan.price) &&
    plan.price >= 0 &&
    Number.isSafeInteger(plan.durationDays) &&
    plan.durationDays >= 1 &&
    plan.durationDays <= 3650 &&
    Number.isSafeInteger(plan.points) &&
    plan.points >= 0 &&
    typeof plan.enabled === "boolean"
  );
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  try {
    await verifyOwner(req);

    if (req.method === "GET") {
      const snapshot = await plansRef.get();

      return res.status(200).json({
        success: true,
        plans: snapshot.exists
          ? snapshot.data().items || []
          : []
      });
    }

    if (req.method === "PUT") {
      const { plans } = req.body || {};

      if (
        !Array.isArray(plans) ||
        plans.length > 50 ||
        !plans.every(validPlan)
      ) {
        return res.status(400).json({
          error: "Invalid subscription plans"
        });
      }

      const ids = plans.map((plan) => plan.id);

      if (new Set(ids).size !== ids.length) {
        return res.status(400).json({
          error: "Duplicate plan IDs"
        });
      }

      const cleanPlans = plans.map((plan) => ({
        id: plan.id,
        name: plan.name.trim(),
        description: plan.description.trim(),
        price: plan.price,
        durationDays: plan.durationDays,
        points: plan.points,
        enabled: plan.enabled
      }));

      await plansRef.set({
        items: cleanPlans,
        updatedAt: new Date()
      });

      return res.status(200).json({
        success: true,
        count: cleanPlans.length
      });
    }

    res.setHeader("Allow", "GET, PUT");

    return res.status(405).json({
      error: "Method not allowed"
    });
  } catch (error) {
    const status =
      error.message === "UNAUTHORIZED" ? 401 :
      error.message === "FORBIDDEN" ? 403 : 500;

    return res.status(status).json({
      error: "Unable to manage subscription plans"
    });
  }
}
