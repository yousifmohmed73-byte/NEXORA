import {
  adminDb,
  verifyOwner
} from "../_lib/firebaseAdmin.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  try {
    const owner = await verifyOwner(req);

    if (req.method === "POST") {
      const {
        action,
        targetId = "",
        details = ""
      } = req.body || {};

      if (
        typeof action !== "string" ||
        action.trim().length < 2 ||
        action.length > 100 ||
        typeof targetId !== "string" ||
        targetId.length > 128 ||
        typeof details !== "string" ||
        details.length > 500
      ) {
        return res.status(400).json({
          error: "Invalid audit entry"
        });
      }

      const entry = await adminDb
        .collection("adminAudit")
        .add({
          ownerUid: owner.uid,
          action: action.trim(),
          targetId,
          details: details.trim(),
          createdAt: new Date()
        });

      return res.status(201).json({
        success: true,
        id: entry.id
      });
    }

    if (req.method === "GET") {
      const snapshot = await adminDb
        .collection("adminAudit")
        .orderBy("createdAt", "desc")
        .limit(100)
        .get();

      const logs = snapshot.docs.map((doc) => {
        const data = doc.data();

        return {
          id: doc.id,
          ownerUid: data.ownerUid,
          action: data.action,
          targetId: data.targetId,
          details: data.details,
          createdAt:
            data.createdAt?.toDate?.().toISOString() || null
        };
      });

      return res.status(200).json({
        success: true,
        logs
      });
    }

    res.setHeader("Allow", "GET, POST");

    return res.status(405).json({
      error: "Method not allowed"
    });

  } catch (error) {
    const status =
      error.message === "UNAUTHORIZED" ? 401 :
      error.message === "FORBIDDEN" ? 403 : 500;

    return res.status(status).json({
      error: "Unable to access audit log"
    });
  }
}
