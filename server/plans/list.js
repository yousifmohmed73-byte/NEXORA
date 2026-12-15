import { adminDb } from "../_lib/firebaseAdmin.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");

    return res.status(405).json({
      error: "Method not allowed"
    });
  }

  try {
    const snapshot = await adminDb
      .collection("settings")
      .doc("subscriptionPlans")
      .get();

    const plans = snapshot.exists
      ? snapshot.data().items || []
      : [];

    const availablePlans = plans
      .filter((plan) => plan.enabled === true)
      .map((plan) => ({
        id: plan.id,
        name: plan.name,
        description: plan.description,
        price: plan.price,
        durationDays: plan.durationDays,
        points: plan.points
      }));

    return res.status(200).json({
      success: true,
      plans: availablePlans
    });

  } catch (error) {
    console.error("Plans list error:", error);

    return res.status(500).json({
      error: "Unable to load subscription plans"
    });
  }
}
