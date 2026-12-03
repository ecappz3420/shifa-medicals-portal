"use client";
import { useRef } from "react";
import {
  Form,
  Select,
  Input,
  InputNumber,
  Button,
  Modal,
  Checkbox,
  message,
} from "antd";

import { CloseOutlined } from "@ant-design/icons";
import { useEffect, useState } from "react";
import Customer from "@/app/sales/create-order/Customer";
import dayjs from "dayjs";
import { authFetch } from "@/app/firebase/authFetch";
import { useSelector } from "react-redux";
import useDebounce from "@/hooks/useDebounce";
import OrderPrint from "./OrderPrint";
import { useReactToPrint } from "react-to-print";

const Page = () => {
  const [form] = Form.useForm();
  const [customers, setCustomers] = useState([]);
  const [formInitialValues, setFormInitialValues] = useState({});
  const [products, setProducts] = useState([]);
  const [openCustomer, setOpenCustomer] = useState(false);
  const [productSearch, setProductSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [messageApi, contextHolder] = message.useMessage();
  const [salesExecutives, setSalesExecutives] = useState([]);
  const [typedNewCustomerValue, setTypedNewCustomerValue] = useState("");
  const [modalCustomerPhone, setModalCustomerPhone] = useState("");
  const [modalResetTrigger, setModalResetTrigger] = useState(0);
  const [customerSearchText, setCustomerSearchText] = useState("");
  const debouncedCustomerSearch = useDebounce(customerSearchText, 500);
  const userObj = useSelector((state) => state.user.user);

  const addLineItemBtnRef = useRef(null);
  const customerNameFieldRef = useRef(null);
  const printRef = useRef(null);
  const isCustomerSelecting = useRef(false);
  const isProductSelecting = useRef(false);
  const [printableData, setPrintableData] = useState(null);

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: "Sales Order",
  });

  useEffect(() => {
    if (printableData) {
      handlePrint();
      setPrintableData(null);
    }
  }, [printableData]);

  const onSubmit = async (data) => {
    setLoading(true);
    messageApi.open({ type: "loading", content: "Adding Record..." });
    const formData = {
      ...data,
      Order_Date: dayjs().format("DD-MMM-YYYY"),
      Customer: customers.find((i) => i.value === data.Customer)?.id || "",
      Branch: userObj.Branch.ID,
      Sales_Person: userObj.ID,
      Sales_Executive:
        salesExecutives.find((i) => i.value === data.Sales_Executive)?.id || "",
      Items:
        data.Items?.map((item) => ({
          Product: products.find((i) => i.value === item.Product)?.id || "",
          Quantity: item?.Quantity || null,
          Description: item?.Description || "",
          Status: "260850000000014040",
        })) || "",
    };
    try {
      const response = await authFetch("/api/zoho", {
        method: "POST",
        body: JSON.stringify({
          formName: "Sales_Order",
          formData: formData,
        }),
      });

      const result = await response.json();
      if (!response.ok) throw new Error(result.message);

      if (data.Due_Products) {
        try {
          const recordResp = await fetchRecords(
            "Sales_Order_Report",
            `(ID == ${result.data.ID})`,
          );
          const orderNo = (recordResp?.data || [])[0]?.Order_Number || result.data.ID;
          setPrintableData({ ...data, Bill_No: orderNo });
        } catch (fetchErr) {
          console.error("Error fetching Order_Number:", fetchErr);
          setPrintableData({ ...data, Bill_No: result.data.ID });
        }
      }

      form.resetFields();
      messageApi.destroy();
      messageApi.success({ content: "Order Created!" });
    } catch (error) {
      console.error("Error Adding Record:", error.message);
      messageApi.destroy();
      messageApi.error({ content: "Could not create the order." });
    } finally {
      setLoading(false);
    }
  };

  const handleModalClose = () => {
    setOpenCustomer(false);
    setTypedNewCustomerValue("");
  };

  const addNewCustomer = (data) => {
    setCustomers((prev) => [...prev, data]);
    form.setFieldsValue({ Customer: data.value });
  };

  const fetchAllCustomers = async () => {
    try {
      const customerResp = await fetchRecords("All_Customers", "(ID != 0)");
      const newCustomerData = (customerResp?.data || []).map((record) => ({
        label: `${record.Phone_Number} - ${record.Customer_Name}`,
        value: record.Phone_Number,
        id: record.ID,
        Customer_ID: record.Customer_ID,
        key: record.ID,
      }));

      setCustomers((prev) => {
        const existingValues = new Set(prev.map((c) => c.value));
        const uniqueNewCustomers = newCustomerData.filter(
          (customer) => !existingValues.has(customer.value),
        );
        return [...prev, ...uniqueNewCustomers];
      });
    } catch (error) {
      console.error("Error fetching customers:", error);
    }
  };

  useEffect(() => {
    form.setFieldsValue({
      Home_Delivery: false,
      Due_Products: false,
      Confirm_with_Customers: false,
    });
    const startFetch = async () => {
      try {
        await fetchAllCustomers();
        const productResp = await fetchRecords("All_Products", "(ID != 0)", {
          allPages: true,
        });
        const productsData = (productResp?.data || []).map((record) => ({
          label: record.Product_Name,
          value: record.Product_Name,
          id: record.ID,
          key: record.ID,
        }));
        setProducts(productsData);
      } catch (error) {
        console.error("Error fetching products:", error);
      }
    };
    startFetch();
  }, []);

  useEffect(() => {
    const init = async () => {
      if (!userObj.Name) return;
      const fieldsValue = {
        Items: [
          {
            Product: undefined,
            Quantity: null,
            Description: "",
          },
        ],
      };
      form.setFieldsValue(fieldsValue);
      setFormInitialValues(fieldsValue);
      try {
        const salesExecutiveResp = await fetchRecords(
          "Sales_Executive_Report",
          `(Branch == ${userObj.Branch.ID})`,
        );
        setSalesExecutives(
          (salesExecutiveResp?.data || []).map((record) => ({
            label: record.Name,
            value: record.Name,
            id: record.ID,
            key: record.ID,
          })),
        );
      } catch (error) {
        console.error("Error fetching sales executives:", error);
      }
    };
    init();
  }, [userObj]);

  // Throws on failure; each caller logs the error.
  const fetchRecords = async (reportName, criteria, options = {}) => {
    const query = new URLSearchParams({ reportName, criteria, ...options });
    const response = await authFetch("/api/zoho?" + query, { method: "GET" });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || result.message);
    return result.records;
  };

  const handleAddNewCustomerOnKeyDown = (event) => {
    if (event.key === "Enter") {
      const searchValue = typedNewCustomerValue;
      
      setTimeout(() => {
        if (isCustomerSelecting.current) return;
        
        if (searchValue && searchValue !== "cleared") {
          const exists = customers.some(
            (opt) => String(opt.value) === String(searchValue),
          );
          if (!exists) {
            setModalCustomerPhone(searchValue);
            setModalResetTrigger((prev) => prev + 1);
            setOpenCustomer(true);
          }
        }
      }, 150);
    }
  };

  const handleAddNewProductOnKeyDown = (event, fieldName) => {
    if (event.key === "Enter") {
      const currentProductSearch = productSearch;

      setTimeout(async () => {
        if (isProductSelecting.current) return;

        if (currentProductSearch && currentProductSearch !== "cleared") {
          const exists = products.some(
            (opt) => String(opt.value) === String(currentProductSearch),
          );
          if (!exists) {
            try {
              const response = await authFetch("/api/zoho", {
                method: "POST",
                body: JSON.stringify({
                  formName: "Product",
                  formData: {
                    Product_Name: currentProductSearch,
                  },
                }),
              });
              const result = await response.json();
              if (!response.ok) throw new Error(result.message);
              const newProductItem = {
                label: currentProductSearch,
                value: currentProductSearch,
                id: result.data.ID,
                key: result.data.ID,
              };
              setProducts((prev) => [...prev, newProductItem]);

              form.setFieldsValue({
                Items: form
                  .getFieldValue("Items")
                  .map((item, index) =>
                    index === fieldName
                      ? { ...item, Product: currentProductSearch }
                      : item,
                  ),
              });
            } catch (error) {
              console.error("Error Adding Product:", error);
              messageApi.error("Could not add the product.");
            }
          }
        }
      }, 150);
    }
  };

  const handleCustomerSearch = async (value) => {
    setTypedNewCustomerValue(value);
    setCustomerSearchText(value);
  };

  useEffect(() => {
    if (!debouncedCustomerSearch) return;

    const fetchSearchedCustomers = async () => {
      try {
        const criteria = `(Phone_Number.contains("${debouncedCustomerSearch}"))`;
        const query = new URLSearchParams({
          reportName: "All_Customers",
          criteria,
        });
        const response = await authFetch("/api/zoho?" + query, { method: "GET" });
        const result = await response.json();
        const customerData = (result?.records?.data || []).map((record) => ({
          label: `${record.Phone_Number} - ${record.Customer_Name}`,
          value: record.Phone_Number,
          id: record.ID,
          Customer_ID: record.Customer_ID,
          key: record.ID,
        }));
        setCustomers((prev) => {
          const existingValues = new Set(prev.map((c) => c.value));
          const uniqueNewCustomers = customerData.filter(
            (customer) => !existingValues.has(customer.value),
          );
          return [...prev, ...uniqueNewCustomers];
        });
      } catch (error) {
        console.error("Error fetching customers:", error);
      }
    };

    fetchSearchedCustomers();
  }, [debouncedCustomerSearch]);

  const handleCustomerClearSearch = async () => {
    fetchAllCustomers();
  };

  const handleProductSearch = (value) => {
    const filteredResults = products.filter((product) =>
      product.value.includes(value),
    );

    if (filteredResults.length === 0) {
      setProductSearch(value);
    } else {
      setProductSearch("cleared");
    }
  };

  const handleFormKeyDown = (e) => {
    if (e.key === "Enter") {
      const targetForm = e.target.form;
      if (e.target.id === "Customer") {
        if (form.getFieldValue(e.target.id)) {
          e.preventDefault();
          const index = Array.prototype.indexOf.call(targetForm, e.target);
          if (targetForm[index + 1]) {
            targetForm[index + 1].focus();
          }
        }
      } else if (e.target.id === "Sales_Executive") {
        if (form.getFieldValue(e.target.id)) {
          e.preventDefault();
          const index = Array.prototype.indexOf.call(targetForm, e.target);
          if (targetForm[index + 1]) {
            targetForm[index + 1].focus();
          }
        }
      } else if (
        e.target.id.startsWith("Items") &&
        e.target.id.endsWith("Product")
      ) {
        if (
          form.getFieldValue("Items")[
            Number(document.activeElement.id.split("_")[1])
          ]?.Product
        ) {
          e.preventDefault();
          const index = Array.prototype.indexOf.call(targetForm, e.target);
          if (targetForm[index + 1]) {
            targetForm[index + 1].focus();
          }
        }
      } else if (e.target.id.includes("Description")) {
        e.preventDefault();
        const index = Array.prototype.indexOf.call(targetForm, e.target);
        if (targetForm[index + 2].type === "button") {
          targetForm[index + 3].focus();
        } else {
          targetForm[index + 2].focus();
        }
      } else {
        e.preventDefault();
        const index = Array.prototype.indexOf.call(targetForm, e.target);
        if (targetForm[index + 1]) {
          targetForm[index + 1].focus();
        } else if (targetForm[index].type === "submit") {
          e.preventDefault();
          targetForm[index].click();
        }
      }
    } else if ((e.ctrlKey || e.metaKey) && e.shiftKey) {
      handleAddProductLineItemOnKeyDown(e);
    } else if (
      (e.ctrlKey || e.metaKey) &&
      (e.key === "Backspace" ||
        e.key === "Delete" ||
        (e.key === "Delete" && e.fnKey))
    ) {
      e.target.id.includes("Items") && handleDeleteProductLineItemOnKeyDown(e);
    }
  };

  const handleAddProductLineItemOnKeyDown = (e) => {
    addLineItemBtnRef?.current.click();
    if (e.target.id.includes("Items")) {
      const nextLineItemIndex = Number(e.target.id.split("_")[1]) + 1;
      setTimeout(() => {
        document.getElementById(`Items_${nextLineItemIndex}_Product`).focus();
      }, 200);
    } else {
      setTimeout(() => {
        const targetForm = e.target.form;
        const addLineItemBtnIndex = Array.prototype.indexOf.call(
          targetForm,
          addLineItemBtnRef.current,
        );
        targetForm[addLineItemBtnIndex - 4] &&
          targetForm[addLineItemBtnIndex - 4].focus();
      }, 200);
    }
  };

  const handleDeleteProductLineItemOnKeyDown = (e) => {
    const targetForm = e.target.form;
    const index = Array.prototype.indexOf.call(targetForm, e.target);

    const idParts = e.target.id.split("_");

    if (idParts[1] !== "0") {
      const currentElement = idParts[2];

      idParts[2] = "Remove";
      const removeBtnId = idParts.join("_");

      document.getElementById(removeBtnId).click();

      switch (currentElement) {
        case "Product":
          targetForm[index - 2] && targetForm[index - 2].focus();
          break;
        case "Quantity":
          targetForm[index - 3] && targetForm[index - 3].focus();
          break;
        case "Description":
          targetForm[index - 4] && targetForm[index - 4].focus();
          break;
      }
    }
  };

  return (
    <div className="p-3">
      <Form
        onFinish={onSubmit}
        form={form}
        layout="vertical"
        onKeyDown={handleFormKeyDown}
        initialValues={formInitialValues}
        scrollToFirstError={true}
      >
        <div className="grid grid-cols-2 gap-5">
          {/* Customer Name */}
          <Form.Item
            label="Customer Name"
            name="Customer"
            rules={[{ required: true, message: "Please select a customer" }]}
            className="w-[300px]"
          >
            <Select
              options={customers}
              onSearch={handleCustomerSearch}
              onCancel={handleCustomerClearSearch}
              onMouseLeave={handleCustomerClearSearch}
              showSearch
              allowClear
              autoFocus
              ref={customerNameFieldRef}
              onKeyDown={handleAddNewCustomerOnKeyDown}
              onSelect={() => {
                isCustomerSelecting.current = true;
                setTimeout(() => { isCustomerSelecting.current = false; }, 300);
              }}
              maxLength={10}
              dropdownRender={(menu) => <>{menu}</>}
              onClear={handleCustomerClearSearch}
            />
          </Form.Item>
          <Modal
            open={openCustomer}
            onCancel={handleModalClose}
            onClose={handleModalClose}
            onOk={handleModalClose}
            footer={<></>}
          >
            <Customer
              modalResetTrigger={modalResetTrigger}
              handleModalClose={handleModalClose}
              addNewCustomer={addNewCustomer}
              newCustomerPhoneNumber={modalCustomerPhone}
            />
          </Modal>

          <Form.Item
            className="w-[300px]"
            name="Sales_Executive"
            label="Sales Executive"
            rules={[
              { required: true, message: "Please select a sales executive" },
            ]}
          >
            <Select options={salesExecutives} allowClear showSearch />
          </Form.Item>
        </div>
        <div className="flex flex-col">
          <Form.Item
            layout="horizontal"
            label="Home Delivery"
            name="Home_Delivery"
            valuePropName="checked"
          >
            <Checkbox />
          </Form.Item>
          <Form.Item
            layout="horizontal"
            label="Due Products"
            name="Due_Products"
            valuePropName="checked"
          >
            <Checkbox />
          </Form.Item>
          <Form.Item
            layout="horizontal"
            label="Confirm with Customers"
            name="Confirm_with_Customers"
            valuePropName="checked"
          >
            <Checkbox />
          </Form.Item>
        </div>
        <div className="flex gap-3 p-2 bg-slate-100">
          <div className="w-[300px]">Product Name</div>
          <div className="w-[100px]">Quantity</div>
          <div className="w-[300px]">Description</div>
        </div>
        <Form.List name="Items">
          {(fields, { add, remove }) => (
            <>
              {fields.map(({ key, name, ...restField }) => (
                <div key={key} className="flex gap-3 border-b p-3">
                  <Form.Item
                    {...restField}
                    name={[name, "Product"]}
                    rules={[{ required: true, message: "Product is required" }]}
                    className="w-[300px]"
                  >
                    <Select
                      options={products}
                      placeholder="Select Product"
                      allowClear
                      showSearch
                      onKeyDown={(event) =>
                        handleAddNewProductOnKeyDown(event, name)
                      }
                      onSearch={(value) => handleProductSearch(value, name)}
                      onSelect={() => {
                        isProductSelecting.current = true;
                        setTimeout(() => { isProductSelecting.current = false; }, 300);
                      }}
                    />
                  </Form.Item>
                  <Form.Item
                    {...restField}
                    name={[name, "Quantity"]}
                    rules={[
                      { required: true, message: "Quantity is required" },
                      { type: "number", min: 1, message: "Must be at least 1" },
                    ]}
                    className="w-[100px]"
                  >
                    <InputNumber min={1} placeholder="Quantity" />
                  </Form.Item>
                  <Form.Item
                    {...restField}
                    name={[name, "Description"]}
                    className="w-[300px]"
                  >
                    <Input.TextArea placeholder="Description" />
                  </Form.Item>

                  <Button
                    id={"Items_" + name + "_Remove"}
                    danger
                    type="text"
                    onClick={() => remove(name)}
                    icon={<CloseOutlined />}
                  />
                </div>
              ))}

              <Button
                type="dashed"
                onClick={() => add()}
                className="mt-3"
                ref={addLineItemBtnRef}
              >
                + Add Line Item
              </Button>
            </>
          )}
        </Form.List>

        <div className="flex justify-center gap-4 p-3">
          {contextHolder}
          <Button type="primary" htmlType="submit" loading={loading}>
            Submit
          </Button>
        </div>
      </Form>
      <div style={{ position: "absolute", top: "-9999px", left: "-9999px" }}>
        <OrderPrint
          ref={printRef}
          orderData={printableData}
          customers={customers}
          products={products}
          salesExecutives={salesExecutives}
          userObj={userObj}
        />
      </div>
    </div>
  );
};

export default Page;
