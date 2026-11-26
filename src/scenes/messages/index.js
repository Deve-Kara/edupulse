import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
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
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import MessageOutlinedIcon from "@mui/icons-material/MessageOutlined";
import SearchOutlinedIcon from "@mui/icons-material/SearchOutlined";
import { AuthContext } from "../../context/AuthContext";
import { apiRequest } from "../../api";
import Header from "../../components/Header";
import { useSchool } from "../../context/SchoolContext";

const EMPTY_FORM = { title: "", content: "" };

const Messages = () => {
  const { user } = useContext(AuthContext);
  const { logActivity } = useSchool();
  const [messages, setMessages] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [selectedId, setSelectedId] = useState("");
  const [editingId, setEditingId] = useState("");
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(null);
  const notify = (message, severity = "success") =>
    setNotice({ message, severity });

  const logMessageActivity = async (action, successMessage) => {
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

  const fetchMessages = useCallback(async () => {
    if (!user?.school_id) return;
    setFetching(true);
    setError("");
    try {
      const response = await apiRequest.get(`/api/messages/get/${user.school_id}`);
      const records = Array.isArray(response.data) ? response.data : [];
      setMessages(records);
      setSelectedId((current) =>
        records.some((message) => message._id === current)
          ? current
          : records[0]?._id || "",
      );
    } catch (requestError) {
      setError(
        requestError.response?.data?.error ||
          requestError.response?.data?.message ||
          "Messages could not be loaded.",
      );
    } finally {
      setFetching(false);
    }
  }, [user?.school_id]);

  useEffect(() => {
    fetchMessages();
  }, [fetchMessages]);

  const filteredMessages = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return messages;
    return messages.filter((message) =>
      `${message.title || ""} ${message.content || ""}`
        .toLowerCase()
        .includes(query),
    );
  }, [messages, search]);
  const selectedMessage = messages.find((message) => message._id === selectedId);

  const openCompose = (message = null) => {
    setError("");
    setNotice(null);
    setEditingId(message?._id || "");
    setForm(
      message
        ? { title: message.title || "", content: message.content || "" }
        : EMPTY_FORM,
    );
    setDialogOpen(true);
  };

  const handleSave = async () => {
    const title = form.title.trim();
    const content = form.content.trim();
    if (!title || !content) {
      setError("Enter both a title and message.");
      return;
    }
    if (!user?.school_name) {
      setError("School information is unavailable; the message was not saved.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      if (editingId) {
        await apiRequest.put(`/api/messages/update/${editingId}`, {
          title,
          content,
        });
      } else {
        await apiRequest.post("/api/messages/create", {
          title,
          content,
          school_name: user.school_name,
        });
      }
      setDialogOpen(false);
      setEditingId("");
      setForm(EMPTY_FORM);
      await fetchMessages();
      await logMessageActivity(
        editingId ? `Edited school message "${title}".` : `Added school message "${title}".`,
        editingId ? "Message updated." : "Message created.",
      );
    } catch (requestError) {
      setError(
        requestError.response?.data?.error ||
          requestError.response?.data?.message ||
          "Message could not be saved.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget?._id) return;
    setLoading(true);
    setError("");
    try {
      await apiRequest.delete(`/api/messages/delete/${deleteTarget._id}`);
      if (selectedId === deleteTarget._id) setSelectedId("");
      setDeleteTarget(null);
      await fetchMessages();
      await logMessageActivity(
        `Deleted school message "${deleteTarget.title || "Untitled"}".`,
        "Message deleted.",
      );
    } catch (requestError) {
      setError(
        requestError.response?.data?.error ||
          requestError.response?.data?.message ||
          "Message could not be deleted.",
      );
      setDeleteTarget(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Header
        title="Messages"
        subtitle={`Compose and manage school messages${user?.school_name ? ` for ${user.school_name}` : ""}.`}
        action={
          <Button
            variant="contained"
            startIcon={<AddOutlinedIcon />}
            onClick={() => openCompose()}
          >
            Add Message
          </Button>
        }
      />
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError("")}>{error}</Alert>}

      <Grid container spacing={3}>
        <Grid item xs={12} md={5}>
          <Card sx={{ borderRadius: 3, p: { xs: 2, md: 2.5 }, minHeight: 420 }}>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2 }}>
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
              <Chip size="small" label={filteredMessages.length} />
            </Stack>
            <Divider />
            {fetching ? (
              <Typography color="text.secondary" sx={{ p: 3, textAlign: "center" }}>
                Loading messages…
              </Typography>
            ) : (
              <List disablePadding>
                {filteredMessages.map((message) => (
                  <ListItem key={message._id} disablePadding>
                    <ListItemButton
                      selected={message._id === selectedId}
                      onClick={() => setSelectedId(message._id)}
                      sx={{ borderRadius: 2, mt: 1, pr: 1.5 }}
                    >
                      <ListItemText
                        primary={message.title}
                        secondary={
                          <>
                            <Typography component="span" variant="body2" color="text.secondary">
                              {(message.content || "").slice(0, 90)}
                              {(message.content || "").length > 90 ? "…" : ""}
                            </Typography>
                            <Typography component="span" variant="caption" display="block" color="text.secondary">
                              {message.createdAt
                                ? new Date(message.createdAt).toLocaleString()
                                : "Date unavailable"}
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
          </Card>
        </Grid>
        <Grid item xs={12} md={7}>
          <Card sx={{ borderRadius: 3, p: { xs: 2, md: 3 }, minHeight: 420 }}>
            {selectedMessage ? (
              <Stack spacing={2}>
                <Stack direction="row" alignItems="flex-start" spacing={1}>
                  <MessageOutlinedIcon color="primary" sx={{ mt: 0.4 }} />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="h5" fontWeight={800} sx={{ overflowWrap: "anywhere" }}>
                      {selectedMessage.title}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {selectedMessage.createdAt
                        ? new Date(selectedMessage.createdAt).toLocaleString()
                        : "Date unavailable"}
                    </Typography>
                  </Box>
                  <IconButton
                    aria-label="Edit message"
                    onClick={() => openCompose(selectedMessage)}
                  >
                    <EditOutlinedIcon />
                  </IconButton>
                  <IconButton
                    aria-label="Delete message"
                    color="error"
                    onClick={() => setDeleteTarget(selectedMessage)}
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
              <Box sx={{ py: 8, textAlign: "center" }}>
                <MessageOutlinedIcon color="disabled" sx={{ fontSize: 44, mb: 1 }} />
                <Typography color="text.secondary">
                  Select a message to view or manage it.
                </Typography>
              </Box>
            )}
          </Card>
        </Grid>
      </Grid>

      <Dialog
        open={dialogOpen}
        onClose={() => !loading && setDialogOpen(false)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>{editingId ? "Edit Message" : "Compose Message"}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              autoFocus
              label="Title"
              value={form.title}
              onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
              fullWidth
            />
            <TextField
              label="Message"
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
            {loading ? "Saving…" : editingId ? "Save Changes" : "Create Message"}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => !loading && setDeleteTarget(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Delete this message?</DialogTitle>
        <DialogContent>
          <Typography color="text.secondary">
            “{deleteTarget?.title}” will be permanently removed.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2.5 }}>
          <Button onClick={() => setDeleteTarget(null)} disabled={loading}>Keep Message</Button>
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
