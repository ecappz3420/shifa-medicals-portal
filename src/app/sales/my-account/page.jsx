"use client";
import { useState } from "react";
import { Button, Card, Descriptions, Form, Input, message } from "antd";
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
} from "firebase/auth";
import { useSelector } from "react-redux";
import { auth } from "@/app/firebase/config";

const errorMessages = {
  "auth/invalid-credential": "Your current password is incorrect.",
  "auth/wrong-password": "Your current password is incorrect.",
  "auth/weak-password": "The new password is too weak.",
  "auth/password-does-not-meet-requirements":
    "The new password does not meet the password requirements.",
  "auth/too-many-requests":
    "Too many attempts. Please wait a few minutes and try again.",
};

const MyAccountPage = () => {
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const [messageApi, contextHolder] = message.useMessage();
  const record = useSelector((state) => state.user.user);
  const user = auth.currentUser;
  const name = record?.Name?.zc_display_value || user?.displayName || "Not set";

  const onFinish = async ({ currentPassword, newPassword }) => {
    setSaving(true);
    try {
      // Firebase requires a recent sign-in before a password change.
      await reauthenticateWithCredential(
        auth.currentUser,
        EmailAuthProvider.credential(auth.currentUser.email, currentPassword)
      );
      await updatePassword(auth.currentUser, newPassword);
      form.resetFields();
      messageApi.success("Password changed.");
    } catch (error) {
      console.error("Password Change Failed:", error.code);
      messageApi.error(
        errorMessages[error.code] || "Could not change the password."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 max-w-xl mx-auto flex flex-col gap-4">
      {contextHolder}
      <Card title="My Account">
        <Descriptions column={1}>
          <Descriptions.Item label="Name">{name}</Descriptions.Item>
          <Descriptions.Item label="Email">{user?.email}</Descriptions.Item>
        </Descriptions>
      </Card>

      <Card title="Change password">
        <Form form={form} layout="vertical" onFinish={onFinish} disabled={saving}>
          <Form.Item
            label="Current password"
            name="currentPassword"
            rules={[
              { required: true, message: "Please enter your current password!" },
            ]}
          >
            <Input.Password autoComplete="current-password" />
          </Form.Item>
          <Form.Item
            label="New password"
            name="newPassword"
            rules={[
              { required: true, message: "Please enter a new password!" },
              { min: 6, message: "Password must be at least 6 characters!" },
            ]}
          >
            <Input.Password autoComplete="new-password" />
          </Form.Item>
          <Form.Item
            label="Confirm new password"
            name="confirmPassword"
            dependencies={["newPassword"]}
            rules={[
              { required: true, message: "Please confirm the new password!" },
              ({ getFieldValue }) => ({
                validator: (_, value) =>
                  !value || value === getFieldValue("newPassword")
                    ? Promise.resolve()
                    : Promise.reject(new Error("The passwords do not match!")),
              }),
            ]}
          >
            <Input.Password autoComplete="new-password" />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={saving}>
            Change password
          </Button>
        </Form>
      </Card>
    </div>
  );
};

export default MyAccountPage;
