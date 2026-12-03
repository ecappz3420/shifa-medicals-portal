import { Button, Form, Input, InputNumber, message } from "antd";
import React from "react";
import { authFetch } from "@/app/firebase/authFetch";

const Customer = ({ handleClose, addNewCustomer }) => {
  const [form] = Form.useForm();

  const onSubmit = async (data) => {
    try {
      const response = await authFetch("/api/zoho", {
        method: "POST",
        body: JSON.stringify({
          formData: data,
          formName: "Customer",
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message);
      addNewCustomer({
        label: `${data.Phone_Number} - ${data.Customer_Name}`,
        value: `${data.Phone_Number} - ${data.Customer_Name}`,
        id: result.data.ID,
      });
      handleClose();
    } catch (error) {
      console.log(`Error Adding Record: ${error}`);
      message.error("Could not add the customer.");
    }
  };
  return (
    <div>
      <Form
        form={form}
        onFinish={onSubmit}
        layout="vertical"
        initialValues={{ Status: "Pending", Quantity: 1 }}
      >
        <Form.Item
          label="Customer Name"
          name="Customer_Name"
          className="w-[300px]"
          rules={[{ required: true, message: "Please enter a customer name" }]}
        >
          <Input />
        </Form.Item>
        <Form.Item
          label="Phone"
          name="Phone_Number"
          className="w-[300px]"
          rules={[{ required: true, message: "Please enter a phone number" }]}
        >
          <InputNumber
            prefix="+91"
            maxLength={10}
            className="w-[300px]"
            style={{ width: "100%" }}
          />
        </Form.Item>
        <Form.Item label="Email" name="Email" className="w-[300px]">
          <Input />
        </Form.Item>
        <Form.Item label="Address" name="Address" className="w-[300px]">
          <Input.TextArea />
        </Form.Item>
        <div className="text-center">
          <Button type="primary" htmlType="submit">
            Submit
          </Button>
        </div>
      </Form>
    </div>
  );
};

export default Customer;
