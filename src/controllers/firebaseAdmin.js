import { getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

const adminAuth = () => {
  // Verifying ID tokens needs only the project ID, not a service account key.
  const app =
    getApps()[0] ||
    initializeApp({ projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID });
  return getAuth(app);
};

// Returns the decoded Firebase ID token, or null unless the request has a valid
// token for a verified email.
export async function verifyRequest(req) {
  const [scheme, token] = (req.headers.get("authorization") || "").split(" ");
  if (scheme !== "Bearer" || !token) return null;

  try {
    const decoded = await adminAuth().verifyIdToken(token);
    return decoded.email_verified ? decoded : null;
  } catch (error) {
    console.error("Token verification failed:", error.code || error.message);
    return null;
  }
}
