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
      .collection("subscriptionRequests")
      .orderBy("createdAt", "desc")
      .limit(100)
      .get();

    const requests = snapshot.docs.map((doc) => {
      const data = doc.data();

      return {
        id: doc.id,
        uid: data.uid,
        email: data.email || "",
        planId: data.planId,
        planName: data.planName,
        price: data.price,
        durationDays: data.durationDays,
        points: data.points,
        paymentReference: data.paymentReference,
        status: data.status,
        createdAt:
          data.createdAt?.toDate?.().toISOString() || null
      };
    });

    return res.status(200).json({
      success: true,
      count: requests.length,
      requests
    });

  } catch (error) {
    const status =
      error.message === "UNAUTHORIZED" ? 401 :
      error.message === "FORBIDDEN" ? 403 : 500;

    return res.status(status).json({
      error: "Unable to load subscription requests"
    });
  }
}
