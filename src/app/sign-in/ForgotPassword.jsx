"use client";
import { useState } from "react";
import { Alert, Button, Form, Input, Modal } from "antd";
import { sendPasswordResetEmail } from "firebase/auth";
import { auth } from "@/app/firebase/config";

const ForgotPassword = ({ open, initialEmail, onClose }) => {
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState(null);

  const sent = (email) => ({
    type: "success",
    // Worded so it does not reveal whether an account exists.
    message: `If an account exists for ${email}, a password reset link has been sent. Check your spam folder too.`,
  });

  const onFinish = async ({ email }) => {
    setSending(true);
    setResult(null);
    try {
      await sendPasswordResetEmail(auth, email);
      setResult(sent(email));
    } catch (error) {
      if (error.code === "auth/user-not-found") {
        setResult(sent(email));
      } else {
        console.error("Password Reset Failed:", error);
        setResult({
          type: "error",
          message:
            error.code === "auth/too-many-requests"
              ? "Too many attempts. Please wait a few minutes and try again."
              : "Could not send the reset link. Please try again.",
        });
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal
      title="Reset password"
      open={open}
      onCancel={onClose}
      afterClose={() => setResult(null)}
      footer={null}
      destroyOnClose
    >
      {result && (
        <Alert
          message={result.message}
          type={result.type}
          showIcon
          className="mb-4"
        />
      )}
      <Form
        name="forgot-password"
        layout="vertical"
        onFinish={onFinish}
        initialValues={{ email: initialEmail }}
        preserve={false}
      >
        <Form.Item
          label="Email"
          name="email"
          rules={[
            { required: true, message: "Please enter your email!" },
            { type: "email", message: "Please enter a valid email!" },
          ]}
        >
          <Input className="h-10" placeholder="Email" />
        </Form.Item>
        <Button
          type="primary"
          htmlType="submit"
          className="w-full h-10"
          loading={sending}
        >
          Send reset link
        </Button>
      </Form>
    </Modal>
  );
};

export default ForgotPassword;
