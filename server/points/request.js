import { adminDb, verifyUser } from "../_lib/firebaseAdmin.js";
import { checkPlatformAccess } from "../_lib/access.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const allowed = await checkPlatformAccess(req, res);
  if (!allowed) return;

  try {
    const user = await verifyUser(req);
    const { packageId, paymentReference } = req.body || {};

    if (
      typeof packageId !== "string" ||
      packageId.length < 1 ||
      packageId.length > 100
    ) {
      return res.status(400).json({ error: "Invalid package" });
    }

    if (
      typeof paymentReference !== "string" ||
      paymentReference.trim().length < 3 ||
      paymentReference.trim().length > 200
    ) {
      return res.status(400).json({
        error: "Payment reference is required"
      });
    }

    const settings = await adminDb
      .collection("settings")
      .doc("pointsPackages")
      .get();

    if (!settings.exists) {
      return res.status(503).json({
        error: "Points packages are not configured yet"
      });
    }

    const packages = settings.data().packages || [];

    const selectedPackage = packages.find(
      (item) => item.id === packageId && item.enabled === true
    );

    if (!selectedPackage) {
      return res.status(400).json({
        error: "Package is unavailable"
      });
    }

    const points = Number(selectedPackage.points);
    const amount = Number(selectedPackage.price);

    if (
      !Number.isSafeInteger(points) ||
      points <= 0 ||
      !Number.isSafeInteger(amount) ||
      amount <= 0
    ) {
      return res.status(400).json({
        error: "Invalid package configuration"
      });
    }

    const orderRef = adminDb
      .collection("purchaseRequests")
      .doc();

    await orderRef.create({
      orderId: orderRef.id,
      uid: user.uid,
      email: user.email || "",
      packageId,
      points,
      amount,
      currency: "EGP",
      paymentReference: paymentReference.trim(),
      status: "pending",
      createdAt: new Date()
    });

    return res.status(201).json({
      success: true,
      orderId: orderRef.id,
      status: "pending",
      message: "Purchase request submitted"
    });
  } catch (error) {
    console.error("Points request error:", error);

    const status =
      error.message === "UNAUTHORIZED" ? 401 :
      error.message === "FORBIDDEN" ? 403 : 500;

    return res.status(status).json({
      error: "Unable to submit purchase request"
    });
  }
}
