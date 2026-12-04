import { Outlet } from "react-router-dom";

import Sidebar from "./Sidebar";
import GlobalHeader from "./GlobalHeader";
import EmailVerificationNotice from "../features/auth/components/EmailVerificationNotice";
import { NotificationProvider } from "../features/notifications/NotificationContext";

import "./sidebar.css";

export default function AppLayout() {
  return (
    <NotificationProvider>
      <div className="app-layout">
        <Sidebar />

        <div className="app-layout-content">
          <EmailVerificationNotice />
          <GlobalHeader />
          <Outlet />
        </div>
      </div>
    </NotificationProvider>
  );
}
