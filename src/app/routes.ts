import { createBrowserRouter } from "react-router";
import { ChildLogin } from "./pages/ChildLogin";
import { ChildDashboard } from "./pages/ChildDashboard";
import { DriverLogin } from "./pages/DriverLogin";
import { DriverDashboard } from "./pages/DriverDashboard";
import { RegisterComplaint } from "./pages/RegisterComplaint";

export const router = createBrowserRouter([
  {
    path: "/",
    Component: ChildLogin,
  },
  {
    path: "/child-dashboard",
    Component: ChildDashboard,
  },
  {
    path: "/driver-login",
    Component: DriverLogin,
  },
  {
    path: "/driver-dashboard",
    Component: DriverDashboard,
  },
  {
    path: "/driver-complaint",
    Component: RegisterComplaint,
  },
]);
