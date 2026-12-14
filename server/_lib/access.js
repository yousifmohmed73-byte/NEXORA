
import {
  adminDb,
  verifyUser
} from "./firebaseAdmin.js";

export async function checkPlatformAccess(
  req,
  res,
  options = {}
) {
  try {
    const user = await verifyUser(req);

    const ownerUid = process.env.NEXORA_OWNER_UID;
    const isOwner = Boolean(
      ownerUid && user.uid === ownerUid
    );

    const settingsSnapshot = await adminDb
      .collection("settings")
      .doc("platform")
      .get();

    const settings = settingsSnapshot.exists
      ? settingsSnapshot.data()
      : {};

    if (
      settings.maintenanceMode === true &&
      !isOwner
    ) {
      res.status(503).json({
        error: "SITE_MAINTENANCE",
        message:
          settings.maintenanceMessage ||
          "NEXORA is under maintenance."
      });

      return false;
    }

    if (
      options.requireAI === true &&
      settings.aiEnabled === false
    ) {
      res.status(503).json({
        error: "AI_DISABLED",
        message: "AI services are temporarily disabled."
      });

      return false;
    }

    if (!isOwner) {
      const userSnapshot = await adminDb
        .collection("users")
        .doc(user.uid)
        .get();

      if (!userSnapshot.exists) {
        res.status(403).json({
          error: "ACCOUNT_PROFILE_MISSING",
          message:
            "Your account profile could not be verified."
        });

        return false;
      }

      const profile = userSnapshot.data();

      if (profile.status === "suspended") {
        res.status(403).json({
          error: "ACCOUNT_SUSPENDED",
          message: "Your account has been suspended."
        });

        return false;
      }
    }

    return true;

  } catch (error) {
    const unauthorized =
      error.message === "UNAUTHORIZED" ||
      error.code === "auth/argument-error" ||
      error.code === "auth/id-token-expired" ||
      error.code === "auth/invalid-id-token";

    res.status(unauthorized ? 401 : 500).json({
      error: unauthorized
        ? "UNAUTHORIZED"
        : "Unable to verify platform access"
    });

    return false;
  }
}
