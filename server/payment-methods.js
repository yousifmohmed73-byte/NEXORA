import { adminDb } from "./_lib/firebaseAdmin.js";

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
      .doc("payment")
      .get();

    const settings = snapshot.exists
      ? snapshot.data()
      : {};

    const methods = Array.isArray(settings.methods)
      ? settings.methods
          .filter((method) => method.enabled === true)
          .map((method) => ({
            id: method.id,
            name: method.name,
            accountName: method.accountName,
            accountNumber: method.accountNumber,
            instructions: method.instructions
          }))
      : [];

    return res.status(200).json({
      success: true,
      methods
    });

  } catch (error) {
    console.error("Payment methods error:", error);

    return res.status(500).json({
      error: "Unable to load payment methods"
    });
  }
}
