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
    const owner = await verifyOwner(req);

    const { requestId, action } = req.body || {};

    if (
      typeof requestId !== "string" ||
      !/^[a-zA-Z0-9]{10,40}$/.test(requestId) ||
      !["approve", "reject"].includes(action)
    ) {
      return res.status(400).json({
        error: "Invalid review request"
      });
    }

    const requestRef = adminDb
      .collection("subscriptionRequests")
      .doc(requestId);

    const result = await adminDb.runTransaction(
      async (transaction) => {
        const requestSnapshot =
          await transaction.get(requestRef);

        if (!requestSnapshot.exists) {
          throw new Error("REQUEST_NOT_FOUND");
        }

        const request = requestSnapshot.data();

        if (request.status !== "pending") {
          throw new Error("REQUEST_ALREADY_REVIEWED");
        }

        if (action === "reject") {
          transaction.update(requestRef, {
            status: "rejected",
            reviewedAt: new Date(),
            reviewedBy: owner.uid
          });

          return {
            status: "rejected"
          };
        }

        if (
          typeof request.uid !== "string" ||
          !request.uid.trim() ||
          !Number.isSafeInteger(request.points) ||
          request.points < 0 ||
          !Number.isSafeInteger(request.durationDays) ||
          request.durationDays < 1 ||
          request.durationDays > 3650
        ) {
          throw new Error("INVALID_PLAN_DATA");
        }

        const userRef = adminDb
          .collection("users")
          .doc(request.uid);

        const ledgerRef = adminDb
          .collection("pointsLedger")
          .doc(`subscription_${requestId}`);

        const userSnapshot =
          await transaction.get(userRef);

        if (!userSnapshot.exists) {
          throw new Error("USER_NOT_FOUND");
        }

        const ledgerSnapshot =
          await transaction.get(ledgerRef);

        if (ledgerSnapshot.exists) {
          throw new Error("ALREADY_CREDITED");
        }

        const userData = userSnapshot.data();

        if (userData.status === "suspended") {
          throw new Error("USER_SUSPENDED");
        }

        const currentPoints = userData.points ?? 0;

        if (
          !Number.isSafeInteger(currentPoints) ||
          currentPoints < 0
        ) {
          throw new Error("INVALID_BALANCE");
        }

        const newBalance = currentPoints + request.points;

        if (!Number.isSafeInteger(newBalance)) {
          throw new Error("INVALID_BALANCE");
        }

        const now = new Date();

        const currentEnd = userData.subscription?.activeUntil;

        const currentEndDate = currentEnd?.toDate
          ? currentEnd.toDate()
          : currentEnd instanceof Date
            ? currentEnd
            : null;

        const startDate =
          currentEndDate &&
          Number.isFinite(currentEndDate.getTime()) &&
          currentEndDate > now
            ? currentEndDate
            : now;

        const activeUntil = new Date(
          startDate.getTime() +
          request.durationDays * 24 * 60 * 60 * 1000
        );

        transaction.update(userRef, {
          points: newBalance,
          subscription: {
            planId: request.planId,
            planName: request.planName,
            status: "active",
            activeUntil,
            updatedAt: now
          },
          updatedAt: now
        });

        transaction.create(ledgerRef, {
          uid: request.uid,
          type: "subscription_purchase",
          requestId,
          points: request.points,
          balanceAfter: newBalance,
          createdAt: now
        });

        transaction.update(requestRef, {
          status: "approved",
          reviewedAt: now,
          reviewedBy: owner.uid,
          activeUntil
        });

        return {
          status: "approved",
          pointsAdded: request.points,
          newBalance,
          activeUntil: activeUntil.toISOString()
        };
      }
    );

    return res.status(200).json({
      success: true,
      ...result
    });

  } catch (error) {
    console.error("Subscription review error:", error);

    const knownErrors = {
      REQUEST_NOT_FOUND: [404, "Subscription request not found"],
      REQUEST_ALREADY_REVIEWED: [409, "Request already reviewed"],
      USER_NOT_FOUND: [404, "User not found"],
      USER_SUSPENDED: [403, "User account is suspended"],
      ALREADY_CREDITED: [409, "Points already credited"],
      INVALID_PLAN_DATA: [400, "Invalid subscription data"],
      INVALID_BALANCE: [400, "Invalid points balance"]
    };

    const known = knownErrors[error.message];

    const status = known
      ? known[0]
      : error.message === "UNAUTHORIZED"
        ? 401
        : error.message === "FORBIDDEN"
          ? 403
          : 500;

    return res.status(status).json({
      error: known
        ? known[1]
        : "Unable to review subscription request"
    });
  }
}
