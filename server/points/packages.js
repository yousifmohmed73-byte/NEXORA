import {
  adminDb,
  verifyOwner
} from "../_lib/firebaseAdmin.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  const settingsRef = adminDb
    .collection("settings")
    .doc("pointsPackages");

  try {
    if (req.method === "GET") {
      let isOwner = false;

      try {
        await verifyOwner(req);
        isOwner = true;
      } catch (error) {
        if (
          error.message !== "UNAUTHORIZED" &&
          error.message !== "FORBIDDEN"
        ) {
          throw error;
        }
      }

      const snapshot = await settingsRef.get();

      const packages = snapshot.exists
        ? snapshot.data().packages || []
        : [];

      return res.status(200).json({
        success: true,
        packages: isOwner
          ? packages
          : packages.filter((item) => item.enabled === true)
      });
    }

    if (req.method === "PUT") {
      await verifyOwner(req);

      const { packages } = req.body || {};

      if (
        !Array.isArray(packages) ||
        packages.length > 30
      ) {
        return res.status(400).json({
          error: "Invalid packages list"
        });
      }

      const ids = new Set();

      for (const item of packages) {
        if (
          !item ||
          typeof item.id !== "string" ||
          !/^[a-zA-Z0-9_-]{1,50}$/.test(item.id) ||
          ids.has(item.id) ||
          typeof item.name !== "string" ||
          item.name.trim().length < 1 ||
          item.name.length > 80 ||
          !Number.isSafeInteger(item.points) ||
          item.points < 1 ||
          item.points > 10000000 ||
          !Number.isSafeInteger(item.price) ||
          item.price < 1 ||
          item.price > 10000000 ||
          typeof item.enabled !== "boolean"
        ) {
          return res.status(400).json({
            error: "Invalid package data"
          });
        }

        ids.add(item.id);
      }

      await settingsRef.set({
        packages,
        currency: "EGP",
        updatedAt: new Date()
      });

      return res.status(200).json({
        success: true,
        message: "Packages updated"
      });
    }

    res.setHeader("Allow", "GET, PUT");

    return res.status(405).json({
      error: "Method not allowed"
    });

  } catch (error) {
    const status =
      error.message === "UNAUTHORIZED" ? 401 :
      error.message === "FORBIDDEN" ? 403 : 500;

    return res.status(status).json({
      error: "Unable to manage packages"
    });
  }
}
