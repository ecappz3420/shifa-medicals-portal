"use client";
import { useSelector } from "react-redux";

const page = () => {
  const user = useSelector((state) => state.user.user);
  return (
    <div className="h-full">
      <iframe
        height="100%"
        width="100%"
        name="Sales_Order_Item"
        src={`https://creatorapp.zohopublic.in/shifaumar421/order-management/report-perma/Sales_Order_Items_Report/6rnkNZWAJDOGW6221yw9pSPRKS336BNFNsM6UETYKaz3ZdgZkw58vj8VpPfKrpYDubbeP00xgVntyOr29EU8PdBZZ2fCPfKF5YnG?zc_AddRec=false&zc_Print=true&zc_Export=true&Sales_Order.Branch=${user.Branch.zc_display_value}`}
      ></iframe>
    </div>
  );
};

export default page;
