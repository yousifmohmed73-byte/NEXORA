import { verifyOwner } from "../_lib/firebaseAdmin.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");

    return res.status(405).json({
      error: "Method not allowed"
    });
  }

  try {
    const owner = await verifyOwner(req);

    return res.status(200).json({
      success: true,
      isOwner: true,
      uid: owner.uid
    });
  } catch (error) {
    const status =
      error.message === "UNAUTHORIZED" ? 401 :
      error.message === "FORBIDDEN" ? 403 :
      500;

    return res.status(status).json({
      success: false,
      isOwner: false,
      error:
        status === 403
          ? "OWNER_ACCESS_REQUIRED"
          : "Unable to verify owner"
    });
  }
}
