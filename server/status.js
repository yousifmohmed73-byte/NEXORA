
import { adminDb } from "./_lib/firebaseAdmin.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");

    return res.status(405).json({
      success: false,
      error: "Method not allowed"
    });
  }

  try {
    const [platformSnapshot, brandingSnapshot] =
      await Promise.all([
        adminDb.collection("settings").doc("platform").get(),
        adminDb.collection("settings").doc("branding").get()
      ]);

    const settings = platformSnapshot.exists
      ? platformSnapshot.data()
      : {};

    const branding = brandingSnapshot.exists
      ? brandingSnapshot.data()
      : {};

    const announcement = settings.announcement || {};

    const expiration = announcement.expiresAt?.toDate
      ? announcement.expiresAt.toDate()
      : announcement.expiresAt
        ? new Date(announcement.expiresAt)
        : null;

    const announcementActive =
      announcement.enabled === true &&
      (!expiration || expiration.getTime() > Date.now());

    return res.status(200).json({
      success: true,
      siteName: branding.siteName || settings.siteName || "NEXORA",
      tagline: branding.tagline || "THE NEXT LEVEL OF INTELLIGENCE",
      logoUrl: branding.logoUrl || settings.logoUrl || "",
      primaryColor: branding.primaryColor || "#A855F7",
      secondaryColor: branding.secondaryColor || "#00D4FF",
      maintenanceMode: settings.maintenanceMode === true,
      maintenanceMessage:
        settings.maintenanceMessage ||
        "NEXORA is temporarily under maintenance.",
      aiEnabled: settings.aiEnabled !== false,
      announcement: {
        enabled: announcementActive,
        title: announcementActive ? announcement.title || "" : "",
        message: announcementActive ? announcement.message || "" : ""
      }
    });

  } catch (error) {
    console.error("Public status error:", error);

    return res.status(500).json({
      success: false,
      error: "Unable to load platform status"
    });
  }
}
