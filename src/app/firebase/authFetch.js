import { message } from "antd";
import { auth } from "@/app/firebase/config";

const currentToken = async () => {
  const user = auth.currentUser;
  if (!user) return null;
  const { token, claims } = await user.getIdTokenResult();
  // A token issued before the email was verified still says unverified.
  if (user.emailVerified && !claims.email_verified) return user.getIdToken(true);
  return token;
};

// fetch() that sends the signed-in user's Firebase ID token.
export async function authFetch(url, options = {}) {
  await auth.authStateReady();
  const token = await currentToken();
  const headers = new Headers(options.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const response = await fetch(url, { ...options, headers });
  if (response.status === 503) {
    // One shared message, however many requests fail together
    message.error({
      key: "unavailable",
      content: "Service temporarily unavailable. Please try again later.",
      duration: 6,
    });
  }
  return response;
}
