import {
  adminDb,
  verifyOwner
} from "../_lib/firebaseAdmin.js";

const brandingRef = adminDb
  .collection("settings")
  .doc("branding");

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  try {
    await verifyOwner(req);

    if (req.method === "GET") {
      const snapshot = await brandingRef.get();

      return res.status(200).json({
        success: true,
        branding: snapshot.exists
          ? snapshot.data()
          : {
              siteName: "NEXORA",
              tagline: "THE NEXT LEVEL OF INTELLIGENCE",
              logoUrl: "",
              primaryColor: "#A855F7",
              secondaryColor: "#00D4FF"
            }
      });
    }

    if (req.method === "PUT") {
      const {
        siteName,
        tagline,
        logoUrl,
        primaryColor,
        secondaryColor
      } = req.body || {};

      if (
        typeof siteName !== "string" ||
        siteName.trim().length < 2 ||
        siteName.length > 40 ||
        typeof tagline !== "string" ||
        tagline.length > 100 ||
        typeof logoUrl !== "string" ||
        logoUrl.length > 1000 ||
        typeof primaryColor !== "string" ||
        !/^#[0-9A-Fa-f]{6}$/.test(primaryColor) ||
        typeof secondaryColor !== "string" ||
        !/^#[0-9A-Fa-f]{6}$/.test(secondaryColor) ||
        (logoUrl &&
          (!logoUrl.startsWith("https://") ||
            !URL.canParse(logoUrl)))
      ) {
        return res.status(400).json({
          error: "Invalid branding settings"
        });
      }

      await brandingRef.set({
        siteName: siteName.trim(),
        tagline: tagline.trim(),
        logoUrl,
        primaryColor,
        secondaryColor,
        updatedAt: new Date()
      });

      return res.status(200).json({
        success: true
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
      error: "Unable to manage branding"
    });
  }
}
