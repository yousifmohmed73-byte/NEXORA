
import {
  adminDb,
  verifyOwner
} from "../_lib/firebaseAdmin.js";

const toolsRef = adminDb
  .collection("settings")
  .doc("tools");

function validTool(tool) {
  return (
    tool &&
    typeof tool.id === "string" &&
    /^[a-z0-9_-]{2,50}$/.test(tool.id) &&
    typeof tool.name === "string" &&
    tool.name.trim().length > 0 &&
    tool.name.length <= 80 &&
    typeof tool.category === "string" &&
    tool.category.trim().length > 0 &&
    tool.category.length <= 60 &&
    typeof tool.description === "string" &&
    tool.description.length <= 500 &&
    typeof tool.enabled === "boolean" &&
    typeof tool.isFree === "boolean" &&
    Number.isSafeInteger(tool.price) &&
    tool.price >= 0 &&
    Number.isSafeInteger(tool.pointsCost) &&
    tool.pointsCost >= 0 &&
    Number.isSafeInteger(tool.dailyLimit) &&
    tool.dailyLimit >= 0 &&
    tool.dailyLimit <= 100000
  );
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  try {
    await verifyOwner(req);

    if (req.method === "GET") {
      const snapshot = await toolsRef.get();

      let tools = snapshot.exists
        ? snapshot.data().items || []
        : [];

      if (!tools.some((tool) => tool.id === "tofas")) {
        tools = [
          ...tools,
          {
            id: "tofas",
            name: "TOFAS",
            category: "Browser",
            description: "يفحص محتوى الصفحة ويحل الأسئلة الظاهرة فقط.",
            enabled: true,
            isFree: false,
            price: 0,
            pointsCost: 1,
            dailyLimit: 0
          }
        ];

        await toolsRef.set({
          items: tools,
          updatedAt: new Date()
        });
      }

      return res.status(200).json({
        success: true,
        tools
      });
    }

    if (req.method === "PUT") {
      const { tools } = req.body || {};

      if (
        !Array.isArray(tools) ||
        tools.length > 100 ||
        !tools.every(validTool)
      ) {
        return res.status(400).json({
          error: "Invalid tools configuration"
        });
      }

      const ids = tools.map((tool) => tool.id);

      if (new Set(ids).size !== ids.length) {
        return res.status(400).json({
          error: "Duplicate tool IDs"
        });
      }

      const cleanTools = tools.map((tool) => ({
        id: tool.id,
        name: tool.name.trim(),
        category: tool.category.trim(),
        description: tool.description.trim(),
        enabled: tool.enabled,
        isFree: tool.isFree,
        price: tool.price,
        pointsCost: tool.pointsCost,
        dailyLimit: tool.dailyLimit
      }));

      await toolsRef.set({
        items: cleanTools,
        updatedAt: new Date()
      });

      return res.status(200).json({
        success: true,
        count: cleanTools.length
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
      error: "Unable to manage tools"
    });
  }
}
