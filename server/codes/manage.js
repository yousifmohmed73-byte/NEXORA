import {
  adminDb,
  verifyOwner
} from "../_lib/firebaseAdmin.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "PATCH") {
    res.setHeader("Allow", "PATCH");

    return res.status(405).json({
      error: "Method not allowed"
    });
  }

  try {
    await verifyOwner(req);

    const { codeId, action } = req.body || {};

    if (
      typeof codeId !== "string" ||
      !/^[a-f0-9]{64}$/i.test(codeId)
    ) {
      return res.status(400).json({
        error: "Invalid code ID"
      });
    }

    if (!["enable", "disable", "revoke"].includes(action)) {
      return res.status(400).json({
        error: "Invalid action"
      });
    }

    const codeRef = adminDb
      .collection("activationCodes")
      .doc(codeId);

    const snapshot = await codeRef.get();

    if (!snapshot.exists) {
      return res.status(404).json({
        error: "Code not found"
      });
    }

    const data = snapshot.data();

    if (data.revoked === true) {
      return res.status(400).json({
        error: "This code has been permanently revoked"
      });
    }

    if (action === "revoke") {
      await codeRef.update({
        enabled: false,
        revoked: true,
        revokedAt: new Date()
      });
    }

    if (action === "disable") {
      await codeRef.update({
        enabled: false
      });
    }

    if (action === "enable") {
      await codeRef.update({
        enabled: true
      });
    }

    return res.status(200).json({
      success: true,
      message:
        action === "enable"
          ? "Code enabled"
          : action === "disable"
            ? "Code disabled"
            : "Code permanently revoked"
    });

  } catch (error) {
    const status =
      error.message === "UNAUTHORIZED" ? 401 :
      error.message === "FORBIDDEN" ? 403 : 500;

    return res.status(status).json({
      error: "Unable to manage this code"
    });
  }
}
