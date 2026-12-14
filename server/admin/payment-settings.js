import {
  adminDb,
  verifyOwner
} from "../_lib/firebaseAdmin.js";

const paymentRef = adminDb
  .collection("settings")
  .doc("payment");

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  try {
    await verifyOwner(req);

    if (req.method === "GET") {
      const snapshot = await paymentRef.get();

      return res.status(200).json({
        success: true,
        settings: snapshot.exists
          ? snapshot.data()
          : { methods: [] }
      });
    }

    if (req.method === "PUT") {
      const { methods } = req.body || {};

      if (
        !Array.isArray(methods) ||
        methods.length > 20
      ) {
        return res.status(400).json({
          error: "Invalid payment methods"
        });
      }

      const ids = new Set();

      for (const method of methods) {
        if (
          !method ||
          typeof method.id !== "string" ||
          !/^[a-z0-9_-]{2,40}$/.test(method.id) ||
          ids.has(method.id) ||
          typeof method.name !== "string" ||
          method.name.trim().length < 2 ||
          method.name.length > 60 ||
          typeof method.accountName !== "string" ||
          method.accountName.length > 100 ||
          typeof method.accountNumber !== "string" ||
          method.accountNumber.length > 40 ||
          typeof method.instructions !== "string" ||
          method.instructions.length > 500 ||
          typeof method.enabled !== "boolean"
        ) {
          return res.status(400).json({
            error: "Invalid payment method data"
          });
        }

        ids.add(method.id);
      }

      const cleanMethods = methods.map((method) => ({
        id: method.id,
        name: method.name.trim(),
        accountName: method.accountName.trim(),
        accountNumber: method.accountNumber.trim(),
        instructions: method.instructions.trim(),
        enabled: method.enabled
      }));

      await paymentRef.set({
        methods: cleanMethods,
        updatedAt: new Date()
      });

      return res.status(200).json({
        success: true,
        count: cleanMethods.length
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
      error: "Unable to manage payment settings"
    });
  }
}
