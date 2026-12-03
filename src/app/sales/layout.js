"use client";
import {
  ShoppingCartOutlined,
  UserOutlined,
  LogoutOutlined,
} from "@ant-design/icons";
import { Button, Dropdown, Menu, message } from "antd";
import { Header } from "antd/es/layout/layout";
import { useRouter } from "next/navigation";
import { useSignOut, useAuthState } from "react-firebase-hooks/auth";
import { auth } from "@/app/firebase/config";
import { authFetch } from "@/app/firebase/authFetch";
import FullScreenLoader from "@/app/components/FullScreenLoader";
import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useDispatch } from "react-redux";
import { setUser } from "@/redux/slice/userSlice";

export default function SalesLayout({ children }) {
  const [signOut] = useSignOut(auth);
  const [signingOut, setSigningOut] = useState(false);
  const router = useRouter();
  const [user, loadingAuth, errorAuth] = useAuthState(auth);
  const [role, setRole] = useState("");
  // The user whose role lookup has finished.
  const [checkedUid, setCheckedUid] = useState(null);
  const [errorRole, setErrorRole] = useState(null);
  const dispatch = useDispatch();

  useEffect(() => {
    if (loadingAuth) return;
    if (!user) {
      router.replace("/sign-in");
    } else if (!user.emailVerified) {
      router.replace("/verify-email");
    }
  }, [user, loadingAuth, router]);

  useEffect(() => {
    const validateZoho = async () => {
      if (!user?.email || !user.emailVerified) return;
      setErrorRole(null);
      try {
        const queryParams = new URLSearchParams({
          reportName: "All_Users",
          criteria: `(Email == "${user.email}")`,
        });
        const response = await authFetch(`/api/zoho?${queryParams}`, {
          method: "GET",
        });
        const result = await response.json();
        if (result.records.code != 3000) return;
        dispatch(setUser(result.records.data[0]));
        const userRole =
          result.records.code === 3000
            ? result.records.data[0]?.Role || ""
            : "";
        setRole(userRole);
      } catch (error) {
        console.error("Error Fetching Role:", error);
        setErrorRole(error.message || "Failed to fetch user role.");
      } finally {
        setCheckedUid(user.uid);
      }
    };

    validateZoho();
  }, [user]);
  let items = [];
  if (role === "Admin") {
    items = [
      {
        key: "0",
        label: "Create Order",
        onClick: () => router.push("/sales/create-order"),
      },
      {
        key: "1",
        icon: <ShoppingCartOutlined />,
        label: "Sales",
        children: [
          {
            key: "2",
            label: "Sales Order Report",
            onClick: () => router.push("/sales/sales-order-report"),
          },
          {
            key: "3",
            label: "Sales Order Items",
            onClick: () => router.push("/sales/sales-order-items"),
          },
          {
            key: "4",
            label: "Pending Sales Order Items",
            onClick: () => router.push("/sales/pending-order-items"),
          },
          {
            key: "8",
            label: "Waiting for Home Delivery",
            onClick: () => router.push("/sales/waiting-for-home-delivery"),
          },
          {
            key: "5",
            label: "Ordered Items",
            onClick: () => router.push("/sales/ordered-items"),
          },
          {
            key: "10",
            label: "Customer Not Reachable",
            onClick: () => router.push("/sales/customer-unavailable"),
          },
          {
            key: "6",
            label: "Delivered Orders",
            onClick: () => router.push("/sales/delivered-orders"),
          },
        ],
      },
    ];
  } else if (role === "Manager") {
    items = [
      {
        key: "1",
        icon: <ShoppingCartOutlined />,
        label: "Sales",
        children: [
          {
            key: "2",
            label: "Sales Order Report",
            onClick: () => router.push("/sales/sales-order-report"),
          },
          {
            key: "3",
            label: "Sales Order Items",
            onClick: () => router.push("/sales/sales-order-items"),
          },
          {
            key: "4",
            label: "Pending Sales Order Items",
            onClick: () => router.push("/sales/pending-order-items"),
          },
          {
            key: "8",
            label: "Waiting for Home Delivery",
            onClick: () => router.push("/sales/waiting-for-home-delivery"),
          },
          {
            key: "5",
            label: "Ordered Items",
            onClick: () => router.push("/sales/ordered-items"),
          },
          {
            key: "10",
            label: "Customer Not Reachable",
            onClick: () => router.push("/sales/customer-unavailable"),
          },
          {
            key: "6",
            label: "Delivered Orders",
            onClick: () => router.push("/sales/delivered-orders"),
          },
        ],
      },
    ];
  } else {
    items = [
      {
        key: "0",
        label: "Create Order",
        onClick: () => router.push("/sales/create-order"),
      },
    ];
  }

  const handleSignOut = async () => {
    setSigningOut(true);
    // signOut() reports failure by returning false rather than throwing.
    if (!(await signOut())) {
      setSigningOut(false);
      message.error("Sign out failed. Please try again.");
      return;
    }
    message.success("Signed out successfully!");
    router.replace("/sign-in");
  };

  // Stays up until the sign-in page replaces this layout
  if (signingOut) {
    return <FullScreenLoader text="Signing out..." />;
  }

  // Handle authentication errors
  if (errorAuth) {
    return (
      <div className="h-screen flex flex-col gap-4 justify-center items-center">
        <div className="text-xl text-red-500">Authentication Error</div>
        <p>{errorAuth.message}</p>
        <Button onClick={handleSignOut}>
          Sign Out
        </Button>
      </div>
    );
  }

  // Show a loader until authentication and role validation have finished
  if (loadingAuth || !user?.emailVerified || checkedUid !== user.uid) {
    return <FullScreenLoader text="Loading your account..." />;
  }

  // Handle role errors
  if (errorRole) {
    return (
      <div className="h-screen flex flex-col gap-4 justify-center items-center">
        <div className="text-xl text-red-500">Role Validation Error</div>
        <p>{errorRole}</p>
        <Button onClick={handleSignOut}>
          Sign Out
        </Button>
      </div>
    );
  }

  // Handle unauthorized access
  if (!role) {
    return (
      <div className="h-screen flex flex-col gap-4 justify-center items-center">
        <div className="text-2xl text-red-500">
          You do not have permission to access this application
        </div>
        <p className="text-lg">Please contact the application owner</p>
        <Button onClick={handleSignOut}>
          Sign Out
        </Button>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col">
      <Header className="flex items-center gap-1 sm:gap-2" style={{ padding: 0 }}>
        <Link
          href="/"
          className="flex h-full shrink-0 items-center bg-white px-2 sm:px-3 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-[#2b2e93]"
        >
          <Image
            src="/shifa-logo.png"
            alt="Shifa Medical Mart home"
            width={84}
            height={48}
            priority
          />
        </Link>
        <Menu
          items={items}
          mode="horizontal"
          theme="dark"
          className="min-w-0 flex-1"
        />
        <div className="me-3 shrink-0 sm:me-5">
          <Dropdown
            trigger={["click"]}
            placement="bottomRight"
            menu={{
              items: [
                {
                  key: "account",
                  icon: <UserOutlined />,
                  label: "My Account",
                  onClick: () => router.push("/sales/my-account"),
                },
                { type: "divider" },
                {
                  key: "sign-out",
                  icon: <LogoutOutlined />,
                  label: "Sign Out",
                  onClick: handleSignOut,
                },
              ],
            }}
          >
            <Button aria-label="Account">
              <UserOutlined />
            </Button>
          </Dropdown>
        </div>
      </Header>
      <div className="flex-1">{children}</div>
    </div>
  );
}
