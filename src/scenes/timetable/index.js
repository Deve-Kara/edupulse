import {
  Box,
  Typography,
  Button,
  TextField,
  useTheme,
  InputBase,
  IconButton,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Stack,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Paper,
  Snackbar,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Grid,
  Card,
  CardContent,
  Alert,
  Chip,
} from "@mui/material";
import { useState, useEffect, useContext, useCallback, useMemo } from "react";
import { AuthContext } from "../../context/AuthContext";
import { apiRequest } from "../../api";
import { useSchool } from "../../context/SchoolContext";
import { tokens } from "../../theme";
import SearchIcon from "@mui/icons-material/Search";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import SaveIcon from "@mui/icons-material/Save";
import CloseIcon from "@mui/icons-material/Close";
import CheckIcon from "@mui/icons-material/Check";
import Header from "../../components/Header";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import DownloadIcon from "@mui/icons-material/Download";
import PrintOutlinedIcon from "@mui/icons-material/PrintOutlined";

const GENERATOR_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const normalizedReference = (value) => {
  const raw =
    value && typeof value === "object"
      ? value._id || value.id || value.code || value.name
      : value;
  return String(raw || "").trim().toLowerCase();
};
const matchesReference = (reference, record) => {
  const normalized = normalizedReference(reference);
  return Boolean(
    normalized &&
      [record?.id, record?._id, record?.code, record?.name].some(
        (value) => normalizedReference(value) === normalized,
      ),
  );
};
const matchesTeacherReference = (reference, teacher) => {
  const normalized = normalizedReference(reference);
  return [
    teacher?._id,
    teacher?.id,
    teacher?.userId?._id,
    teacher?.userId,
  ]
    .filter(Boolean)
    .some((value) => normalizedReference(value) === normalized);
};
const formatTime = (minutes) =>
  `${String(Math.floor(minutes / 60) % 24).padStart(2, "0")}:${String(
    minutes % 60,
  ).padStart(2, "0")}`;
const parseTime = (prompt) => {
  const match = prompt.match(
    /\b(?:start(?:s|ing)?(?:\s+at)?|from)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i,
  );
  if (!match) return 8 * 60;
  let hour = Number(match[1]);
  const minute = Number(match[2] || 0);
  const meridiem = String(match[3] || "").toLowerCase();
  if (meridiem === "pm" && hour < 12) hour += 12;
  if (meridiem === "am" && hour === 12) hour = 0;
  return hour * 60 + minute;
};
const getGeneratorSettings = (prompt) => {
  const periodsMatch = prompt.match(/\b(\d+)\s+(?:periods?|lessons?|slots?)\b/i);
  const durationMatch =
    prompt.match(/(\d+)\s*(?:minutes?|mins?)\s*(?:periods?|lessons?)/i) ||
    prompt.match(/(?:periods?|lessons?)\s*(?:of|lasting)?\s*(\d+)\s*(?:minutes?|mins?)/i);
  return {
    periodCount: Math.min(10, Math.max(1, Number(periodsMatch?.[1] || 6))),
    duration: Math.min(120, Math.max(20, Number(durationMatch?.[1] || 50))),
    start: parseTime(prompt),
  };
};

