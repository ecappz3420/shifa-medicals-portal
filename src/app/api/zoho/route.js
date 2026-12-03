import {
  addRecord,
  getRecords,
  refreshAccessToken,
} from "@/controllers/zohoConfig";
import { verifyRequest } from "@/controllers/firebaseAdmin";
import { NextResponse } from "next/server";

const unauthorized = () =>
  NextResponse.json({ message: "Unauthorized" }, { status: 401 });

export async function GET(req) {
  try {
    if (!(await verifyRequest(req))) return unauthorized();
    const access_token = await refreshAccessToken();
    const { searchParams } = new URL(req.url);
    const reportName = searchParams.get("reportName");
    const criteria = searchParams.get("criteria");
    if (!reportName) {
      return NextResponse.json(
        { message: "Report Name is required" },
        { status: 400 }
      );
    }

    const records = await getRecords(reportName, access_token, criteria, {
      allPages: searchParams.get("allPages") === "true",
    });
    return NextResponse.json({ records }, { status: 200 });
  } catch (error) {
    console.error("GET Error:", error.message);
    return NextResponse.json(
      { message: "Error fetching records", error: error.message },
      { status: 500 }
    );
  }
}

export async function POST(req) {
  try {
    if (!(await verifyRequest(req))) return unauthorized();
    const access_token = await refreshAccessToken();
    const body = await req.json();
    const { formData, formName } = body;
    if (!formName || !formData) {
      return NextResponse.json(
        { message: "Missing 'Form Name' or 'Form Data' in request body" },
        { status: 400 }
      );
    }

    const response = await addRecord(formName, access_token, formData);
    // Zoho can answer HTTP 200 and still reject the record, so check its code.
    const record = response.result?.[0] ?? response;
    if (response.code !== 3000 || record.code !== 3000) {
      console.error("Zoho rejected the record:", JSON.stringify(response));
      return NextResponse.json(
        { message: "Zoho rejected the record", details: response },
        { status: 422 }
      );
    }
    return NextResponse.json(
      { message: "Record Successfully Added", data: record.data },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST Error:", error.message);
    return NextResponse.json(
      { message: "Error adding records", error: error.message },
      { status: 500 }
    );
  }
}
