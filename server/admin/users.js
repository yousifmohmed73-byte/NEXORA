import {
  adminDb,
  verifyOwner
} from "../_lib/firebaseAdmin.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");

    return res.status(405).json({
      error: "Method not allowed"
    });
  }

  try {
    await verifyOwner(req);

    const snapshot = await adminDb
      .collection("users")
      .orderBy("createdAt", "desc")
      .limit(100)
      .get();

    const users = snapshot.docs.map((doc) => {
      const data = doc.data();

      return {
        uid: doc.id,
        email: data.email || "",
        points: data.points || 0,
        status: data.status || "active",
        createdAt:
          data.createdAt?.toDate?.().toISOString() || null
      };
    });

    return res.status(200).json({
      success: true,
      count: users.length,
      users
    });

  } catch (error) {
    const status =
      error.message === "UNAUTHORIZED" ? 401 :
      error.message === "FORBIDDEN" ? 403 : 500;

    return res.status(status).json({
      error: "Unable to load users"
    });
  }
}
