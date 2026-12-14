import {
  adminDb,
  verifyOwner
} from "../_lib/firebaseAdmin.js";

const settingsRef = adminDb
  .collection("settings")
  .doc("platform");

const defaultSettings = {
  maintenanceMode: false,
  maintenanceMessage: "NEXORA is temporarily under maintenance.",
  aiEnabled: true,
  siteName: "NEXORA",
  announcement: {
    enabled: false,
    title: "",
    message: "",
    expiresAt: null
  }
};

function validText(value, maxLength) {
  return (
    typeof value === "string" &&
    value.length <= maxLength
  );
}

function validUrl(value) {
  if (value === "") return true;

  try {
    const url = new URL(value);
    return url.protocol === "https:";
  } catch {
    return false;
  }
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  try {
    await verifyOwner(req);

    if (req.method === "GET") {
      const snapshot = await settingsRef.get();

      return res.status(200).json({
        success: true,
        settings: {
          ...defaultSettings,
          ...(snapshot.exists ? snapshot.data() : {})
        }
      });
    }

    if (req.method === "PUT") {
      const body = req.body || {};
      const updates = {};

      if (body.maintenanceMode !== undefined) {
        if (typeof body.maintenanceMode !== "boolean") {
          return res.status(400).json({
            error: "Invalid maintenance setting"
          });
        }

        updates.maintenanceMode = body.maintenanceMode;
      }

      if (body.maintenanceMessage !== undefined) {
        if (!validText(body.maintenanceMessage, 500)) {
          return res.status(400).json({
            error: "Invalid maintenance message"
          });
        }

        updates.maintenanceMessage =
          body.maintenanceMessage;
      }

      if (body.aiEnabled !== undefined) {
        if (typeof body.aiEnabled !== "boolean") {
          return res.status(400).json({
            error: "Invalid AI setting"
          });
        }

        updates.aiEnabled = body.aiEnabled;
      }

      if (body.siteName !== undefined) {
        if (
          !validText(body.siteName, 60) ||
          body.siteName.trim().length === 0
        ) {
          return res.status(400).json({
            error: "Invalid site name"
          });
        }

        updates.siteName = body.siteName.trim();
      }

      if (body.logoUrl !== undefined) {
        if (
          !validText(body.logoUrl, 1000) ||
          !validUrl(body.logoUrl)
        ) {
          return res.status(400).json({
            error: "Invalid logo URL"
          });
        }

        updates.logoUrl = body.logoUrl;
      }

      if (body.announcement !== undefined) {
        const item = body.announcement;

        if (
          !item ||
          typeof item !== "object" ||
          Array.isArray(item) ||
          typeof item.enabled !== "boolean" ||
          !validText(item.title, 100) ||
          !validText(item.message, 1000)
        ) {
          return res.status(400).json({
            error: "Invalid announcement"
          });
        }

        let expiresAt = null;

        if (item.expiresAt !== null && item.expiresAt !== "") {
          const date = new Date(item.expiresAt);

          if (
            Number.isNaN(date.getTime()) ||
            date.getTime() <= Date.now()
          ) {
            return res.status(400).json({
              error: "Invalid announcement expiration"
            });
          }

          expiresAt = date;
        }

        updates.announcement = {
          enabled: item.enabled,
          title: item.title.trim(),
          message: item.message.trim(),
          expiresAt
        };
      }

      if (Object.keys(updates).length === 0) {
        return res.status(400).json({
          error: "No valid settings provided"
        });
      }

      await settingsRef.set(
        {
          ...updates,
          updatedAt: new Date()
        },
        { merge: true }
      );

      return res.status(200).json({
        success: true,
        message: "Settings updated successfully"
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
      error: "Unable to access platform settings"
    });
  }
}