const Timetable = () => {
  const theme = useTheme();
  const colors = tokens(theme.palette.mode);
  const { user } = useContext(AuthContext);
  const {
    classes: schoolClasses,
    subjects: schoolSubjects,
    teacherAssignments,
    logActivity,
  } = useSchool();
  const canManage = ["headteacher", "admin", "super-admin"].includes(user?.role);

  const [timetables, setTimetables] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [open, setOpen] = useState(false);
  const [editingTimetable, setEditingTimetable] = useState(null);
  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [dayFilter, setDayFilter] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const [generatorPrompt, setGeneratorPrompt] = useState("");
  const [timetableDraft, setTimetableDraft] = useState([]);
  const [editingSlotId, setEditingSlotId] = useState("");
  const [toast, setToast] = useState({ open: false, severity: "success", message: "" });
  const [draftError, setDraftError] = useState("");

  const [timetableData, setTimetableData] = useState({
    classLevel: "",
    day: "",
    periods: [
      {
        subject: "",
        teacher: "",
        startTime: "",
        endTime: "",
        room: "",
      },
    ],
  });

  const days = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
  ];

  const classLevels = useMemo(
    () => schoolClasses.map((schoolClass) => schoolClass.name).filter(Boolean),
    [schoolClasses],
  );
  const notify = (message, severity = "success") =>
    setToast({ open: true, severity, message });

  const fetchTimetables = useCallback(async () => {
    try {
      setLoading(true);
      const response = await apiRequest.get(
        `/api/timetable?classLevel=${encodeURIComponent(classFilter)}&day=${encodeURIComponent(dayFilter)}`,
      );
      setTimetables(
        Array.isArray(response.data?.timetables) ? response.data.timetables : [],
      );
    } catch (err) {
      setError(err.response?.data?.error || "Failed to fetch timetables");
    } finally {
      setLoading(false);
    }
  }, [classFilter, dayFilter]);

  const fetchTeachers = useCallback(async () => {
    try {
      const response = await apiRequest.get(
        "/api/timetable/teachers",
      );
      setTeachers(
        Array.isArray(response.data?.teachers) ? response.data.teachers : [],
      );
    } catch (err) {
      setError(
        err.response?.data?.error || "Failed to fetch teachers",
      );
    }
  }, []);

  useEffect(() => {
    fetchTimetables();
    fetchTeachers();
  }, [fetchTimetables, fetchTeachers]);

  const getClassAssignments = (schoolClass) =>
    (Array.isArray(teacherAssignments) ? teacherAssignments : []).filter(
      (assignment) => matchesReference(assignment.classId, schoolClass),
    );

  const getClassTeachers = (classId) => {
    const schoolClass = schoolClasses.find((item) =>
      matchesReference(classId, item),
    );
    if (!schoolClass) return teachers;
    const assignedIds = getClassAssignments(schoolClass)
      .map((assignment) => normalizedReference(assignment.teacherId))
      .filter(Boolean);
    if (!assignedIds.length) return teachers;
    return teachers.filter((teacher) =>
      assignedIds.some((id) => matchesTeacherReference(id, teacher)),
    );
  };

  const handleGenerateDraft = () => {
    setDraftError("");
    if (!canManage) return;
    if (!generatorPrompt.trim()) {
      setDraftError("Describe the timetable preferences before generating a draft.");
      return;
    }
    if (!schoolClasses.length || !schoolSubjects.length) {
      setDraftError("Configure at least one class and one subject before generating a timetable.");
      return;
    }

    const { periodCount, duration, start } = getGeneratorSettings(generatorPrompt);
    const nextDraft = schoolClasses.map((schoolClass, classIndex) => {
      const allocations = getClassAssignments(schoolClass)
        .map((assignment) => {
          const subject = schoolSubjects.find((item) =>
            matchesReference(assignment.subjectId, item),
          );
          const teacher = teachers.find((item) =>
            matchesTeacherReference(assignment.teacherId, item),
          );
          return subject
            ? {
                subjectId: subject.id || subject._id || subject.code || subject.name,
                subjectName: subject.name,
                teacherId: normalizedReference(assignment.teacherId),
                teacherName:
                  teacher?.name ||
                  assignment.teacherId?.name ||
                  (assignment.teacherId ? "Assigned teacher" : ""),
              }
            : null;
        })
        .filter(Boolean);
      const fallbackSubjects = schoolSubjects.map((subject) => ({
        subjectId: subject.id || subject._id || subject.code || subject.name,
        subjectName: subject.name,
        teacherId: "",
        teacherName: "",
      }));
      const options = allocations.length ? allocations : fallbackSubjects;
      const daysForClass = GENERATOR_DAYS.map((day, dayIndex) => {
        let previousSubject = "";
        const slots = Array.from({ length: periodCount }, (_, periodIndex) => {
          let selected = options[(classIndex + dayIndex + periodIndex) % options.length];
          if (
            options.length > 1 &&
            normalizedReference(selected.subjectName) === previousSubject
          ) {
            selected = options[(classIndex + dayIndex + periodIndex + 1) % options.length];
          }
          previousSubject = normalizedReference(selected.subjectName);
          const startMinute = start + periodIndex * duration;
          return {
            id: `${schoolClass.id || schoolClass.name}-${day}-${periodIndex}`,
            ...selected,
            startTime: formatTime(startMinute),
            endTime: formatTime(startMinute + duration),
          };
        });
        return { day, slots };
      });
      return {
        classId: schoolClass.id || schoolClass._id || schoolClass.name,
        className: schoolClass.name,
        days: daysForClass,
      };
    });

    setTimetableDraft(nextDraft);
    setEditingSlotId("");
    notify(`Draft generated for ${schoolClasses.length} classes, Monday to Friday.`);
  };

  const updateDraftSlot = (slotId, field, value) => {
    setTimetableDraft((current) =>
      current.map((classDraft) => ({
        ...classDraft,
        days: classDraft.days.map((day) => ({
          ...day,
          slots: day.slots.map((slot) => {
            if (slot.id !== slotId) return slot;
            if (field === "subjectId") {
              const subject = schoolSubjects.find((item) =>
                matchesReference(value, item),
              );
              return {
                ...slot,
                subjectId: value,
                subjectName: subject?.name || "",
              };
            }
            if (field === "teacherId") {
              const teacher = teachers.find((item) =>
                matchesTeacherReference(value, item),
              );
              return {
                ...slot,
                teacherId: value,
                teacherName: teacher?.name || "",
              };
            }
            return { ...slot, [field]: value };
          }),
        })),
      })),
    );
  };

  const handleDownloadDraft = async () => {
    const slots = timetableDraft.flatMap((classDraft) =>
      classDraft.days.flatMap((day) =>
        day.slots.map((slot) => ({
          Class: classDraft.className,
          Day: day.day,
          Start: slot.startTime,
          End: slot.endTime,
          Subject: slot.subjectName,
          Teacher: slot.teacherName || "Unassigned",
        })),
      ),
    );
    if (!slots.length) {
      notify("Generate a timetable draft before exporting.", "warning");
      return;
    }
    try {
      await logActivity(
        `Exported a generated timetable draft for ${timetableDraft.length} classes.`,
      );
      const columns = Object.keys(slots[0]);
      const csv = [
        columns.join(","),
        ...slots.map((row) =>
          columns
            .map((column) => `"${String(row[column] || "").replace(/"/g, '""')}"`)
            .join(","),
        ),
      ].join("\r\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `edupulse-timetable-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
      notify("Timetable exported as CSV.");
    } catch (exportError) {
      notify(
        exportError.response?.data?.message ||
          exportError.message ||
          "The timetable export could not be logged.",
        "error",
      );
    }
  };

  const handlePrintDraft = async () => {
    if (!timetableDraft.length) {
      notify("Generate a timetable draft before printing.", "warning");
      return;
    }
    try {
      await logActivity(
        `Printed a generated timetable draft for ${timetableDraft.length} classes.`,
      );
      window.print();
      notify("Print request logged.");
    } catch (printError) {
      notify(
        printError.response?.data?.message ||
          printError.message ||
          "The print action could not be logged.",
        "error",
      );
    }
  };

  const handleClickOpen = () => {
    if (!canManage) return;
    setOpen(true);
    setEditingTimetable(null);
    setTimetableData({
      classLevel: "",
      day: "",
      periods: [
        {
          subject: "",
          teacher: "",
          startTime: "",
          endTime: "",
          room: "",
        },
      ],
    });
  };

  const handleClose = () => {
    setOpen(false);
    setEditingTimetable(null);
    setError("");
    setSuccess("");
  };

  const handleSave = async () => {
    if (!canManage) return;
    try {
      setError("");
      setSuccess("");

      // Validate required fields
      if (!timetableData.classLevel || !timetableData.day) {
        setError("Class level and day are required");
        return;
      }

      if (timetableData.periods.length === 0) {
        setError("At least one period is required");
        return;
      }

      // Validate periods
      for (let i = 0; i < timetableData.periods.length; i++) {
        const period = timetableData.periods[i];
        if (
          !period.subject ||
          !period.teacher ||
          !period.startTime ||
          !period.endTime
        ) {
          setError(
            `Period ${i + 1}: Subject, teacher, start time, and end time are required`,
          );
          return;
        }
      }

      const dataToSend = {
        school_name: user?.school_name,
        ...timetableData,
      };

      if (editingTimetable) {
        await apiRequest.put(
          `/api/timetable/${editingTimetable._id}`,
          dataToSend,
        );
        setSuccess("Timetable updated successfully!");
      } else {
        await apiRequest.post("/api/timetable", dataToSend);
        setSuccess("Timetable created successfully!");
      }

      fetchTimetables();
      setTimeout(() => {
        handleClose();
      }, 1500);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to save timetable");
    }
  };

  const handleEdit = (timetable) => {
    if (!canManage) return;
    setEditingTimetable(timetable);
    setTimetableData({
      classLevel: timetable.classLevel,
      day: timetable.day,
      periods: timetable.periods.map((period) => ({
        ...period,
        teacher: period.teacher?._id || period.teacher,
      })),
    });
    setOpen(true);
  };

  const handleDelete = async (id) => {
    if (!canManage) return;
    if (window.confirm("Are you sure you want to delete this timetable?")) {
      try {
        await apiRequest.delete(`/api/timetable/${id}`);
        setSuccess("Timetable deleted successfully!");
        fetchTimetables();
        setTimeout(() => setSuccess(""), 3000);
      } catch (err) {
        setError(err.response?.data?.error || "Failed to delete timetable");
      }
    }
  };

  const addPeriod = () => {
    setTimetableData({
      ...timetableData,
      periods: [
        ...timetableData.periods,
        {
          subject: "",
          teacher: "",
          startTime: "",
          endTime: "",
          room: "",
        },
      ],
    });
  };

  const removePeriod = (index) => {
    const newPeriods = timetableData.periods.filter((_, i) => i !== index);
    setTimetableData({
      ...timetableData,
      periods: newPeriods,
    });
  };

  const updatePeriod = (index, field, value) => {
    const newPeriods = [...timetableData.periods];
    newPeriods[index][field] = value;
    setTimetableData({
      ...timetableData,
      periods: newPeriods,
    });
  };

  const filteredTimetables = timetables.filter((timetable) => {
    const matchesSearch =
      String(timetable.classLevel || "").toLowerCase().includes(search.toLowerCase()) ||
      String(timetable.day || "").toLowerCase().includes(search.toLowerCase());
    return matchesSearch;
  });

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Header
        title="Timetable Management"
        subtitle="Create and manage class timetables for your school."
        action={canManage ? (
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={handleClickOpen}
          >
            + New Timetable
          </Button>
        ) : null}
      />

      <style>
        {`@media print {
          body * { visibility: hidden !important; }
          #timetable-draft-print, #timetable-draft-print * { visibility: visible !important; }
          #timetable-draft-print { position: absolute; inset: 0; width: 100%; }
          .timetable-no-print { display: none !important; }
        }`}
      </style>
      <Card sx={{ borderRadius: 3, mb: 3, overflow: "hidden" }}>
        <CardContent sx={{ p: { xs: 2, md: 3 } }}>
          <Stack
            direction={{ xs: "column", md: "row" }}
            justifyContent="space-between"
            alignItems={{ md: "center" }}
            spacing={2}
            className="timetable-no-print"
          >
            <Box>
              <Typography variant="h6" fontWeight={800}>
                Automatic Timetable Draft Generator
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Describe daily periods, start time, and lesson duration. The draft uses configured classes, subjects, and teacher allocations.
              </Typography>
            </Box>
            {canManage && (
              <Button
                variant="contained"
                startIcon={<PlayArrowIcon />}
                onClick={handleGenerateDraft}
              >
                Generate Timetable Draft
              </Button>
            )}
          </Stack>
          {canManage && (
            <TextField
              fullWidth
              multiline
              minRows={2}
              label="Timetable rules and preferences"
              placeholder="Example: 6 periods per day, starting at 8:00 AM, 45 minute periods. Avoid repeating the same subject consecutively."
              value={generatorPrompt}
              onChange={(event) => setGeneratorPrompt(event.target.value)}
              sx={{ mt: 2 }}
              className="timetable-no-print"
            />
          )}
          {draftError && (
            <Alert severity="error" sx={{ mt: 2 }} className="timetable-no-print">
              {draftError}
            </Alert>
          )}
          {!!timetableDraft.length && (
            <Box id="timetable-draft-print" sx={{ mt: 3 }}>
              <Stack
                direction={{ xs: "column", sm: "row" }}
                justifyContent="space-between"
                alignItems={{ sm: "center" }}
                spacing={1}
                sx={{ mb: 2 }}
              >
                <Box>
                  <Typography variant="subtitle1" fontWeight={800}>
                    Weekly Timetable Draft
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {generatorPrompt}
                  </Typography>
                </Box>
                {canManage && (
                  <Stack
                    direction={{ xs: "column", sm: "row" }}
                    spacing={1}
                    className="timetable-no-print"
                  >
                    <Button
                      variant="outlined"
                      startIcon={<PrintOutlinedIcon />}
                      onClick={handlePrintDraft}
                    >
                      Print
                    </Button>
                    <Button
                      variant="contained"
                      startIcon={<DownloadIcon />}
                      onClick={handleDownloadDraft}
                    >
                      Download / Export Timetable
                    </Button>
                  </Stack>
                )}
              </Stack>
              <Stack spacing={2}>
                {timetableDraft.map((classDraft) => {
                  const periodCount = classDraft.days[0]?.slots.length || 0;
                  const classTeachers = getClassTeachers(classDraft.classId);
                  return (
                    <Paper key={classDraft.classId} variant="outlined" sx={{ overflow: "hidden" }}>
                      <Typography variant="subtitle1" fontWeight={700} sx={{ p: 1.5 }}>
                        {classDraft.className}
                      </Typography>
                      <TableContainer sx={{ overflowX: "auto" }}>
                        <Table size="small" sx={{ minWidth: Math.max(720, 180 * periodCount) }}>
                          <TableHead>
                            <TableRow>
                              <TableCell>Day</TableCell>
                              {Array.from({ length: periodCount }, (_, index) => (
                                <TableCell key={index} align="center">
                                  Period {index + 1}
                                </TableCell>
                              ))}
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            {classDraft.days.map((day) => (
                              <TableRow key={day.day}>
                                <TableCell sx={{ fontWeight: 700 }}>{day.day}</TableCell>
                                {day.slots.map((slot) => (
                                  <TableCell key={slot.id} sx={{ minWidth: 170, verticalAlign: "top" }}>
                                    {editingSlotId === slot.id ? (
                                      <Stack spacing={1} className="timetable-no-print">
                                        <FormControl size="small" fullWidth>
                                          <InputLabel id={`subject-${slot.id}`}>Subject</InputLabel>
                                          <Select
                                            labelId={`subject-${slot.id}`}
                                            label="Subject"
                                            value={slot.subjectId || ""}
                                            onChange={(event) =>
                                              updateDraftSlot(slot.id, "subjectId", event.target.value)
                                            }
                                          >
                                            {schoolSubjects.map((subject) => (
                                              <MenuItem
                                                key={subject.id || subject._id || subject.code}
                                                value={subject.id || subject._id || subject.code || subject.name}
                                              >
                                                {subject.name}
                                              </MenuItem>
                                            ))}
                                          </Select>
                                        </FormControl>
                                        <FormControl size="small" fullWidth>
                                          <InputLabel id={`teacher-${slot.id}`}>Teacher</InputLabel>
                                          <Select
                                            labelId={`teacher-${slot.id}`}
                                            label="Teacher"
                                            value={slot.teacherId || ""}
                                            onChange={(event) =>
                                              updateDraftSlot(slot.id, "teacherId", event.target.value)
                                            }
                                          >
                                            <MenuItem value="">Unassigned</MenuItem>
                                            {slot.teacherId &&
                                              !classTeachers.some((teacher) =>
                                                matchesTeacherReference(slot.teacherId, teacher),
                                              ) && (
                                                <MenuItem key={slot.teacherId} value={slot.teacherId}>
                                                  {slot.teacherName || "Assigned teacher"}
                                                </MenuItem>
                                              )}
                                            {classTeachers.map((teacher) => (
                                              <MenuItem
                                                key={teacher._id || teacher.id}
                                                value={teacher._id || teacher.id || normalizedReference(teacher.userId)}
                                              >
                                                {teacher.name}
                                              </MenuItem>
                                            ))}
                                          </Select>
                                        </FormControl>
                                        <Stack direction="row" spacing={1}>
                                          <TextField
                                            size="small"
                                            label="Start"
                                            type="time"
                                            value={slot.startTime}
                                            onChange={(event) =>
                                              updateDraftSlot(slot.id, "startTime", event.target.value)
                                            }
                                            InputLabelProps={{ shrink: true }}
                                          />
                                          <TextField
                                            size="small"
                                            label="End"
                                            type="time"
                                            value={slot.endTime}
                                            onChange={(event) =>
                                              updateDraftSlot(slot.id, "endTime", event.target.value)
                                            }
                                            InputLabelProps={{ shrink: true }}
                                          />
                                        </Stack>
                                        <Button
                                          size="small"
                                          startIcon={<CheckIcon />}
                                          onClick={() => setEditingSlotId("")}
                                        >
                                          Done
                                        </Button>
                                      </Stack>
                                    ) : (
                                      <Button
                                        color="inherit"
                                        onClick={() => canManage && setEditingSlotId(slot.id)}
                                        sx={{
                                          display: "block",
                                          width: "100%",
                                          minHeight: 72,
                                          p: 1,
                                          textAlign: "left",
                                          textTransform: "none",
                                          bgcolor: "background.default",
                                        }}
                                      >
                                        <Typography variant="caption" display="block">
                                          {slot.startTime}–{slot.endTime}
                                        </Typography>
                                        <Typography variant="body2" fontWeight={700}>
                                          {slot.subjectName || "Select subject"}
                                        </Typography>
                                        <Typography variant="caption" color="text.secondary">
                                          {slot.teacherName || "Teacher unassigned"}
                                        </Typography>
                                      </Button>
                                    )}
                                  </TableCell>
                                ))}
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </TableContainer>
                    </Paper>
                  );
                })}
              </Stack>
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Filters */}
      <Card className="timetable-no-print" sx={{ p: { xs: 2, md: 3 }, mb: 2 }}>
        <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap" }}>
        <Box
          display="flex"
          backgroundColor={colors.primary[400]}
          borderRadius="3px"
          sx={{
            color: colors.blueAccent[300],
            width: { xs: "100%", sm: "200px" },
          }}
        >
          <InputBase
            sx={{ color: colors.blueAccent[300], flex: 1, px: 2 }}
            placeholder="Search timetables..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <IconButton type="button" sx={{ color: colors.blueAccent[300] }}>
            <SearchIcon />
          </IconButton>
        </Box>

        <FormControl sx={{ minWidth: 120, width: { xs: "100%", sm: "150px" } }}>
          <InputLabel>Class</InputLabel>
          <Select
            value={classFilter}
            label="Class"
            onChange={(e) => setClassFilter(e.target.value)}
          >
            <MenuItem value="">All Classes</MenuItem>
            {classLevels.map((level) => (
              <MenuItem key={level} value={level}>
                {level}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        <FormControl sx={{ minWidth: 120, width: { xs: "100%", sm: "150px" } }}>
          <InputLabel>Day</InputLabel>
          <Select
            value={dayFilter}
            label="Day"
            onChange={(e) => setDayFilter(e.target.value)}
          >
            <MenuItem value="">All Days</MenuItem>
            {days.map((day) => (
              <MenuItem key={day} value={day}>
                {day}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        </Box>
      </Card>

      {/* Success/Error Messages */}
      {error && (
        <Alert severity="error" sx={{ mb: 2 }} className="timetable-no-print">
          {error}
        </Alert>
      )}
      {success && (
        <Alert severity="success" sx={{ mb: 2 }} className="timetable-no-print">
          {success}
        </Alert>
      )}

      {/* Timetables Grid */}
      <Grid container spacing={2} className="timetable-no-print">
        {filteredTimetables.map((timetable) => (
          <Grid item xs={12} md={6} lg={4} key={timetable._id}>
            <Card sx={{ borderRadius: 3, height: "100%" }}>
              <CardContent>
                <Box
                  display="flex"
                  justifyContent="space-between"
                  alignItems="center"
                  mb={2}
                >
                  <Box>
                    <Typography variant="h6" fontWeight="bold">
                      {timetable.day}
                    </Typography>
                    <Chip
                      size="small"
                      label={`${/^S\d/i.test(timetable.classLevel) ? "Secondary" : "Primary"} · ${timetable.classLevel}`}
                      sx={{ mt: 0.5, bgcolor: "#eef2ff", color: "#4f46e5" }}
                    />
                  </Box>
                  {canManage && (
                    <Box>
                      <IconButton
                        size="small"
                        onClick={() => handleEdit(timetable)}
                        sx={{ color: colors.blueAccent[300] }}
                      >
                        <EditIcon />
                      </IconButton>
                      <IconButton
                        size="small"
                        onClick={() => handleDelete(timetable._id)}
                        sx={{ color: colors.redAccent[300] }}
                      >
                        <DeleteIcon />
                      </IconButton>
                    </Box>
                  )}
                </Box>

                <Box sx={{ maxHeight: 300, overflow: "auto" }}>
                  {timetable.periods.map((period, index) => (
                    <Box
                      key={index}
                      sx={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        mb: 1,
                        p: 1,
                        backgroundColor: colors.primary[500],
                        borderRadius: 1,
                      }}
                    >
                      <Box>
                        <Typography variant="body2" fontWeight="bold">
                          {period.startTime} - {period.endTime}
                        </Typography>
                        <Typography variant="body2">
                          {period.subject}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {period.teacher?.name || "Unknown Teacher"}
                          {period.room && ` (Room: ${period.room})`}
                        </Typography>
                      </Box>
                    </Box>
                  ))}
                </Box>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      {filteredTimetables.length === 0 && !loading && (
        <Box textAlign="center" mt={4}>
          <Typography variant="h6" color="text.secondary">
            No timetables found. Create your first timetable to get started.
          </Typography>
        </Box>
      )}

      {/* Create/Edit Dialog */}
      <Dialog open={canManage && open} onClose={handleClose} maxWidth="md" fullWidth>
        <DialogTitle>
          {editingTimetable ? "Edit Timetable" : "Create New Timetable"}
        </DialogTitle>
        <DialogContent>
          <Box sx={{ pt: 2 }}>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth>
                  <InputLabel>Class Level</InputLabel>
                  <Select
                    value={timetableData.classLevel}
                    label="Class Level"
                    onChange={(e) =>
                      setTimetableData({
                        ...timetableData,
                        classLevel: e.target.value,
                      })
                    }
                  >
                    {classLevels.map((level) => (
                      <MenuItem key={level} value={level}>
                        {level}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth>
                  <InputLabel>Day</InputLabel>
                  <Select
                    value={timetableData.day}
                    label="Day"
                    onChange={(e) =>
                      setTimetableData({
                        ...timetableData,
                        day: e.target.value,
                      })
                    }
                  >
                    {days.map((day) => (
                      <MenuItem key={day} value={day}>
                        {day}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
            </Grid>

            <Typography variant="h6" sx={{ mt: 3, mb: 2 }}>
              Periods
            </Typography>

            {timetableData.periods.map((period, index) => (
              <Card
                key={index}
                sx={{ mb: 2, backgroundColor: colors.primary[400] }}
              >
                <CardContent>
                  <Box
                    display="flex"
                    justifyContent="space-between"
                    alignItems="center"
                    mb={2}
                  >
                    <Typography variant="subtitle1">
                      Period {index + 1}
                    </Typography>
                    {timetableData.periods.length > 1 && (
                      <IconButton
                        size="small"
                        onClick={() => removePeriod(index)}
                        sx={{ color: colors.redAccent[300] }}
                      >
                        <CloseIcon />
                      </IconButton>
                    )}
                  </Box>

                  <Grid container spacing={2}>
                    <Grid item xs={12} sm={6}>
                      <TextField
                        fullWidth
                        label="Subject"
                        value={period.subject}
                        onChange={(e) =>
                          updatePeriod(index, "subject", e.target.value)
                        }
                      />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <FormControl fullWidth>
                        <InputLabel>Teacher</InputLabel>
                        <Select
                          value={period.teacher}
                          label="Teacher"
                          onChange={(e) =>
                            updatePeriod(index, "teacher", e.target.value)
                          }
                        >
                          {teachers.map((teacher) => (
                            <MenuItem key={teacher._id} value={teacher._id}>
                              {teacher.name} - {teacher.email}
                            </MenuItem>
                          ))}
                        </Select>
                      </FormControl>
                    </Grid>
                    <Grid item xs={12} sm={3}>
                      <TextField
                        fullWidth
                        label="Start Time"
                        type="time"
                        value={period.startTime}
                        onChange={(e) =>
                          updatePeriod(index, "startTime", e.target.value)
                        }
                        InputLabelProps={{ shrink: true }}
                      />
                    </Grid>
                    <Grid item xs={12} sm={3}>
                      <TextField
                        fullWidth
                        label="End Time"
                        type="time"
                        value={period.endTime}
                        onChange={(e) =>
                          updatePeriod(index, "endTime", e.target.value)
                        }
                        InputLabelProps={{ shrink: true }}
                      />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <TextField
                        fullWidth
                        label="Room (Optional)"
                        value={period.room}
                        onChange={(e) =>
                          updatePeriod(index, "room", e.target.value)
                        }
                      />
                    </Grid>
                  </Grid>
                </CardContent>
              </Card>
            ))}

            <Button variant="outlined" onClick={addPeriod} sx={{ mt: 2 }}>
              Add Period
            </Button>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClose}>Cancel</Button>
          <Button
            onClick={handleSave}
            variant="contained"
            startIcon={<SaveIcon />}
          >
            {editingTimetable ? "Update" : "Create"}
          </Button>
        </DialogActions>
      </Dialog>
      <Snackbar
        open={toast.open}
        autoHideDuration={5000}
        onClose={() => setToast((current) => ({ ...current, open: false }))}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert
          severity={toast.severity}
          variant="filled"
          onClose={() => setToast((current) => ({ ...current, open: false }))}
        >
          {toast.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default Timetable;
