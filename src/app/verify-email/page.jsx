"use client";
import { useEffect, useState } from "react";
import { Button, message } from "antd";
import { useRouter } from "next/navigation";
import { useAuthState } from "react-firebase-hooks/auth";
import { sendEmailVerification, signOut } from "firebase/auth";
import { auth } from "@/app/firebase/config";
import FullScreenLoader from "@/app/components/FullScreenLoader";

const VerifyEmailPage = () => {
  const router = useRouter();
  const [user, loading] = useAuthState(auth);
  const [sending, setSending] = useState(false);
  const [checking, setChecking] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  // Asks Firebase for the latest status and moves on if the email is verified.
  const checkVerified = async () => {
    await auth.currentUser.reload();
    if (!auth.currentUser.emailVerified) return false;
    router.replace("/sales/sales-order-report");
    return true;
  };

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/sign-in");
      return;
    }
    checkVerified().catch((error) => console.error(error));
  }, [user, loading]);

  const handleSend = async () => {
    setSending(true);
    try {
      await sendEmailVerification(auth.currentUser);
      message.success("Verification email sent.");
    } catch (error) {
      message.error(
        error.code === "auth/too-many-requests"
          ? "Too many attempts. Please wait a few minutes and try again."
          : "Could not send the email. Please try again."
      );
    } finally {
      setSending(false);
    }
  };

  const handleCheck = async () => {
    setChecking(true);
    try {
      if (!(await checkVerified())) {
        message.warning("Your email is not verified yet.");
      }
    } catch (error) {
      message.error("Could not check the status. Please try again.");
    } finally {
      setChecking(false);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut(auth);
    } catch (error) {
      setSigningOut(false);
      message.error("Sign out failed. Please try again.");
    }
  };

  if (signingOut) return <FullScreenLoader text="Signing out..." />;
  if (loading || !user) return <FullScreenLoader text="Loading..." />;

  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-100">
      <div className="bg-white shadow-lg rounded-lg p-6 w-96 text-center">
        <h1 className="text-2xl font-semibold mb-4">Verify your email</h1>
        <p className="mb-2">
          Open the link in the verification email for <b>{user.email}</b>, then
          continue.
        </p>
        <p className="mb-6 text-gray-500">
          No email? Check your spam folder or send a new one.
        </p>
        <div className="flex flex-col gap-2">
          <Button type="primary" onClick={handleCheck} loading={checking}>
            I have verified, continue
          </Button>
          <Button onClick={handleSend} loading={sending}>
            Send verification email
          </Button>
          <Button type="link" onClick={handleSignOut}>
            Sign out
          </Button>
        </div>
      </div>
    </div>
  );
};

export default VerifyEmailPage;
