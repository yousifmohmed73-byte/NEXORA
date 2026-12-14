import { randomBytes, createHash } from "node:crypto";

import {
  adminDb,
  verifyOwner
} from "../_lib/firebaseAdmin.js";

function hashCode(code) {
  return createHash("sha256")
    .update(code)
    .digest("hex");
}

function generateCode() {
  const raw = randomBytes(12).toString("hex").toUpperCase();

  return `NEX-${raw.slice(0, 8)}-${raw.slice(8, 16)}-${raw.slice(16, 24)}`;
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  try {
    await verifyOwner(req);

    if (req.method === "POST") {
      const {
        points,
        quantity,
        maxUses = 1,
        expiresAt = null
      } = req.body || {};

      if (
        !Number.isSafeInteger(points) ||
        points < 1 ||
        points > 10000000 ||
        !Number.isSafeInteger(quantity) ||
        quantity < 1 ||
        quantity > 100 ||
        !Number.isSafeInteger(maxUses) ||
        maxUses < 1 ||
        maxUses > 10000
      ) {
        return res.status(400).json({
          error: "Invalid code settings"
        });
      }

      let expiryDate = null;

      if (expiresAt !== null) {
        expiryDate = new Date(expiresAt);

        if (
          Number.isNaN(expiryDate.getTime()) ||
          expiryDate.getTime() <= Date.now()
        ) {
          return res.status(400).json({
            error: "Invalid expiration date"
          });
        }
      }

      const batch = adminDb.batch();
      const createdCodes = [];
      const usedHashes = new Set();

      for (let i = 0; i < quantity; i++) {
        let code;
        let codeHash;

        do {
          code = generateCode();
          codeHash = hashCode(code);
        } while (usedHashes.has(codeHash));

        usedHashes.add(codeHash);

        const codeRef = adminDb
          .collection("activationCodes")
          .doc(codeHash);

        batch.create(codeRef, {
          points,
          maxUses,
          uses: 0,
          enabled: true,
          revoked: false,
          expiresAt: expiryDate,
          createdAt: new Date()
        });

        createdCodes.push(code);
      }

      await batch.commit();

      return res.status(201).json({
        success: true,
        count: createdCodes.length,
        codes: createdCodes
      });
    }

    if (req.method === "GET") {
      const snapshot = await adminDb
        .collection("activationCodes")
        .orderBy("createdAt", "desc")
        .limit(100)
        .get();

      const codes = snapshot.docs.map((doc) => {
        const data = doc.data();

        return {
          id: doc.id,
          points: data.points,
          maxUses: data.maxUses,
          uses: data.uses,
          enabled: data.enabled,
          revoked: data.revoked === true,
          expiresAt:
            data.expiresAt?.toDate?.().toISOString() || null,
          createdAt:
            data.createdAt?.toDate?.().toISOString() || null
        };
      });

      return res.status(200).json({
        success: true,
        codes
      });
    }

    res.setHeader("Allow", "GET, POST");

    return res.status(405).json({
      error: "Method not allowed"
    });

  } catch (error) {
    console.error("Codes API error:", error);

    const status =
      error.message === "UNAUTHORIZED" ? 401 :
      error.message === "FORBIDDEN" ? 403 : 500;

    return res.status(status).json({
      error: "Unable to manage activation codes"
    });
  }
}
