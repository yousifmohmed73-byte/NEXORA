
import {
  getApps,
  initializeApp,
  cert
} from "firebase-admin/app";

import {
  getAuth
} from "firebase-admin/auth";

import {
  getFirestore
} from "firebase-admin/firestore";

function getAdminApp() {
  if (getApps().length > 0) {
    return getApps()[0];
  }

  const serviceAccountJson =
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON;

  if (!serviceAccountJson) {
    throw new Error(
      "Firebase Admin credentials are not configured."
    );
  }

  let serviceAccount;

  try {
    serviceAccount = JSON.parse(serviceAccountJson);
  } catch {
    throw new Error(
      "Firebase Admin credentials are invalid JSON."
    );
  }

  return initializeApp({
    credential: cert(serviceAccount)
  });
}

const app = getAdminApp();

export const adminAuth = getAuth(app);
export const adminDb = getFirestore(app);

export async function verifyUser(req) {
  const authorization = req.headers.authorization || "";

  if (!authorization.startsWith("Bearer ")) {
    throw new Error("UNAUTHORIZED");
  }

  const token = authorization.slice(7);

  return adminAuth.verifyIdToken(token);
}

export async function verifyOwner(req) {
  const user = await verifyUser(req);
  const ownerUid = process.env.NEXORA_OWNER_UID;

  if (!ownerUid || user.uid !== ownerUid) {
    throw new Error("FORBIDDEN");
  }

  return user;
}
