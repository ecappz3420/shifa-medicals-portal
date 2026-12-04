// What a signed-in staff member may read from and write to Zoho. The browser
// only names a query or a form; report names and criteria are decided here.
import { getRecords, refreshAccessToken } from "@/controllers/zohoConfig";

const PENDING_STATUS_ID = "260850000000014040";

// Reads records, throwing when Zoho refuses so that a refusal (such as a spent
// API limit) is never mistaken for an empty result.
async function readRecords(report, criteria, options) {
  const token = await refreshAccessToken();
  const records = await getRecords(report, token, criteria, options);
  if (records.code === 9220) return { code: 3000, data: [] }; // Empty report
  if (records.code !== 3000) {
    throw new Error(`Zoho refused: ${records.code} ${records.message || ""}`);
  }
  return records;
}

// Staff lookups are cached to stay within Zoho's API limits.
const STAFF_TTL = 30 * 60 * 1000;
const UNKNOWN_TTL = 60 * 1000;
const staffCache = new Map();

// Returns the All_Users record for an email that has a role, otherwise null.
export async function findStaff(email) {
  // Quotes and backslashes could change the meaning of the criteria.
  if (!email || /["\\]/.test(email)) return null;

  const cached = staffCache.get(email);
  if (cached && cached.expires > Date.now()) return cached.staff;

  const records = await readRecords("All_Users", `(Email == "${email}")`);
  const record = records.data?.[0];
  const staff = record?.Role ? record : null;
  staffCache.set(email, {
    staff,
    expires: Date.now() + (staff ? STAFF_TTL : UNKNOWN_TTL),
  });
  return staff;
}

// Copies only the listed fields, and only plain values.
const pick = (source, fields) =>
  Object.fromEntries(
    fields
      .filter((field) => source?.[field] !== undefined)
      .filter((field) => source[field] === null || typeof source[field] !== "object")
      .map((field) => [field, source[field]])
  );

const isId = (value) => /^\d+$/.test(value || "");

// Each query returns what to ask Zoho for, or null when there is nothing to ask.
const queries = {
  customers: ({ phone }) => {
    if (phone && !/^\+?[0-9 ]{1,15}$/.test(phone)) return null;
    return {
      report: "All_Customers",
      criteria: phone ? `(Phone_Number.contains("${phone}"))` : "(ID != 0)",
      fields: ["ID", "Customer_ID", "Customer_Name", "Phone_Number"],
    };
  },
  products: () => ({
    report: "All_Products",
    criteria: "(ID != 0)",
    fields: ["ID", "Product_Name"],
    allPages: true,
  }),
  salesExecutives: (params, staff) => {
    if (!isId(staff.Branch?.ID)) return null;
    return {
      report: "Sales_Executive_Report",
      criteria: `(Branch == ${staff.Branch.ID})`,
      fields: ["ID", "Name"],
    };
  },
  orderNumber: ({ id }) => {
    if (!isId(id)) return null;
    return {
      report: "Sales_Order_Report",
      criteria: `(ID == ${id})`,
      fields: ["ID", "Order_Number"],
    };
  },
};

export const isQuery = (name) => Object.hasOwn(queries, name || "");

export async function runQuery(name, params, staff) {
  const query = queries[name](params, staff);
  if (!query) return { code: 3000, data: [] };

  const records = await readRecords(query.report, query.criteria, {
    allPages: query.allPages,
  });
  return {
    code: records.code,
    data: (records.data || []).map((record) => pick(record, query.fields)),
  };
}

// Each form accepts only its own fields.
const forms = {
  Customer: (data) =>
    pick(data, ["Customer_Name", "Phone_Number", "Email", "Address"]),
  Product: (data) => pick(data, ["Product_Name"]),
  Sales_Order: (data, staff) => ({
    ...pick(data, [
      "Order_Date",
      "Customer",
      "Sales_Executive",
      "Home_Delivery",
      "Due_Products",
      "Confirm_with_Customers",
    ]),
    Items: (Array.isArray(data?.Items) ? data.Items : []).map((item) => ({
      ...pick(item, ["Product", "Quantity", "Description"]),
      Status: PENDING_STATUS_ID,
    })),
    // Taken from the signed-in user, never from the browser.
    Branch: staff.Branch?.ID,
    Sales_Person: staff.ID,
  }),
};

export const isForm = (name) => Object.hasOwn(forms, name || "");

export const buildRecord = (formName, data, staff) =>
  forms[formName](data, staff);
