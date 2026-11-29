import { useContext, useMemo, useState } from "react";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  IconButton,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import CloseIcon from "@mui/icons-material/Close";
import Header from "../../components/Header";
import useClasses from "../../hooks/useClasses";
import { AuthContext } from "../../context/AuthContext";
import { useSchool } from "../../context/SchoolContext";

const isHeadteacher = (role) =>
  ["headteacher", "admin", "super-admin"].includes(role);

const Classes = () => {
  const { user } = useContext(AuthContext);
  const {
    classes,
    schoolType,
    classesLoading,
    createClass,
    updateClass,
    deleteClass,
    logActivity,
  } = useSchool();
  const { classesData, loading, error } = useClasses();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [className, setClassName] = useState("");
  const [classLevel, setClassLevel] = useState(
    schoolType === "secondary" ? "Secondary" : "Primary",
  );
  const [classSection, setClassSection] = useState("O'Level");
  const [classPassMark, setClassPassMark] = useState("50");
  const [draftStreams, setDraftStreams] = useState([]);
  const [newStream, setNewStream] = useState("");
  const [streamInputs, setStreamInputs] = useState({});
  const [passMarkInputs, setPassMarkInputs] = useState({});
  const [feedback, setFeedback] = useState("");
  const [classToDelete, setClassToDelete] = useState(null);
  const [streamEditTarget, setStreamEditTarget] = useState(null);
  const [streamEditName, setStreamEditName] = useState("");
  const canManage = isHeadteacher(user?.role);

  const counts = useMemo(
    () =>
      new Map(
        classesData.map((item) => [String(item.name).toLowerCase(), item.studentCount]),
      ),
    [classesData],
  );

  const addDraftStream = () => {
    const stream = newStream.trim();
    if (!stream) return;
    if (draftStreams.some((item) => item.toLowerCase() === stream.toLowerCase())) {
      setFeedback("That stream has already been added.");
      return;
    }
    setDraftStreams((current) => [...current, stream]);
    setNewStream("");
    setFeedback("");
  };

  const getSecondarySection = (name) => {
    if (/^S[1-4]$/i.test(name)) return "O'Level";
    if (/^S[5-6]$/i.test(name)) return "A'Level";
    return classSection;
  };

  const handleCreateClass = async () => {
    const name = className.trim();
    const passMark = Number(classPassMark);
    if (!name) {
      setFeedback("Enter a class name.");
      return;
    }
    if (!Number.isFinite(passMark) || passMark < 0 || passMark > 100) {
      setFeedback("Enter a promotion pass mark between 0 and 100.");
      return;
    }
    if (classes.some((item) => item.name.toLowerCase() === name.toLowerCase())) {
      setFeedback("A class with that name already exists.");
      return;
    }
    try {
      await createClass({
        name,
        level: classLevel,
        section: classLevel === "Secondary" ? getSecondarySection(name) : "Primary",
        streams: draftStreams,
        passMark,
      });
    } catch (createError) {
      setFeedback(createError.response?.data?.error || createError.message || "Class could not be created.");
      return;
    }
    setDialogOpen(false);
    setClassName("");
    setClassLevel(schoolType === "secondary" ? "Secondary" : "Primary");
    setClassSection("O'Level");
    setClassPassMark("50");
    setDraftStreams([]);
    setNewStream("");
    try {
      await logActivity(`Created class ${name} with a ${passMark}% promotion pass mark`);
    } catch (activityError) {
      setFeedback(`Class created, but the activity log could not be saved: ${activityError.message}`);
      return;
    }
    setFeedback(`Class ${name} created.`);
  };

  const addClassStream = async (schoolClass) => {
    const stream = (streamInputs[schoolClass.id] || "").trim();
    if (!stream) return;
    if ((schoolClass.streams || []).some((item) => item.toLowerCase() === stream.toLowerCase())) {
      setFeedback("That stream already exists in this class.");
      return;
    }
    try {
      await updateClass(schoolClass.id, {
        streams: [...(schoolClass.streams || []), stream],
      });
    } catch (activityError) {
      setFeedback(activityError.response?.data?.error || activityError.message || "Stream could not be saved.");
      return;
    }
    setStreamInputs((current) => ({ ...current, [schoolClass.id]: "" }));
    try {
      await logActivity(`Added stream ${stream} to class ${schoolClass.name}`);
    } catch (activityError) {
      setFeedback(`Stream added, but the activity log could not be saved: ${activityError.message}`);
      return;
    }
    setFeedback(`Added ${stream} to ${schoolClass.name}.`);
  };

  const removeClassStream = async (schoolClass, stream) => {
    try {
      await updateClass(schoolClass.id, {
        streams: (schoolClass.streams || []).filter((name) => name !== stream),
      });
    } catch (updateError) {
      setFeedback(updateError.response?.data?.error || updateError.message || "Stream could not be removed.");
      return;
    }
    try {
      await logActivity(`Removed stream ${stream} from class ${schoolClass.name}`);
      setFeedback(`Removed ${stream} from ${schoolClass.name}.`);
    } catch (activityError) {
      setFeedback(`Stream removed, but the activity log could not be saved: ${activityError.message}`);
    }
  };

  const saveStreamEdit = async () => {
    if (!streamEditTarget) return;
    const streamName = streamEditName.trim();
    if (!streamName) {
      setFeedback("Enter a stream name.");
      return;
    }
    if (
      streamEditTarget.schoolClass.streams.some(
        (stream) =>
          stream !== streamEditTarget.stream &&
          stream.toLowerCase() === streamName.toLowerCase(),
      )
    ) {
      setFeedback("That stream already exists in this class.");
      return;
    }
    const streams = streamEditTarget.schoolClass.streams.map((stream) =>
      stream === streamEditTarget.stream ? streamName : stream,
    );
    try {
      await updateClass(streamEditTarget.schoolClass.id, { streams });
      setStreamEditTarget(null);
      setFeedback(`Renamed stream to ${streamName}.`);
    } catch (editError) {
      setFeedback(editError.response?.data?.error || editError.message || "Stream could not be renamed.");
    }
  };

  const saveClassPassMark = async (schoolClass) => {
    const rawPassMark = passMarkInputs[schoolClass.id];
    const passMark = Number(rawPassMark ?? schoolClass.passMark ?? 50);
    if (!Number.isFinite(passMark) || passMark < 0 || passMark > 100) {
      setFeedback("Enter a promotion pass mark between 0 and 100.");
      return;
    }
    try {
      await updateClass(schoolClass.id, { passMark });
    } catch (activityError) {
      setFeedback(activityError.response?.data?.error || activityError.message || "Pass mark could not be saved.");
      return;
    }
    setPassMarkInputs((current) => {
      const next = { ...current };
      delete next[schoolClass.id];
      return next;
    });
    try {
      await logActivity(
        `Set class ${schoolClass.name} promotion pass mark to ${passMark}%`,
      );
      setFeedback(`Promotion pass mark for ${schoolClass.name} saved.`);
    } catch (activityError) {
      setFeedback(`Pass mark saved, but the activity log could not be saved: ${activityError.message}`);
    }
  };

  const confirmDeleteClass = async () => {
    if (!classToDelete) return;
    try {
      await deleteClass(classToDelete.id);
    } catch (deleteError) {
      setFeedback(deleteError.response?.data?.error || deleteError.message || "Class could not be deleted.");
      return;
    }
    const deletedName = classToDelete.name;
    setClassToDelete(null);
    try {
      await logActivity(`Deleted class ${deletedName}`);
      setFeedback(`Class ${deletedName} deleted.`);
    } catch (activityError) {
      setFeedback(`Class deleted, but the activity log could not be saved: ${activityError.message}`);
    }
  };

  const classGroups = schoolType === "secondary"
    ? [
        {
          title: "O'Level",
          classes: classes.filter(
            (item) =>
              item.section === "O'Level" || /^S[1-4]$/i.test(item.name),
          ),
        },
        {
          title: "A'Level",
          classes: classes.filter(
            (item) =>
              item.section === "A'Level" || /^S[5-6]$/i.test(item.name),
          ),
        },
        {
          title: "Other Secondary Classes",
          classes: classes.filter(
            (item) =>
              !item.section?.includes("Level") &&
              !/^S[1-6]$/i.test(item.name),
          ),
        },
      ].filter((group) => group.classes.length > 0)
    : [{ title: "", classes }];

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Header
        title="Classes"
        subtitle="Manage classes, streams, and enrolment."
        action={
          canManage ? (
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => {
                setFeedback("");
                setClassLevel(schoolType === "secondary" ? "Secondary" : "Primary");
                setDialogOpen(true);
              }}
              disabled={classesLoading}
            >
              New Class
            </Button>
          ) : null
        }
      />

      {error && <Alert severity="warning" sx={{ mb: 2 }}>{error}</Alert>}
      {feedback && !dialogOpen && <Alert severity="info" sx={{ mb: 2 }}>{feedback}</Alert>}
      {(loading || classesLoading) && <Typography color="text.secondary" sx={{ mb: 2 }}>Loading classes and enrolment counts…</Typography>}

      {classGroups.map((group) => (
        <Box key={group.title || "primary-classes"} sx={{ mb: 3 }}>
          {group.title && <Typography variant="h6" fontWeight={700} sx={{ mb: 1.5 }}>{group.title}</Typography>}
          <Grid container spacing={3}>
            {group.classes.map((schoolClass) => {
              const isPrimary = schoolClass.level === "Primary";
              return (
                <Grid item xs={12} sm={6} md={4} key={schoolClass.id}>
                  <Card sx={{ borderRadius: 3, height: "100%" }}>
                    <CardContent sx={{ p: 2.5 }}>
                      <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 2 }}>
                        <Avatar sx={{ bgcolor: isPrimary ? "#eef2ff" : "#e0f2fe", color: isPrimary ? "#4f46e5" : "#0369a1" }}>
                          {schoolClass.name.charAt(0)}
                        </Avatar>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography variant="h6" fontWeight={700}>Class {schoolClass.name}</Typography>
                          <Chip size="small" label={schoolClass.level} color={isPrimary ? "primary" : "info"} />
                        </Box>
                        <Typography color="text.secondary" variant="body2">
                          {counts.get(schoolClass.name.toLowerCase()) || 0} students
                        </Typography>
                        {canManage && (
                          <Button
                            color="error"
                            size="small"
                            onClick={() => setClassToDelete(schoolClass)}
                            disabled={classesLoading}
                          >
                            Delete
                          </Button>
                        )}
                      </Stack>
                      <Typography variant="subtitle2" sx={{ mb: 1 }}>Streams</Typography>
                      <Stack direction="row" spacing={0.75} useFlexGap flexWrap="wrap" sx={{ mb: canManage ? 2 : 0, minHeight: 32 }}>
                        {(schoolClass.streams || []).map((stream) => (
                          <Chip
                            key={stream}
                            size="small"
                            label={stream}
                            onClick={canManage && !classesLoading ? () => {
                              setStreamEditTarget({ schoolClass, stream });
                              setStreamEditName(stream);
                            } : undefined}
                            onDelete={canManage && !classesLoading ? () => removeClassStream(schoolClass, stream) : undefined}
                          />
                        ))}
                        {!schoolClass.streams?.length && (
                          <Typography variant="body2" color="text.secondary">No streams configured</Typography>
                        )}
                      </Stack>
                      {canManage && (
                        <Stack spacing={2}>
                          <Stack direction="row" spacing={1}>
                            <TextField
                              size="small"
                              fullWidth
                              label="Add stream"
                              value={streamInputs[schoolClass.id] || ""}
                              onChange={(event) =>
                                setStreamInputs((current) => ({
                                  ...current,
                                  [schoolClass.id]: event.target.value,
                                }))
                              }
                              onKeyDown={(event) => {
                                if (event.key === "Enter") {
                                  event.preventDefault();
                                  addClassStream(schoolClass);
                                }
                              }}
                              disabled={classesLoading}
                            />
                            <IconButton
                              color="primary"
                              aria-label={`Add stream to ${schoolClass.name}`}
                              onClick={() => addClassStream(schoolClass)}
                              disabled={classesLoading}
                            >
                              <AddIcon />
                            </IconButton>
                          </Stack>
                          <Stack direction="row" spacing={1} alignItems="center">
                            <TextField
                              size="small"
                              type="number"
                              label="Promotion pass mark (%)"
                              value={
                                passMarkInputs[schoolClass.id] ??
                                schoolClass.passMark ??
                                50
                              }
                              inputProps={{ min: 0, max: 100 }}
                              onChange={(event) =>
                                setPassMarkInputs((current) => ({
                                  ...current,
                                  [schoolClass.id]: event.target.value,
                                }))
                              }
                              disabled={classesLoading}
                            />
                            <Button
                              size="small"
                              variant="outlined"
                              onClick={() => saveClassPassMark(schoolClass)}
                              disabled={classesLoading}
                            >
                              Save
                            </Button>
                          </Stack>
                        </Stack>
                      )}
                    </CardContent>
                  </Card>
                </Grid>
              );
            })}
          </Grid>
        </Box>
      ))}

      {!loading && !classesLoading && classes.length === 0 && (
        <Box sx={{ py: 6, textAlign: "center" }}>
          <Typography color="text.secondary">No classes are configured yet.</Typography>
        </Box>
      )}

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Create a class</DialogTitle>
        <DialogContent>
          {feedback && <Alert severity="info" sx={{ mb: 2 }}>{feedback}</Alert>}
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              autoFocus
              label="Class name"
              placeholder="e.g. P.1 or S.1"
              value={className}
              onChange={(event) => setClassName(event.target.value)}
              fullWidth
            />
            <TextField
              select
              label="School level"
              value={classLevel}
              onChange={(event) => setClassLevel(event.target.value)}
              fullWidth
            >
              <MenuItem value="Primary">Primary</MenuItem>
              <MenuItem value="Secondary">Secondary</MenuItem>
            </TextField>
            {classLevel === "Secondary" && (
              <TextField
                select
                label="Secondary section"
                value={classSection}
                onChange={(event) => setClassSection(event.target.value)}
                fullWidth
              >
                <MenuItem value="O'Level">O&apos;Level</MenuItem>
                <MenuItem value="A'Level">A&apos;Level</MenuItem>
              </TextField>
            )}
            <TextField
              type="number"
              label="Promotion pass mark (%)"
              value={classPassMark}
              onChange={(event) => setClassPassMark(event.target.value)}
              inputProps={{ min: 0, max: 100 }}
              helperText="Class-specific minimum average required for promotion."
              fullWidth
            />
            <Stack direction="row" spacing={1}>
              <TextField
                label="Add a stream (optional)"
                value={newStream}
                onChange={(event) => setNewStream(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    addDraftStream();
                  }
                }}
                fullWidth
              />
              <Button variant="outlined" onClick={addDraftStream}>Add</Button>
            </Stack>
            <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
              {draftStreams.map((stream) => (
                <Chip
                  key={stream}
                  label={stream}
                  onDelete={() => setDraftStreams((current) => current.filter((item) => item !== stream))}
                  deleteIcon={<CloseIcon />}
                />
              ))}
            </Stack>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2.5, pt: 0 }}>
          <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleCreateClass}>Create Class</Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={Boolean(classToDelete)}
        onClose={() => setClassToDelete(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Delete class?</DialogTitle>
        <DialogContent>
          <Typography>
            Delete class {classToDelete?.name}? This will remove its saved streams and promotion pass mark.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setClassToDelete(null)}>Cancel</Button>
          <Button color="error" variant="contained" onClick={confirmDeleteClass}>
            Delete Class
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={Boolean(streamEditTarget)}
        onClose={() => setStreamEditTarget(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Edit stream</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            fullWidth
            label="Stream name"
            value={streamEditName}
            onChange={(event) => setStreamEditName(event.target.value)}
            sx={{ mt: 1 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setStreamEditTarget(null)}>Cancel</Button>
          <Button variant="contained" onClick={saveStreamEdit}>Save</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default Classes;
