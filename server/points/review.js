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

    const { orderId, decision } = req.body || {};

    if (
      typeof orderId !== "string" ||
      !/^[a-zA-Z0-9]{10,40}$/.test(orderId) ||
      !["approve", "reject"].includes(decision)
    ) {
      return res.status(400).json({
        error: "Invalid request"
      });
    }

    const orderRef = adminDb
      .collection("purchaseRequests")
      .doc(orderId);

    const result = await adminDb.runTransaction(
      async (transaction) => {
        const orderSnapshot = await transaction.get(orderRef);

        if (!orderSnapshot.exists) {
          throw new Error("ORDER_NOT_FOUND");
        }

        const order = orderSnapshot.data();

        if (order.status !== "pending") {
          throw new Error("ORDER_ALREADY_REVIEWED");
        }

        if (decision === "reject") {
          transaction.update(orderRef, {
            status: "rejected",
            reviewedAt: new Date()
          });

          return {
            status: "rejected"
          };
        }

        const points = order.points;

        if (
          !Number.isSafeInteger(points) ||
          points <= 0 ||
          typeof order.uid !== "string"
        ) {
          throw new Error("INVALID_ORDER_DATA");
        }

        const userRef = adminDb
          .collection("users")
          .doc(order.uid);

        const ledgerRef = adminDb
          .collection("pointsLedger")
          .doc(`purchase_${orderId}`);

        const userSnapshot = await transaction.get(userRef);
        const ledgerSnapshot = await transaction.get(ledgerRef);

        if (!userSnapshot.exists) {
          throw new Error("USER_NOT_FOUND");
        }

        if (ledgerSnapshot.exists) {
          throw new Error("DUPLICATE_CREDIT");
        }

        const currentPoints =
          userSnapshot.data().points ?? 0;

        if (
          !Number.isSafeInteger(currentPoints) ||
          currentPoints < 0 ||
          !Number.isSafeInteger(currentPoints + points)
        ) {
          throw new Error("INVALID_USER_BALANCE");
        }

        transaction.update(userRef, {
          points: currentPoints + points
        });

        transaction.update(orderRef, {
          status: "approved",
          reviewedAt: new Date(),
          creditedAt: new Date()
        });

        transaction.create(ledgerRef, {
          uid: order.uid,
          orderId,
          type: "purchase",
          points,
          balanceAfter: currentPoints + points,
          createdAt: new Date()
        });

        return {
          status: "approved",
          pointsAdded: points,
          newBalance: currentPoints + points
        };
      }
    );

    return res.status(200).json({
      success: true,
      ...result
    });

  } catch (error) {
    const knownErrors = {
      UNAUTHORIZED: 401,
      FORBIDDEN: 403,
      ORDER_NOT_FOUND: 404,
      ORDER_ALREADY_REVIEWED: 409,
      DUPLICATE_CREDIT: 409,
      USER_NOT_FOUND: 404,
      INVALID_ORDER_DATA: 400,
      INVALID_USER_BALANCE: 400
    };

    const status = knownErrors[error.message] || 500;

    return res.status(status).json({
      error: status === 500
        ? "Unable to review purchase request"
        : error.message
    });
  }
}
