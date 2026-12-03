import axios from "axios";

var baseURL =
  "https://www.zohoapis.in/creator/v2.1/data/shifaumar421/order-management";
let cachedAccessToken = null;
let tokenExpiryTime = 0;

// Never log the whole error: an axios error includes the request's credentials.
const logFailure = (label, error) =>
  console.error(label, error.response?.status, error.response?.data ?? error.message);

export async function refreshAccessToken() {
  try {
    if (cachedAccessToken && Date.now() < tokenExpiryTime) {
      return cachedAccessToken; // Return cached token if not expired
    }
    const response = await axios.post(
      "https://accounts.zoho.in/oauth/v2/token",
      null,
      {
        params: {
          client_id: process.env.NEXT_PUBLIC_ZOHO_CLIENT_ID,
          client_secret: process.env.NEXT_PUBLIC_ZOHO_CLIENT_SECRET,
          refresh_token: process.env.NEXT_PUBLIC_ZOHO_REFRESH_TOKEN,
          grant_type: "refresh_token",
        },
      }
    );
    const { access_token, expires_in } = response.data;
    cachedAccessToken = access_token;
    tokenExpiryTime = Date.now() + expires_in * 1000;
    return access_token;
  } catch (error) {
    logFailure("Error fetching access token:", error);
    throw error;
  }
}

export async function getRecords(
  reportLinkName,
  authToken,
  criteria,
  { allPages = false } = {}
) {
  const url = `https://www.zohoapis.in/creator/v2.1/data/shifaumar421/order-management/report/${reportLinkName}?max_records=1000&criteria=${encodeURIComponent(criteria)}`;
  const headers = {
    Authorization: `Zoho-oauthtoken ${authToken}`,
    Accept: "application/json",
  };
  try {
    const first = await axios.get(url, { headers });
    const records = first.data;
    // While more records remain, Zoho returns a cursor for the next batch.
    let cursor = allPages && first.headers.record_cursor;
    while (cursor) {
      const next = await axios.get(url, {
        headers: { ...headers, record_cursor: cursor },
      });
      if (next.data.code !== 3000) {
        throw new Error(`Zoho returned code ${next.data.code} while paging`);
      }
      records.data.push(...next.data.data);
      cursor = next.headers.record_cursor;
    }
    return records;
  } catch (error) {
    // 9280: nothing matched the criteria
    if (error.response?.data?.code === 9280) return { code: 3000, data: [] };
    logFailure("Error fetching records:", error);
    throw error;
  }
}

export async function addRecord(formLinkName, authToken, data) {
  try {
    const formData = JSON.stringify({
      data: data,
    });
    const response = await axios.post(
      `https://www.zohoapis.in/creator/v2.1/data/shifaumar421/order-management/form/${formLinkName}`,
      formData,
      {
        headers: {
          Authorization: `Zoho-oauthtoken ${authToken}`,
          "Content-Type": "application/json",
        },
      }
    );
    return response.data;
  } catch (error) {
    logFailure("Error adding record:", error);
    throw error;
  }
}

export async function deleteRecord(
  appLinkName,
  formLinkName,
  recordId,
  authToken
) {
  try {
    const response = await axios.delete(
      `${baseURL}/${appLinkName}/${formLinkName}/${recordId}`,
      {
        headers: {
          Authorization: `Zoho-oauthtoken ${authToken}`,
        },
      }
    );
    return response.data;
  } catch (error) {
    logFailure("Error deleting record:", error);
    throw error;
  }
}
