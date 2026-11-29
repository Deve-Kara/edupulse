import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Grid,
  IconButton,
  InputAdornment,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Snackbar,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import AddOutlinedIcon from "@mui/icons-material/AddOutlined";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import EventOutlinedIcon from "@mui/icons-material/EventOutlined";
import SearchOutlinedIcon from "@mui/icons-material/SearchOutlined";
import { AuthContext } from "../../context/AuthContext";
import { apiRequest } from "../../api";
import Header from "../../components/Header";
import { useSchool } from "../../context/SchoolContext";

const EMPTY_FORM = { title: "", content: "", eventDate: "" };

const formatDate = (value, includeTime = false) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return includeTime ? date.toLocaleString() : date.toLocaleDateString();
};

const getRecordError = (error, fallback) =>
  error.response?.data?.error ||
  error.response?.data?.message ||
  fallback;

const Messages = () => {
  const { user } = useContext(AuthContext);
  const { logActivity } = useSchool();
  const [messages, setMessages] = useState([]);
  const [events, setEvents] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingRecord, setEditingRecord] = useState(null);
  const [dialogType, setDialogType] = useState("message");
  const [selectedMessageId, setSelectedMessageId] = useState("");
  const [selectedEventId, setSelectedEventId] = useState("");
  const [messageDetailOpen, setMessageDetailOpen] = useState(false);
  const [eventDetailOpen, setEventDetailOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(null);
  const notify = (message, severity = "success") =>
    setNotice({ message, severity });

  const fetchRecords = useCallback(async () => {
    if (!user?.school_id) return;
    setFetching(true);
    setError("");
    try {
      const schoolId = encodeURIComponent(user.school_id);
      const [messageResponse, eventResponse] = await Promise.all([
        apiRequest.get(`/api/messages/get/${schoolId}`),
        apiRequest.get(`/api/messages/events/get/${schoolId}`),
      ]);
      setMessages(Array.isArray(messageResponse.data) ? messageResponse.data : []);
      setEvents(Array.isArray(eventResponse.data) ? eventResponse.data : []);
    } catch (requestError) {
      setError(getRecordError(requestError, "Messages and events could not be loaded."));
    } finally {
      setFetching(false);
    }
  }, [user?.school_id]);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  const filteredMessages = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return messages;
    return messages.filter((message) =>
      `${message.title || ""} ${message.content || ""}`
        .toLowerCase()
        .includes(query),
    );
  }, [messages, search]);
  const selectedMessage = messages.find(
    (message) => message._id === selectedMessageId,
  );
  const selectedEvent = events.find((event) => event._id === selectedEventId);

  const openCompose = (type, record = null) => {
    setError("");
    setNotice(null);
    setDialogType(type);
    setEditingRecord(record ? { type, id: record._id } : null);
    setForm(
      record
        ? {
            title: record.title || "",
            content: type === "message"
              ? record.content || ""
              : record.description || "",
            eventDate: type === "event" && record.eventDate
              ? new Date(record.eventDate).toISOString().slice(0, 10)
              : "",
          }
        : EMPTY_FORM,
    );
    setDialogOpen(true);
  };

  const logRecordActivity = async (action, successMessage) => {
    try {
      await logActivity(action.slice(0, 160));
      notify(successMessage);
    } catch (activityError) {
      notify(
        `${successMessage} Activity log could not be saved: ${activityError.message || "unknown error"}`,
        "warning",
      );
    }
  };

  const handleSave = async () => {
    const title = form.title.trim();
    const content = form.content.trim();
    const recordType = dialogType;
    if (!title || !content || (recordType === "event" && !form.eventDate)) {
      setError(
        recordType === "event"
          ? "Enter a title, description, and event date."
          : "Enter both a title and message.",
      );
      return;
    }
    if (!user?.school_name) {
      setError("School information is unavailable; the record was not saved.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const payload = recordType === "message"
        ? { title, content, school_name: user.school_name }
        : { title, description: content, eventDate: form.eventDate };
      let response;
      if (editingRecord) {
        const path = recordType === "message" ? "messages" : "messages/events";
        response = await apiRequest.put(
          `/api/${path}/update/${editingRecord.id}`,
          payload,
        );
      } else {
        const path = recordType === "message" ? "messages" : "messages/events";
        response = await apiRequest.post(`/api/${path}/create`, payload);
      }

      setDialogOpen(false);
      setEditingRecord(null);
      setForm(EMPTY_FORM);
      if (recordType === "message") {
        setSelectedMessageId(response.data?._id || "");
        setMessageDetailOpen(Boolean(response.data?._id));
      } else {
        setSelectedEventId(response.data?._id || "");
        setEventDetailOpen(Boolean(response.data?._id));
      }
      await fetchRecords();
      const action = editingRecord ? "Edited" : "Added";
      await logRecordActivity(
        `${action} school ${recordType} "${title}".`,
        `${recordType === "message" ? "Message" : "Event"} ${editingRecord ? "updated" : "created"}.`,
      );
    } catch (requestError) {
      setError(
        getRecordError(
          requestError,
          `${recordType === "message" ? "Message" : "Event"} could not be saved.`,
        ),
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget?.record?._id) return;
    const { type, record } = deleteTarget;
    setLoading(true);
    setError("");
    try {
      const endpoint = type === "message" ? "messages" : "messages/events";
      await apiRequest.delete(`/api/${endpoint}/delete/${record._id}`);
      if (type === "message") {
        setSelectedMessageId("");
        setMessageDetailOpen(false);
      } else {
        setSelectedEventId("");
        setEventDetailOpen(false);
      }
      setDeleteTarget(null);
      await fetchRecords();
      await logRecordActivity(
        `Deleted school ${type} "${record.title || "Untitled"}".`,
        `${type === "message" ? "Message" : "Event"} deleted.`,
      );
    } catch (requestError) {
      setError(
        getRecordError(
          requestError,
          `${type === "message" ? "Message" : "Event"} could not be deleted.`,
        ),
      );
      setDeleteTarget(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Header
        title="Messages & Events"
        subtitle={`Manage school messages and upcoming events${user?.school_name ? ` for ${user.school_name}` : ""}.`}
      />
      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError("")}>
          {error}
        </Alert>
      )}

      <Grid container spacing={3}>
        <Grid item xs={12} md={6}>
          <Card sx={{ borderRadius: 3, p: { xs: 2, md: 2.5 }, minHeight: 420 }}>
            <Stack spacing={2}>
              <Stack
                direction={{ xs: "column", sm: "row" }}
                spacing={1}
                alignItems={{ sm: "center" }}
                justifyContent="space-between"
              >
                <Typography variant="h6" fontWeight={800}>Messages</Typography>
                <Button
                  variant="contained"
                  startIcon={<AddOutlinedIcon />}
                  onClick={() => openCompose("message")}
                >
                  + Create Message
                </Button>
              </Stack>
              <Divider />
              {messageDetailOpen && selectedMessage ? (
                <Stack spacing={2}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <IconButton
                      aria-label="Back to messages"
                      onClick={() => setMessageDetailOpen(false)}
                    >
                      <ArrowBackIcon />
                    </IconButton>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography variant="h5" fontWeight={800} sx={{ overflowWrap: "anywhere" }}>
                        {selectedMessage.title}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {formatDate(selectedMessage.createdAt, true)}
                      </Typography>
                    </Box>
                    <IconButton aria-label="Edit message" onClick={() => openCompose("message", selectedMessage)}>
                      <EditOutlinedIcon />
                    </IconButton>
                    <IconButton
                      aria-label="Delete message"
                      color="error"
                      onClick={() => setDeleteTarget({ type: "message", record: selectedMessage })}
                    >
                      <DeleteOutlineIcon />
                    </IconButton>
                  </Stack>
                  <Divider />
                  <Typography sx={{ whiteSpace: "pre-wrap", lineHeight: 1.8 }}>
                    {selectedMessage.content}
                  </Typography>
                </Stack>
              ) : (
                <Stack spacing={1}>
                  <TextField
                    size="small"
                    fullWidth
                    label="Search messages"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start">
                          <SearchOutlinedIcon fontSize="small" />
                        </InputAdornment>
                      ),
                    }}
                  />
                  {fetching ? (
                    <Typography color="text.secondary" sx={{ p: 3, textAlign: "center" }}>
                      Loading messages…
                    </Typography>
                  ) : (
                    <List disablePadding>
                      {filteredMessages.map((message) => (
                        <ListItem key={message._id} disablePadding>
                          <ListItemButton
                            onClick={() => {
                              setSelectedMessageId(message._id);
                              setMessageDetailOpen(true);
                            }}
                            sx={{ borderRadius: 2, mt: 0.5 }}
                          >
                            <ListItemText
                              primary={message.title}
                              secondary={
                                <>
                                  <Typography component="span" variant="body2" color="text.secondary">
                                    {(message.content || "").slice(0, 100)}
                                    {(message.content || "").length > 100 ? "…" : ""}
                                  </Typography>
                                  <Typography component="span" variant="caption" display="block" color="text.secondary">
                                    {formatDate(message.createdAt, true)}
                                  </Typography>
                                </>
                              }
                              primaryTypographyProps={{ fontWeight: 700 }}
                            />
                          </ListItemButton>
                        </ListItem>
                      ))}
                      {!filteredMessages.length && (
                        <Typography color="text.secondary" sx={{ p: 3, textAlign: "center" }}>
                          No messages found.
                        </Typography>
                      )}
                    </List>
                  )}
                </Stack>
              )}
            </Stack>
          </Card>
        </Grid>

        <Grid item xs={12} md={6}>
          <Card sx={{ borderRadius: 3, p: { xs: 2, md: 2.5 }, minHeight: 420 }}>
            <Stack spacing={2}>
              <Stack
                direction={{ xs: "column", sm: "row" }}
                spacing={1}
                alignItems={{ sm: "center" }}
                justifyContent="space-between"
              >
                <Typography variant="h6" fontWeight={800}>Events</Typography>
                <Button
                  variant="contained"
                  startIcon={<AddOutlinedIcon />}
                  onClick={() => openCompose("event")}
                >
                  + Create Event
                </Button>
              </Stack>
              <Divider />
              {eventDetailOpen && selectedEvent ? (
                <Stack spacing={2}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <IconButton
                      aria-label="Back to events"
                      onClick={() => setEventDetailOpen(false)}
                    >
                      <ArrowBackIcon />
                    </IconButton>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography variant="h5" fontWeight={800} sx={{ overflowWrap: "anywhere" }}>
                        {selectedEvent.title}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {formatDate(selectedEvent.eventDate)}
                      </Typography>
                    </Box>
                    <IconButton aria-label="Edit event" onClick={() => openCompose("event", selectedEvent)}>
                      <EditOutlinedIcon />
                    </IconButton>
                    <IconButton
                      aria-label="Delete event"
                      color="error"
                      onClick={() => setDeleteTarget({ type: "event", record: selectedEvent })}
                    >
                      <DeleteOutlineIcon />
                    </IconButton>
                  </Stack>
                  <Divider />
                  <Typography sx={{ whiteSpace: "pre-wrap", lineHeight: 1.8 }}>
                    {selectedEvent.description}
                  </Typography>
                </Stack>
              ) : fetching ? (
                <Typography color="text.secondary" sx={{ p: 3, textAlign: "center" }}>
                  Loading events…
                </Typography>
              ) : (
                <List disablePadding>
                  {events.map((event) => (
                    <ListItem key={event._id} disablePadding>
                      <ListItemButton
                        onClick={() => {
                          setSelectedEventId(event._id);
                          setEventDetailOpen(true);
                        }}
                        sx={{ borderRadius: 2, mt: 0.5 }}
                      >
                        <EventOutlinedIcon color="primary" sx={{ mr: 1.5 }} />
                        <ListItemText
                          primary={event.title}
                          secondary={
                            <>
                              <Typography component="span" variant="caption" display="block" color="primary">
                                {formatDate(event.eventDate)}
                              </Typography>
                              <Typography component="span" variant="body2" color="text.secondary">
                                {(event.description || "").slice(0, 100)}
                                {(event.description || "").length > 100 ? "…" : ""}
                              </Typography>
                            </>
                          }
                          primaryTypographyProps={{ fontWeight: 700 }}
                        />
                      </ListItemButton>
                    </ListItem>
                  ))}
                  {!events.length && (
                    <Typography color="text.secondary" sx={{ p: 3, textAlign: "center" }}>
                      No events yet.
                    </Typography>
                  )}
                </List>
              )}
            </Stack>
          </Card>
        </Grid>
      </Grid>

      <Dialog
        open={dialogOpen}
        onClose={() => !loading && setDialogOpen(false)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>
          {dialogType === "event"
            ? editingRecord ? "Edit Event" : "Create Event"
            : editingRecord ? "Edit Message" : "Create Message"}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              autoFocus
              label="Title"
              value={form.title}
              onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
              fullWidth
            />
            {dialogType === "event" && (
              <TextField
                label="Event Date"
                type="date"
                value={form.eventDate}
                onChange={(event) => setForm((current) => ({ ...current, eventDate: event.target.value }))}
                InputLabelProps={{ shrink: true }}
                fullWidth
              />
            )}
            <TextField
              label={dialogType === "event" ? "Description" : "Message"}
              value={form.content}
              onChange={(event) => setForm((current) => ({ ...current, content: event.target.value }))}
              multiline
              minRows={5}
              fullWidth
            />
            {error && <Alert severity="error">{error}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2.5, pt: 0 }}>
          <Button onClick={() => setDialogOpen(false)} disabled={loading}>Cancel</Button>
          <Button variant="contained" onClick={handleSave} disabled={loading}>
            {loading ? "Saving…" : editingRecord ? "Save Changes" : dialogType === "event" ? "Create Event" : "Create Message"}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => !loading && setDeleteTarget(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>
          Delete this {deleteTarget?.type === "event" ? "event" : "message"}?
        </DialogTitle>
        <DialogContent>
          <Typography color="text.secondary">
            “{deleteTarget?.record?.title}” will be permanently removed.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2.5 }}>
          <Button onClick={() => setDeleteTarget(null)} disabled={loading}>Cancel</Button>
          <Button color="error" variant="contained" onClick={handleDelete} disabled={loading}>
            Delete
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={Boolean(notice)}
        autoHideDuration={6000}
        onClose={() => setNotice(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        {notice ? (
          <Alert
            severity={notice.severity}
            variant="filled"
            onClose={() => setNotice(null)}
            sx={{ width: "100%" }}
          >
            {notice.message}
          </Alert>
        ) : undefined}
      </Snackbar>
    </Box>
  );
};

export default Messages;
