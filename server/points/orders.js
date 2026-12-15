import {
  adminDb,
  verifyOwner
} from "../_lib/firebaseAdmin.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({
      error: "Method not allowed"
    });
  }

  try {
    await verifyOwner(req);

    const snapshot = await adminDb
      .collection("purchaseRequests")
      .orderBy("createdAt", "desc")
      .limit(50)
      .get();

    const orders = snapshot.docs.map((doc) => {
      const data = doc.data();

      return {
        orderId: doc.id,
        uid: data.uid,
        email: data.email || "",
        packageId: data.packageId,
        points: data.points,
        amount: data.amount,
        currency: data.currency || "EGP",
        paymentReference: data.paymentReference || "",
        status: data.status,
        createdAt: data.createdAt?.toDate?.().toISOString() || null,
        reviewedAt: data.reviewedAt?.toDate?.().toISOString() || null
      };
    });

    return res.status(200).json({
      success: true,
      orders
    });

  } catch (error) {
    const status =
      error.message === "UNAUTHORIZED" ? 401 :
      error.message === "FORBIDDEN" ? 403 : 500;

    return res.status(status).json({
      error: "Unable to load purchase requests"
    });
  }
}
