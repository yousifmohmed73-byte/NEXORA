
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

    const userSnapshot = await adminDb
      .collection("users")
      .doc(user.uid)
      .get();

    if (!userSnapshot.exists) {
      return res.status(404).json({
        error: "Profile not found"
      });
    }

    const points = userSnapshot.data().points ?? 0;

    if (!Number.isSafeInteger(points) || points < 0) {
      return res.status(500).json({
        error: "Invalid points balance"
      });
    }

    return res.status(200).json({
      success: true,
      points
    });

  } catch (error) {
    console.error("Points balance error:", error);

    return res.status(500).json({
      error: "Unable to load points balance"
    });
  }
}
