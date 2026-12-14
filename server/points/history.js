
import {
  adminDb,
  verifyUser
} from "../_lib/firebaseAdmin.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");

    return res.status(405).json({
      success: false,
      error: "Method not allowed"
    });
  }

  try {
    const user = await verifyUser(req);

    const snapshot = await adminDb
      .collection("pointsLedger")
      .where("uid", "==", user.uid)
      .orderBy("createdAt", "desc")
      .limit(50)
      .get();

    const transactions = snapshot.docs.map((doc) => {
      const data = doc.data();

      return {
        id: doc.id,
        type: data.type || "unknown",
        points: data.points || 0,
        balanceAfter: data.balanceAfter ?? null,
        createdAt:
          data.createdAt?.toDate?.().toISOString() || null
      };
    });

    return res.status(200).json({
      success: true,
      history: transactions,
      transactions
    });

  } catch (error) {
    console.error("Points history error:", error);

    const status =
      error.message === "UNAUTHORIZED" ? 401 : 500;

    return res.status(status).json({
      success: false,
      error: "Unable to load points history"
    });
  }
}
