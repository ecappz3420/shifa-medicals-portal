import { addRecord, refreshAccessToken } from "@/controllers/zohoConfig";
import {
  buildRecord,
  findStaff,
  isForm,
  isQuery,
  runQuery,
} from "@/controllers/zohoAccess";
import { verifyRequest } from "@/controllers/firebaseAdmin";
import { NextResponse } from "next/server";

const reply = (status, message) => NextResponse.json({ message }, { status });
const unavailable = () => reply(503, "Service temporarily unavailable");

// Zoho's daily and per-minute API limit codes
const LIMIT_CODES = [4000, 2955];

// Only signed-in people listed in All_Users with a role get further.
async function authorize(req) {
  const token = await verifyRequest(req);
  if (!token) return { denied: reply(401, "Unauthorized") };
  const staff = await findStaff(token.email);
  if (!staff) return { denied: reply(403, "You do not have access") };
  return { staff };
}

export async function GET(req) {
  try {
    const { staff, denied } = await authorize(req);
    if (denied) return denied;

    const { searchParams } = new URL(req.url);
    const query = searchParams.get("query");
    if (query === "me") {
      return NextResponse.json({ records: { code: 3000, data: [staff] } });
    }
    if (!isQuery(query)) return reply(400, "Unknown query");

    const records = await runQuery(
      query,
      Object.fromEntries(searchParams),
      staff
    );
    return NextResponse.json({ records });
  } catch (error) {
    console.error("GET Error:", error.message);
    return unavailable();
  }
}

export async function POST(req) {
  try {
    const { staff, denied } = await authorize(req);
    if (denied) return denied;

    const { formData, formName } = (await req.json().catch(() => null)) || {};
    if (!formName || !formData) {
      return reply(400, "Missing 'Form Name' or 'Form Data' in request body");
    }
    if (!isForm(formName)) return reply(403, "This form is not allowed");

    const response = await addRecord(
      formName,
      await refreshAccessToken(),
      buildRecord(formName, formData, staff)
    );
    if (LIMIT_CODES.includes(response.code)) {
      console.error("Zoho refused the save:", response.code, response.message);
      return unavailable();
    }
    // Zoho can answer HTTP 200 and still reject the record, so check its code.
    const record = response.result?.[0] ?? response;
    if (response.code !== 3000 || record.code !== 3000) {
      console.error("Zoho rejected the record:", JSON.stringify(response));
      return reply(422, "Zoho rejected the record");
    }
    return NextResponse.json(
      { message: "Record Successfully Added", data: record.data },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST Error:", error.message);
    return unavailable();
  }
}
