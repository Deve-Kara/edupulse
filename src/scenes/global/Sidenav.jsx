import { useState } from "react";
import {
  Box,
  Chip,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Tooltip,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import { Link, useLocation } from "react-router-dom";
import HomeOutlinedIcon from "@mui/icons-material/HomeOutlined";
import SchoolOutlinedIcon from "@mui/icons-material/SchoolOutlined";
import PersonOutlinedIcon from "@mui/icons-material/PersonOutlined";
import ClassOutlinedIcon from "@mui/icons-material/ClassOutlined";
import FactCheckOutlinedIcon from "@mui/icons-material/FactCheckOutlined";
import GradingOutlinedIcon from "@mui/icons-material/GradingOutlined";
import AssignmentOutlinedIcon from "@mui/icons-material/AssignmentOutlined";
import AccountBalanceWalletOutlinedIcon from "@mui/icons-material/AccountBalanceWalletOutlined";
import MessageOutlinedIcon from "@mui/icons-material/MessageOutlined";
import NotificationsOutlinedIcon from "@mui/icons-material/NotificationsOutlined";
import CalendarMonthOutlinedIcon from "@mui/icons-material/CalendarMonthOutlined";
import InsightsOutlinedIcon from "@mui/icons-material/InsightsOutlined";
import AdminPanelSettingsOutlinedIcon from "@mui/icons-material/AdminPanelSettingsOutlined";
import SettingsOutlinedIcon from "@mui/icons-material/SettingsOutlined";
import SchoolIcon from "@mui/icons-material/School";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import CloseIcon from "@mui/icons-material/Close";
import edupulseLogo from "../../assets/edupulse-logo.png";

const DRAWER_WIDTH = 260;
const MINI_DRAWER_WIDTH = 72;

const normalizeRole = (role) => {
  if (role === "super-admin" || role === "admin") return "headteacher";
  if (role === "student") return "parent";
  return role || "headteacher";
};

const Sidenav = ({
  isMobile = false,
  mobileOpen = false,
  onNavigate,
  user,
}) => {
  const theme = useTheme();
  const belowMd = useMediaQuery(theme.breakpoints.down("md"));
  const isSmallScreen = isMobile || belowMd;
  const location = useLocation();
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const role = normalizeRole(user?.role);
  const collapsed = !isSmallScreen && desktopCollapsed;

  const navItems = [{ title: "Dashboard", to: "/", icon: <HomeOutlinedIcon /> }];

  if (role === "headteacher") {
    navItems.push(
      { title: "Students", to: "/students", icon: <SchoolOutlinedIcon /> },
      { title: "Teachers", to: "/teachers", icon: <PersonOutlinedIcon /> },
      { title: "Classes", to: "/classes", icon: <ClassOutlinedIcon /> },
      { title: "Attendance", to: "/attendance", icon: <FactCheckOutlinedIcon /> },
      { title: "Exams & Grades", to: "/exams-grades", icon: <GradingOutlinedIcon /> },
      { title: "Assignments", to: "/assignments", icon: <AssignmentOutlinedIcon /> },
      { title: "Fees / Finance", to: "/fees", icon: <AccountBalanceWalletOutlinedIcon /> },
      { title: "Messages", to: "/messages", icon: <MessageOutlinedIcon /> },
      { title: "Notifications", to: "/notifications", icon: <NotificationsOutlinedIcon /> },
      { title: "Timetable", to: "/timetable", icon: <CalendarMonthOutlinedIcon /> },
      { title: "Reports & Analytics", to: "/reports-analytics", icon: <InsightsOutlinedIcon /> },
      { title: "Users & Roles", to: "/users-roles", icon: <AdminPanelSettingsOutlinedIcon /> },
      { title: "Settings", to: "/settings", icon: <SettingsOutlinedIcon /> },
      { title: "Account", to: "/account", icon: <PersonOutlinedIcon /> },
    );
  } else if (role === "teacher") {
    navItems.push(
      { title: "Classes", to: "/classes", icon: <ClassOutlinedIcon /> },
      { title: "Attendance", to: "/attendance", icon: <FactCheckOutlinedIcon /> },
      { title: "Exams & Grades", to: "/exams-grades", icon: <GradingOutlinedIcon /> },
      { title: "Assignments", to: "/assignments", icon: <AssignmentOutlinedIcon /> },
      { title: "Messages", to: "/messages", icon: <MessageOutlinedIcon /> },
      { title: "Timetable", to: "/timetable", icon: <CalendarMonthOutlinedIcon /> },
      { title: "Reports & Analytics", to: "/reports-analytics", icon: <InsightsOutlinedIcon /> },
      { title: "Account", to: "/account", icon: <PersonOutlinedIcon /> },
    );
  } else {
    navItems.push(
      { title: "Students", to: "/students", icon: <SchoolOutlinedIcon /> },
      { title: "Fees / Finance", to: "/fees", icon: <AccountBalanceWalletOutlinedIcon /> },
      { title: "Messages", to: "/messages", icon: <MessageOutlinedIcon /> },
      { title: "Timetable", to: "/timetable", icon: <CalendarMonthOutlinedIcon /> },
      { title: "Reports & Analytics", to: "/reports-analytics", icon: <InsightsOutlinedIcon /> },
      { title: "Account", to: "/account", icon: <PersonOutlinedIcon /> },
    );
  }

  const drawer = (
    <Box
      sx={{
        height: "100%",
        width: "100%",
        display: "flex",
        flexDirection: "column",
        overflowX: "hidden",
      }}
    >
      <Box
        sx={{
          height: 76,
          minHeight: 76,
          px: collapsed ? 1 : 1.5,
          display: "flex",
          alignItems: "center",
          justifyContent: collapsed ? "center" : "space-between",
          gap: 1,
          overflow: "hidden",
        }}
      >
        <Box
          sx={{
            minWidth: 0,
            display: "flex",
            alignItems: "center",
            gap: 1,
            overflow: "hidden",
          }}
        >
          {collapsed ? (
            <Box
              sx={{
                width: 40,
                height: 40,
                borderRadius: "10px",
                display: "grid",
                placeItems: "center",
                bgcolor: "#4f46e5",
                color: "#ffffff",
                flexShrink: 0,
              }}
            >
              <SchoolIcon />
            </Box>
          ) : (
            <Box
              component="img"
              src={edupulseLogo}
              alt="Edupulse"
              sx={{
                display: "block",
                width: 104,
                height: 60,
                borderRadius: 1,
                objectFit: "cover",
                objectPosition: "center 46%",
                flexShrink: 0,
              }}
            />
          )}
          {!collapsed && (
            <Box sx={{ minWidth: 0, overflow: "hidden" }}>
              <Chip
                size="small"
                label={role}
                sx={{
                  mt: 0.75,
                  height: 20,
                  color: "#4f46e5",
                  bgcolor: "rgba(79, 70, 229, 0.08)",
                }}
              />
            </Box>
          )}
        </Box>

        {isSmallScreen ? (
          <IconButton
            aria-label="Close navigation menu"
            onClick={onNavigate}
            size="small"
            sx={{ flexShrink: 0 }}
          >
            <CloseIcon />
          </IconButton>
        ) : (
          <Tooltip title={collapsed ? "Expand sidebar" : "Collapse sidebar"} placement="right">
            <IconButton
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              onClick={() => setDesktopCollapsed((current) => !current)}
              size="small"
              sx={{ flexShrink: 0, ml: collapsed ? 0 : 0.5 }}
            >
              {collapsed ? <ChevronRightIcon /> : <ChevronLeftIcon />}
            </IconButton>
          </Tooltip>
        )}
      </Box>

      <List
        sx={{
          px: 0,
          pb: 2,
          overflowY: "auto",
          overflowX: "hidden",
          flex: 1,
        }}
      >
        {navItems.map((item) => {
          const active =
            location.pathname === item.to ||
            (item.to !== "/" && location.pathname.startsWith(`${item.to}/`));
          const button = (
            <ListItemButton
              key={item.to}
              component={Link}
              to={item.to}
              onClick={onNavigate}
              selected={active}
              aria-label={collapsed ? item.title : undefined}
              sx={{
                borderRadius: 2,
                mx: collapsed ? 1.5 : 1.5,
                mb: 0.5,
                minHeight: 44,
                width: collapsed ? 48 : "auto",
                px: collapsed ? 0 : 1.5,
                justifyContent: collapsed ? "center" : "flex-start",
                color: active ? "#4f46e5" : "#475569",
                "&.Mui-selected": {
                  bgcolor: "rgba(79, 70, 229, 0.08)",
                  color: "#4f46e5",
                },
                "&.Mui-selected:hover": {
                  bgcolor: "rgba(79, 70, 229, 0.12)",
                },
                "&:hover": {
                  bgcolor: "rgba(79, 70, 229, 0.05)",
                  color: "#4f46e5",
                },
              }}
            >
              <ListItemIcon
                sx={{
                  minWidth: collapsed ? 0 : 40,
                  color: "inherit",
                  justifyContent: "center",
                }}
              >
                {item.icon}
              </ListItemIcon>
              {!collapsed && (
                <ListItemText
                  primary={item.title}
                  primaryTypographyProps={{
                    fontSize: 14,
                    fontWeight: active ? 700 : 600,
                    noWrap: true,
                  }}
                />
              )}
            </ListItemButton>
          );
          return collapsed ? (
            <Tooltip key={item.to} title={item.title} placement="right" arrow>
              {button}
            </Tooltip>
          ) : (
            button
          );
        })}
      </List>
    </Box>
  );

  const drawerWidth = isSmallScreen ? DRAWER_WIDTH : collapsed ? MINI_DRAWER_WIDTH : DRAWER_WIDTH;

  return (
    <Drawer
      variant={isSmallScreen ? "temporary" : "permanent"}
      open={isSmallScreen ? mobileOpen : true}
      onClose={onNavigate}
      ModalProps={{ keepMounted: true }}
      sx={{
        width: drawerWidth,
        flexShrink: 0,
        overflowX: "hidden",
        "& .MuiDrawer-paper": {
          width: drawerWidth,
          boxSizing: "border-box",
          overflowX: "hidden",
          transition: theme.transitions.create("width", {
            easing: theme.transitions.easing.sharp,
            duration: theme.transitions.duration.standard,
          }),
          border: "none",
          borderRight: "1px solid #e2e8f0",
          bgcolor: "#ffffff",
        },
      }}
    >
      {drawer}
    </Drawer>
  );
};

export default Sidenav;
