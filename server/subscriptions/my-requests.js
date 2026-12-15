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
      .collection("subscriptionRequests")
      .where("uid", "==", user.uid)
      .limit(50)
      .get();

    const requests = snapshot.docs
      .map((doc) => {
        const data = doc.data();

        return {
          id: doc.id,
          planName: data.planName || "",
          price: data.price,
          durationDays: data.durationDays,
          points: data.points,
          status: data.status,
          createdAt:
            data.createdAt?.toDate?.().toISOString() || null,
          reviewedAt:
            data.reviewedAt?.toDate?.().toISOString() || null
        };
      })
      .sort((a, b) => {
        return new Date(b.createdAt || 0) -
          new Date(a.createdAt || 0);
      });

    return res.status(200).json({
      success: true,
      count: requests.length,
      requests
    });

  } catch (error) {
    console.error("My subscription requests error:", error);

    return res.status(500).json({
      error: "Unable to load your requests"
    });
  }
}
