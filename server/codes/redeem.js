import { createHash } from "node:crypto";

import {
  adminDb,
  verifyUser
} from "../_lib/firebaseAdmin.js";

import {
  checkPlatformAccess
} from "../_lib/access.js";

function hashCode(code) {
  return createHash("sha256")
    .update(code.trim().toUpperCase())
    .digest("hex");
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({
      error: "Method not allowed"
    });
  }

  const allowed = await checkPlatformAccess(req, res);
  if (!allowed) return;

  try {
    const user = await verifyUser(req);
    const { code } = req.body || {};

    if (
      typeof code !== "string" ||
      code.trim().length < 10 ||
      code.trim().length > 60
    ) {
      return res.status(400).json({
        error: "Invalid activation code"
      });
    }

    const codeHash = hashCode(code);

    const codeRef = adminDb
      .collection("activationCodes")
      .doc(codeHash);

    const userRef = adminDb
      .collection("users")
      .doc(user.uid);

    const ledgerRef = adminDb
      .collection("pointsLedger")
      .doc(`code_${codeHash}_${user.uid}`);

    const result = await adminDb.runTransaction(
      async (transaction) => {
        const codeSnapshot = await transaction.get(codeRef);
        const userSnapshot = await transaction.get(userRef);
        const ledgerSnapshot = await transaction.get(ledgerRef);

        if (!codeSnapshot.exists) {
          throw new Error("INVALID_CODE");
        }

        if (!userSnapshot.exists) {
          throw new Error("PROFILE_NOT_FOUND");
        }

        if (ledgerSnapshot.exists) {
          throw new Error("CODE_ALREADY_USED");
        }

        const codeData = codeSnapshot.data();

        if (
          codeData.enabled !== true ||
          codeData.revoked === true
        ) {
          throw new Error("CODE_DISABLED");
        }

        if (
          codeData.expiresAt &&
          codeData.expiresAt.toMillis() <= Date.now()
        ) {
          throw new Error("CODE_EXPIRED");
        }

        if (
          !Number.isSafeInteger(codeData.points) ||
          codeData.points <= 0 ||
          !Number.isSafeInteger(codeData.uses) ||
          !Number.isSafeInteger(codeData.maxUses) ||
          codeData.maxUses < 1 ||
          codeData.uses >= codeData.maxUses
        ) {
          throw new Error("CODE_UNAVAILABLE");
        }

        const profile = userSnapshot.data();

        if (profile.status === "suspended") {
          throw new Error("ACCOUNT_SUSPENDED");
        }

        const currentPoints = profile.points ?? 0;
        const newBalance = currentPoints + codeData.points;

        if (
          !Number.isSafeInteger(currentPoints) ||
          currentPoints < 0 ||
          !Number.isSafeInteger(newBalance)
        ) {
          throw new Error("INVALID_BALANCE");
        }

        transaction.update(userRef, {
          points: newBalance,
          updatedAt: new Date()
        });

        transaction.update(codeRef, {
          uses: codeData.uses + 1
        });

        transaction.create(ledgerRef, {
          uid: user.uid,
          type: "activation_code",
          codeId: codeHash,
          points: codeData.points,
          balanceAfter: newBalance,
          createdAt: new Date()
        });

        return {
          pointsAdded: codeData.points,
          newBalance
        };
      }
    );

    return res.status(200).json({
      success: true,
      ...result,
      message: "Code activated successfully"
    });

  } catch (error) {
    const errors = {
      INVALID_CODE: [404, "الكود غير صحيح."],
      PROFILE_NOT_FOUND: [404, "حساب المستخدم غير جاهز."],
      CODE_ALREADY_USED: [409, "استخدمت هذا الكود من قبل."],
      CODE_DISABLED: [400, "هذا الكود موقوف."],
      CODE_EXPIRED: [400, "انتهت صلاحية الكود."],
      CODE_UNAVAILABLE: [400, "انتهى عدد مرات استخدام الكود."],
      INVALID_BALANCE: [400, "تعذر تحديث الرصيد."],
      ACCOUNT_SUSPENDED: [403, "حسابك موقوف."]
    };

    const known = errors[error.message];

    return res.status(known ? known[0] : 500).json({
      error: known
        ? known[1]
        : "تعذر تفعيل الكود حاليًا."
    });
  }
}
