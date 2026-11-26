import { useContext, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  Divider,
  InputAdornment,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import NotificationsOutlinedIcon from "@mui/icons-material/NotificationsOutlined";
import SearchOutlinedIcon from "@mui/icons-material/SearchOutlined";
import Header from "../../components/Header";
import { AuthContext } from "../../context/AuthContext";

export const SYSTEM_NOTIFICATIONS = [
  {
    id: "platform-maintenance-2026-11",
    type: "Maintenance",
    title: "Scheduled platform maintenance",
    message:
      "Edupulse services are scheduled for routine maintenance. Save work before the maintenance window.",
    publishedAt: "2026-11-24T09:00:00.000Z",
  },
  {
    id: "term-reporting-2026-11",
    type: "Reporting",
    title: "Term reporting reminder",
    message:
      "Review examination results and issue reports after confirming student marks and school grading settings.",
    publishedAt: "2026-11-20T08:30:00.000Z",
  },
];

export const NOTIFICATION_COUNT_EVENT = "edupulse:notification-count-change";

const isHeadteacher = (role) =>
  ["headteacher", "admin", "super-admin"].includes(role);

const Notifications = () => {
  const { user } = useContext(AuthContext);
  const [search, setSearch] = useState("");
  const [readIds, setReadIds] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [storageError, setStorageError] = useState("");
  const userKey = String(user?.id || user?._id || "session");
  const readStorageKey = `edupulse_system_notice_reads:${userKey}`;
  const allowed = isHeadteacher(user?.role);
  const unreadCount = SYSTEM_NOTIFICATIONS.filter(
    (notification) => !readIds.includes(notification.id),
  ).length;

  useEffect(() => {
    if (!allowed) return;
    try {
      const saved = window.localStorage.getItem(readStorageKey);
      const parsed = saved ? JSON.parse(saved) : [];
      const validReadIds = Array.isArray(parsed)
        ? parsed.filter((id) => SYSTEM_NOTIFICATIONS.some((notice) => notice.id === id))
        : [];
      setReadIds(validReadIds);
      setStorageError("");
      window.dispatchEvent(
        new CustomEvent(NOTIFICATION_COUNT_EVENT, {
          detail: { userKey, count: SYSTEM_NOTIFICATIONS.length - validReadIds.length },
        }),
      );
    } catch (error) {
      setStorageError("Saved notification read states could not be loaded.");
    }
  }, [allowed, readStorageKey, userKey]);

  const visibleAnnouncements = useMemo(() => {
    const query = search.trim().toLowerCase();
    return SYSTEM_NOTIFICATIONS.filter((announcement) =>
      `${announcement.title} ${announcement.message} ${announcement.type}`
        .toLowerCase()
        .includes(query),
    );
  }, [search]);

  const selectNotification = (notification) => {
    const nextReadIds = [...new Set([...readIds, notification.id])];
    setReadIds(nextReadIds);
    setSelectedId(notification.id);
    const count = SYSTEM_NOTIFICATIONS.length - nextReadIds.length;
    try {
      window.localStorage.setItem(readStorageKey, JSON.stringify(nextReadIds));
      setStorageError("");
    } catch (error) {
      setStorageError("This notification is read for this session, but could not be saved in this browser.");
    }
    window.dispatchEvent(
      new CustomEvent(NOTIFICATION_COUNT_EVENT, {
        detail: { userKey, count },
      }),
    );
  };

  if (!allowed) {
    return (
      <Box sx={{ p: { xs: 2, md: 3 } }}>
        <Header title="Notifications" subtitle="System announcements from Edupulse." />
        <Alert severity="error">Only the headteacher can view platform announcements.</Alert>
      </Box>
    );
  }

  const selectedNotification = SYSTEM_NOTIFICATIONS.find(
    (notification) => notification.id === selectedId,
  );

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, overflowX: "hidden" }}>
      <Header
        title="System Notifications"
        subtitle="Read-only announcements and service notices from the Edupulse platform owner."
      />
      {storageError && (
        <Alert severity="warning" sx={{ mb: 2 }} onClose={() => setStorageError("")}>
          {storageError}
        </Alert>
      )}
      <Card sx={{ borderRadius: 3, p: { xs: 2, md: 3 }, overflowX: "hidden" }}>
        {selectedNotification ? (
          <Stack spacing={2.5}>
            <Button
              startIcon={<ArrowBackIcon />}
              onClick={() => setSelectedId("")}
              sx={{ alignSelf: "flex-start" }}
            >
              Back to All Notifications
            </Button>
            <Divider />
            <Stack
              direction={{ xs: "column", sm: "row" }}
              spacing={1}
              alignItems={{ sm: "center" }}
            >
              <Chip
                size="small"
                label={selectedNotification.type}
                color="primary"
                variant="outlined"
              />
              <Chip size="small" label="Read" color="success" variant="outlined" />
              <Typography variant="caption" color="text.secondary">
                Edupulse Platform · {new Date(selectedNotification.publishedAt).toLocaleString()}
              </Typography>
            </Stack>
            <Typography variant="h5" fontWeight={800}>
              {selectedNotification.title}
            </Typography>
            <Typography
              color="text.secondary"
              sx={{ whiteSpace: "pre-wrap", lineHeight: 1.8, overflowWrap: "anywhere" }}
            >
              {selectedNotification.message}
            </Typography>
          </Stack>
        ) : (
          <>
            <Stack
              direction={{ xs: "column", sm: "row" }}
              spacing={2}
              justifyContent="space-between"
              alignItems={{ sm: "center" }}
              sx={{ mb: 2 }}
            >
              <TextField
                size="small"
                label="Search announcements"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                sx={{ width: { xs: "100%", sm: 340 } }}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchOutlinedIcon fontSize="small" />
                    </InputAdornment>
                  ),
                }}
              />
              <Chip
                icon={<NotificationsOutlinedIcon />}
                label={`${unreadCount} unread`}
                color={unreadCount > 0 ? "primary" : "default"}
                variant="outlined"
              />
            </Stack>
            <Divider />
            <List disablePadding>
              {visibleAnnouncements.map((announcement, index) => {
                const isRead = readIds.includes(announcement.id);
                return (
                  <Box key={announcement.id}>
                    {index > 0 && <Divider />}
                    <ListItem disablePadding>
                      <ListItemButton
                        onClick={() => selectNotification(announcement)}
                        sx={{ borderRadius: 2, py: 2 }}
                      >
                        <ListItemText
                          primary={
                            <Stack
                              direction={{ xs: "column", sm: "row" }}
                              spacing={1}
                              alignItems={{ sm: "center" }}
                              sx={{ mb: 0.5 }}
                            >
                              <Typography fontWeight={700}>{announcement.title}</Typography>
                              <Stack direction="row" spacing={1}>
                                <Chip
                                  size="small"
                                  label={announcement.type}
                                  color="primary"
                                  variant="outlined"
                                />
                                <Chip
                                  size="small"
                                  label={isRead ? "Read" : "Unread"}
                                  color={isRead ? "default" : "secondary"}
                                  variant="outlined"
                                />
                              </Stack>
                            </Stack>
                          }
                          secondary={
                            <Box>
                              <Typography
                                variant="body2"
                                color="text.secondary"
                                sx={{ overflowWrap: "anywhere" }}
                              >
                                {announcement.message}
                              </Typography>
                              <Typography variant="caption" color="text.secondary">
                                Edupulse Platform · {new Date(announcement.publishedAt).toLocaleString()}
                              </Typography>
                            </Box>
                          }
                        />
                      </ListItemButton>
                    </ListItem>
                  </Box>
                );
              })}
              {!visibleAnnouncements.length && (
                <Typography color="text.secondary" sx={{ py: 5, textAlign: "center" }}>
                  No system announcements match your search.
                </Typography>
              )}
            </List>
          </>
        )}
      </Card>
    </Box>
  );
};

export default Notifications;
