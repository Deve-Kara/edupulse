import { useEffect, useState } from "react";
import {
  AppBar,
  Avatar,
  Badge,
  Box,
  IconButton,
  Menu,
  MenuItem,
  TextField,
  Toolbar,
  InputAdornment,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import { Link, useNavigate } from "react-router-dom";
import NotificationsOutlinedIcon from "@mui/icons-material/NotificationsOutlined";
import SearchIcon from "@mui/icons-material/Search";
import MenuOutlinedIcon from "@mui/icons-material/MenuOutlined";
import PersonOutlineOutlinedIcon from "@mui/icons-material/PersonOutlineOutlined";
import SettingsOutlinedIcon from "@mui/icons-material/SettingsOutlined";
import LogoutOutlinedIcon from "@mui/icons-material/LogoutOutlined";
import { useSchool } from "../../context/SchoolContext";
import {
  NOTIFICATION_COUNT_EVENT,
  SYSTEM_NOTIFICATIONS,
} from "../notifications";

const isHeadteacher = (role) =>
  ["headteacher", "admin", "super-admin"].includes(role);

const Topbar = ({ showMenuButton = false, onMenuClick, onLogout, user }) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("md"));
  const navigate = useNavigate();
  const { schoolProfile } = useSchool();
  const [anchorEl, setAnchorEl] = useState(null);
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(
    SYSTEM_NOTIFICATIONS.length,
  );
  const menuOpen = Boolean(anchorEl);
  const displayName = user?.name || "Edupulse User";
  const initial = displayName.trim().charAt(0).toUpperCase();
  const userKey = String(user?.id || user?._id || "session");
  const readStorageKey = `edupulse_system_notice_reads:${userKey}`;
  const schoolName = String(schoolProfile?.name || "Edupulse School").trim();
  const displaySchoolName = schoolName
    ? `${schoolName.charAt(0).toUpperCase()}${schoolName.slice(1).toLowerCase()}`
    : "Edupulse School";

  useEffect(() => {
    const updateCountFromStorage = (serialized) => {
      try {
        const parsed = serialized ? JSON.parse(serialized) : [];
        const readIds = Array.isArray(parsed) ? parsed : [];
        const validReadIds = new Set(
          readIds.filter((id) => SYSTEM_NOTIFICATIONS.some((notice) => notice.id === id)),
        );
        setUnreadNotificationsCount(SYSTEM_NOTIFICATIONS.length - validReadIds.size);
      } catch (error) {
        setUnreadNotificationsCount(SYSTEM_NOTIFICATIONS.length);
      }
    };

    updateCountFromStorage(window.localStorage.getItem(readStorageKey));
    const handleNotificationCountChange = (event) => {
      if (event.detail?.userKey === userKey) {
        setUnreadNotificationsCount(Math.max(0, Number(event.detail.count) || 0));
      }
    };
    const handleStorageChange = (event) => {
      if (event.key === readStorageKey) {
        updateCountFromStorage(event.newValue);
      }
    };

    window.addEventListener(NOTIFICATION_COUNT_EVENT, handleNotificationCountChange);
    window.addEventListener("storage", handleStorageChange);
    return () => {
      window.removeEventListener(NOTIFICATION_COUNT_EVENT, handleNotificationCountChange);
      window.removeEventListener("storage", handleStorageChange);
    };
  }, [readStorageKey, userKey]);

  const closeMenu = () => setAnchorEl(null);

  return (
    <AppBar
      position="sticky"
      elevation={0}
      sx={{
        bgcolor: "rgba(255, 255, 255, 0.9)",
        backdropFilter: "blur(8px)",
        borderBottom: "1px solid #e2e8f0",
        color: "#0f172a",
        overflowX: "hidden",
      }}
    >
      <Toolbar
        sx={{
          minHeight: { xs: 64, sm: 72 },
          px: { xs: 1, sm: 3 },
          display: "flex",
          justifyContent: "space-between",
          gap: { xs: 0.75, sm: 2 },
          minWidth: 0,
          overflowX: "hidden",
        }}
      >
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: { xs: 0.5, sm: 1.25 },
            minWidth: 0,
            flex: 1,
          }}
        >
          {(showMenuButton || isMobile) && (
            <IconButton
              onClick={onMenuClick}
              aria-label="Open menu"
              sx={{ color: "#475569", flexShrink: 0 }}
            >
              <MenuOutlinedIcon />
            </IconButton>
          )}

          <TextField
            size="small"
            placeholder="Search"
            aria-label="Search"
            sx={{
              width: { xs: 96, sm: 220, md: 300 },
              flexShrink: 1,
              "& .MuiOutlinedInput-root": {
                height: 40,
                borderRadius: "999px",
                bgcolor: "#f8fafc",
                "& fieldset": { borderColor: "#e2e8f0" },
                "&:hover fieldset": { borderColor: "#cbd5e1" },
                "&.Mui-focused fieldset": { borderColor: "#4f46e5" },
              },
            }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon sx={{ color: "#94a3b8", fontSize: 20 }} />
                </InputAdornment>
              ),
            }}
          />
        </Box>

        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "flex-end",
            gap: { xs: 0.5, sm: 1 },
            minWidth: 0,
            flexShrink: 0,
          }}
        >
          {isHeadteacher(user?.role) && (
            <IconButton
              component={Link}
              to="/notifications"
              aria-label={
                unreadNotificationsCount
                  ? `${unreadNotificationsCount} unread notifications`
                  : "Notifications"
              }
              sx={{ color: "#475569", flexShrink: 0 }}
            >
              <Badge
                variant="dot"
                overlap="circular"
                color="secondary"
                invisible={unreadNotificationsCount === 0}
                sx={{
                  "& .MuiBadge-dot": { width: 8, height: 8, right: 2, top: 2 },
                }}
              >
                <NotificationsOutlinedIcon />
              </Badge>
            </IconButton>
          )}

          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: { xs: 0, sm: 0.75 },
              minWidth: 0,
            }}
            aria-label={`School: ${displaySchoolName}`}
          >
            <Avatar
              src={schoolProfile?.logo || undefined}
              alt={`${displaySchoolName} logo`}
              sx={{
                width: 30,
                height: 30,
                bgcolor: "#eef2ff",
                color: "#4f46e5",
                fontSize: 12,
                fontWeight: 700,
                flexShrink: 0,
              }}
            >
              {displaySchoolName.charAt(0)}
            </Avatar>
            <Typography
              noWrap
              sx={{
                display: { xs: "none", sm: "block" },
                maxWidth: { sm: 120, md: 180 },
                fontSize: 13,
                fontWeight: 700,
                color: "#334155",
              }}
            >
              {displaySchoolName}
            </Typography>
          </Box>

          <IconButton
            onClick={(event) => setAnchorEl(event.currentTarget)}
            aria-label="Open user menu"
            aria-controls={menuOpen ? "user-menu" : undefined}
            aria-haspopup="true"
            aria-expanded={menuOpen ? "true" : undefined}
            sx={{ p: 0.25, flexShrink: 0 }}
          >
            <Avatar
              sx={{
                width: 36,
                height: 36,
                bgcolor: "#4f46e5",
                fontSize: 14,
                fontWeight: 700,
              }}
            >
              {initial}
            </Avatar>
          </IconButton>

          <Menu
            id="user-menu"
            anchorEl={anchorEl}
            open={menuOpen}
            onClose={closeMenu}
            anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
            transformOrigin={{ vertical: "top", horizontal: "right" }}
            PaperProps={{
              sx: {
                width: 190,
                mt: 1,
                borderRadius: 2,
              },
            }}
          >
            <Box sx={{ px: 2, py: 1 }}>
              <Typography sx={{ fontSize: 14, fontWeight: 700, color: "#0f172a" }}>
                {displayName}
              </Typography>
              {user?.role && (
                <Typography variant="caption" sx={{ color: "#64748b" }}>
                  {user.role}
                </Typography>
              )}
            </Box>
            <MenuItem
              onClick={() => {
                closeMenu();
                navigate("/account");
              }}
            >
              <PersonOutlineOutlinedIcon sx={{ mr: 1.25, fontSize: 20 }} />
              Account
            </MenuItem>
            <MenuItem
              onClick={() => {
                closeMenu();
                navigate("/settings");
              }}
            >
              <SettingsOutlinedIcon sx={{ mr: 1.25, fontSize: 20 }} />
              Settings
            </MenuItem>
            <MenuItem
              onClick={() => {
                closeMenu();
                if (onLogout) onLogout();
              }}
              sx={{ color: "#dc2626" }}
            >
              <LogoutOutlinedIcon sx={{ mr: 1.25, fontSize: 20 }} />
              Logout
            </MenuItem>
          </Menu>
        </Box>
      </Toolbar>
    </AppBar>
  );
};

export default Topbar;
