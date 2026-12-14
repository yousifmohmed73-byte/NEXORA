import {
  adminAuth,
  adminDb,
  verifyOwner
} from "../_lib/firebaseAdmin.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "PATCH") {
    res.setHeader("Allow", "PATCH");

    return res.status(405).json({
      success: false,
      error: "Method not allowed"
    });
  }

  try {
    await verifyOwner(req);

    const { uid, action } = req.body || {};

    if (
      typeof uid !== "string" ||
      uid.length < 10 ||
      uid.length > 128
    ) {
      return res.status(400).json({
        success: false,
        error: "Invalid user ID"
      });
    }

    if (!["suspend", "activate"].includes(action)) {
      return res.status(400).json({
        success: false,
        error: "Invalid action"
      });
    }

    const ownerUid = process.env.NEXORA_OWNER_UID;

    if (ownerUid && uid === ownerUid) {
      return res.status(403).json({
        success: false,
        error: "The owner account cannot be suspended."
      });
    }

    const userRef = adminDb
      .collection("users")
      .doc(uid);

    const profileSnapshot = await userRef.get();

    if (!profileSnapshot.exists) {
      return res.status(404).json({
        success: false,
        error: "User profile not found"
      });
    }

    const authUser = await adminAuth.getUser(uid);

    const shouldDisable = action === "suspend";

    await adminAuth.updateUser(uid, {
      disabled: shouldDisable
    });

    try {
      await userRef.update({
        status: shouldDisable ? "suspended" : "active",
        suspendedAt: shouldDisable ? new Date() : null,
        updatedAt: new Date()
      });
    } catch (databaseError) {
      try {
        await adminAuth.updateUser(uid, {
          disabled: authUser.disabled === true
        });
      } catch (rollbackError) {
        console.error(
          "User status rollback failed:",
          rollbackError
        );
      }

      throw databaseError;
    }

    return res.status(200).json({
      success: true,
      uid,
      status: shouldDisable ? "suspended" : "active",
      loginDisabled: shouldDisable
    });

  } catch (error) {
    console.error("User management error:", error);

    const status =
      error.message === "UNAUTHORIZED" ? 401 :
      error.message === "FORBIDDEN" ? 403 :
      error.code === "auth/user-not-found" ? 404 : 500;

    return res.status(status).json({
      success: false,
      error:
        status === 404
          ? "User not found"
          : "Unable to update user"
    });
  }
}
