import {
  adminDb,
  verifyOwner
} from "../_lib/firebaseAdmin.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({
      error: "Method not allowed"
    });
  }

  try {
    await verifyOwner(req);

    const { uid, points, reason } = req.body || {};

    if (
      typeof uid !== "string" ||
      uid.length < 10 ||
      uid.length > 128 ||
      !Number.isSafeInteger(points) ||
      points === 0 ||
      Math.abs(points) > 10000000 ||
      typeof reason !== "string" ||
      reason.trim().length < 3 ||
      reason.trim().length > 200
    ) {
      return res.status(400).json({
        error: "Invalid adjustment data"
      });
    }

    const userRef = adminDb
      .collection("users")
      .doc(uid);

    const ledgerRef = adminDb
      .collection("pointsLedger")
      .doc();

    const result = await adminDb.runTransaction(
      async (transaction) => {
        const snapshot = await transaction.get(userRef);

        if (!snapshot.exists) {
          throw new Error("USER_NOT_FOUND");
        }

        const currentPoints = snapshot.data().points ?? 0;

        if (
          !Number.isSafeInteger(currentPoints) ||
          currentPoints < 0
        ) {
          throw new Error("INVALID_BALANCE");
        }

        const newBalance = currentPoints + points;

        if (
          newBalance < 0 ||
          !Number.isSafeInteger(newBalance)
        ) {
          throw new Error("INSUFFICIENT_POINTS");
        }

        transaction.update(userRef, {
          points: newBalance,
          updatedAt: new Date()
        });

        transaction.create(ledgerRef, {
          uid,
          type: "admin_adjustment",
          points,
          balanceAfter: newBalance,
          reason: reason.trim(),
          createdAt: new Date()
        });

        return newBalance;
      }
    );

    return res.status(200).json({
      success: true,
      newBalance: result
    });

  } catch (error) {
    const status =
      error.message === "UNAUTHORIZED" ? 401 :
      error.message === "FORBIDDEN" ? 403 :
      error.message === "USER_NOT_FOUND" ? 404 :
      error.message === "INSUFFICIENT_POINTS" ? 400 : 500;

    return res.status(status).json({
      error:
        error.message === "USER_NOT_FOUND"
          ? "User not found"
          : error.message === "INSUFFICIENT_POINTS"
            ? "Insufficient points"
            : "Unable to adjust points"
    });
  }
}
