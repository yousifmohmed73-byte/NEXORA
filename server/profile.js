
import {
  adminDb,
  verifyUser
} from "./_lib/firebaseAdmin.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "GET" && req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({
      success: false,
      error: "Method not allowed"
    });
  }

  try {
    const user = await verifyUser(req);

    const userRef = adminDb
      .collection("users")
      .doc(user.uid);

    if (req.method === "POST") {
      await adminDb.runTransaction(async (transaction) => {
        const snapshot = await transaction.get(userRef);

        if (!snapshot.exists) {
          transaction.create(userRef, {
            uid: user.uid,
            email: user.email || "",
            points: 0,
            status: "active",
            createdAt: new Date()
          });
          return;
        }

        if (snapshot.data().status === "suspended") {
          throw new Error("ACCOUNT_SUSPENDED");
        }
      });
    }

    const snapshot = await userRef.get();

    if (!snapshot.exists) {
      return res.status(404).json({
        success: false,
        error: "Profile not found"
      });
    }

    if (snapshot.data().status === "suspended") {
      return res.status(403).json({
        success: false,
        error: "ACCOUNT_SUSPENDED"
      });
    }

    return res.status(200).json({
      success: true,
      profile: snapshot.data()
    });

  } catch (error) {
    console.error("Profile API error:", error);

    const status =
      error.message === "UNAUTHORIZED" ||
      error.code === "auth/id-token-expired" ||
      error.code === "auth/invalid-id-token"
        ? 401
        : error.message === "ACCOUNT_SUSPENDED"
          ? 403
          : 500;

    return res.status(status).json({
      success: false,
      error:
        status === 401
          ? "Unauthorized"
          : status === 403
            ? "ACCOUNT_SUSPENDED"
            : "Unable to load or create user profile"
    });
  }
}
