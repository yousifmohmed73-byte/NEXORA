import { adminDb } from "../_lib/firebaseAdmin.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({
      error: "Method not allowed"
    });
  }

  try {
    const settingsSnapshot = await adminDb
      .collection("settings")
      .doc("platform")
      .get();

    const platform = settingsSnapshot.exists
      ? settingsSnapshot.data()
      : {};

    if (platform.maintenanceMode === true) {
      return res.status(503).json({
        error: "SITE_MAINTENANCE",
        message:
          platform.maintenanceMessage ||
          "NEXORA is under maintenance."
      });
    }

    const toolsSnapshot = await adminDb
      .collection("settings")
      .doc("tools")
      .get();

    const allTools = toolsSnapshot.exists
      ? toolsSnapshot.data().items || []
      : [];

    const availableTools = allTools
      .filter((tool) => tool.enabled === true)
      .map((tool) => ({
        id: tool.id,
        name: tool.name,
        category: tool.category,
        description: tool.description,
        isFree: tool.isFree,
        price: tool.price,
        pointsCost: tool.pointsCost,
        dailyLimit: tool.dailyLimit
      }));

    return res.status(200).json({
      success: true,
      tools: availableTools
    });

  } catch (error) {
    console.error("Tools list error:", error);

    return res.status(500).json({
      error: "Unable to load available tools"
    });
  }
}
