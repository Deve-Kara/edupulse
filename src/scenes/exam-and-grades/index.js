import { useCallback, useContext, useEffect, useMemo, useState } from "react";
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
  FormControl,
  Grid,
  InputLabel,
  MenuItem,
  Select,
  Snackbar,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import SchoolOutlinedIcon from "@mui/icons-material/SchoolOutlined";
import MenuBookOutlinedIcon from "@mui/icons-material/MenuBookOutlined";
import TrendingUpOutlinedIcon from "@mui/icons-material/TrendingUpOutlined";
import AssignmentTurnedInOutlinedIcon from "@mui/icons-material/AssignmentTurnedInOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import { AuthContext } from "../../context/AuthContext";
import { apiRequest } from "../../api";
import Header from "../../components/Header";
import { useSchool } from "../../context/SchoolContext";

const FALLBACK_SUBJECTS = ["Mathematics", "English", "Science"];
const EMPTY_LIST = [];

const normalizeReference = (value) => {
  const reference =
    value && typeof value === "object"
      ? value._id || value.id || value.code || value.name
      : value;
  return String(reference || "")
    .trim()
    .toLowerCase()
    .replace(/::(primary|secondary)$/, "");
};

const matchesReference = (reference, record) => {
  const normalized = normalizeReference(reference);
  return Boolean(
    normalized &&
      [record?.id, record?._id, record?.code, record?.name].some(
        (value) => normalizeReference(value) === normalized,
      ),
  );
};

const getStudentId = (student) =>
  normalizeReference(student?._id || student?.id || student?.userId);

const getStudentSubjects = (student) =>
  Array.isArray(student?.subjects)
    ? student.subjects
    : student?.subject
      ? [student.subject]
      : [];

const studentOffersSubject = (student, subject) =>
  getStudentSubjects(student).some((item) => matchesReference(item, subject));

const termKey = (term) =>
  ({ "Term 1": "first", "Term 2": "second", "Term 3": "third" })[term] ||
  "first";

const Exams = () => {
  const { user } = useContext(AuthContext);
  const {
    academicConfig,
    classes: schoolClasses,
    subjects: configuredSubjects,
    teacherAssignments,
    students: scopedStudents,
    logActivity,
  } = useSchool();
  const isTeacher = user?.role === "teacher";
  const canManageResults = ["headteacher", "admin", "super-admin"].includes(
    user?.role,
  );
  const canSubmitResults = isTeacher || canManageResults;
  const safeSchoolClasses = Array.isArray(schoolClasses)
    ? schoolClasses
    : EMPTY_LIST;
  const safeConfiguredSubjects = Array.isArray(configuredSubjects)
    ? configuredSubjects
    : EMPTY_LIST;
  const safeTeacherAssignments = Array.isArray(teacherAssignments)
    ? teacherAssignments
    : EMPTY_LIST;
  const safeScopedStudents = Array.isArray(scopedStudents)
    ? scopedStudents
    : EMPTY_LIST;
  const [students, setStudents] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [results, setResults] = useState([]);
  const [classId, setClassId] = useState("");
  const [stream, setStream] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [studentId, setStudentId] = useState("");
  const [score, setScore] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState({
    open: false,
    severity: "success",
    message: "",
  });
  const [editingResult, setEditingResult] = useState(null);
  const [editScore, setEditScore] = useState("");
  const [resultToDelete, setResultToDelete] = useState(null);
  const [savingResult, setSavingResult] = useState(false);
  const notify = useCallback((notificationMessage, severity = "success") => {
    setToast({ open: true, severity, message: notificationMessage });
  }, []);

  const fetchData = useCallback(async () => {
    if (!user?.school_id || !user?.school_name) return;
    setError("");
    try {
      const [studentResponse, subjectResponse, resultResponse] =
        await Promise.all([
          apiRequest.get(
            `/api/admin/students/${encodeURIComponent(user.school_name)}?page=1&limit=1000`,
          ),
          apiRequest.get("/api/subjects"),
          apiRequest.get(`/api/admin/results/${user.school_id}`),
        ]);
      const schoolStudents = Array.isArray(studentResponse.data?.students)
        ? studentResponse.data.students
        : [];
      const fetchedSubjects = Array.isArray(subjectResponse.data?.subjects)
        ? subjectResponse.data.subjects
        : [];
      const fetchedResults = Array.isArray(resultResponse.data?.results)
        ? resultResponse.data.results
        : [];
      setStudents(schoolStudents);
      setSubjects(fetchedSubjects);
      setResults(fetchedResults);
    } catch (requestError) {
      setError(
        requestError.response?.data?.error ||
          requestError.response?.data?.message ||
          "Failed to load exam data.",
      );
    }
  }, [user?.school_id, user?.school_name]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const teacherAssignmentsForClass = useMemo(
    () =>
      safeTeacherAssignments.filter(
        (assignment) =>
          !classId ||
          safeSchoolClasses.some(
            (schoolClass) =>
              schoolClass.id === classId &&
              matchesReference(assignment.classId, schoolClass),
          ),
      ),
    [safeTeacherAssignments, safeSchoolClasses, classId],
  );

  const selectedClass = safeSchoolClasses.find((item) => item.id === classId);
  const classOptions = safeSchoolClasses.filter(
    (schoolClass) =>
      !isTeacher ||
      safeTeacherAssignments.some((assignment) =>
        matchesReference(assignment.classId, schoolClass),
      ),
  );

  const streamOptions = useMemo(() => {
    const relevantClasses = selectedClass ? [selectedClass] : classOptions;
    const options = new Set();
    relevantClasses.forEach((schoolClass) => {
      const assignmentsForClass = safeTeacherAssignments.filter((assignment) =>
        matchesReference(assignment.classId, schoolClass),
      );
      if (
        !isTeacher ||
        assignmentsForClass.some((assignment) => !assignment.stream)
      ) {
        (schoolClass.streams || []).forEach((value) => options.add(value));
      } else {
        assignmentsForClass.forEach((assignment) => {
          if (assignment.stream) options.add(assignment.stream);
        });
      }
    });
    return [...options];
  }, [classOptions, selectedClass, safeTeacherAssignments, isTeacher]);

  const availableSubjects = useMemo(() => {
    const source =
      safeConfiguredSubjects.length > 0
        ? safeConfiguredSubjects
        : subjects.map((item) => ({
            ...item,
            id: item.id || item._id || item.code || item.name,
            gradingScale: item.gradingScale || [],
          }));
    return source.filter((schoolSubject) => {
      if (!isTeacher) return true;
      return teacherAssignmentsForClass.some((assignment) =>
        matchesReference(assignment.subjectId, schoolSubject),
      );
    });
  }, [
    safeConfiguredSubjects,
    subjects,
    isTeacher,
    teacherAssignmentsForClass,
  ]);
  const teacherStudentIds = useMemo(
    () => new Set(safeScopedStudents.map(getStudentId).filter(Boolean)),
    [safeScopedStudents],
  );
  const subjectOptions =
    availableSubjects.length > 0
      ? availableSubjects
      : safeConfiguredSubjects.length > 0 || isTeacher
        ? []
        : FALLBACK_SUBJECTS.map((name) => ({ id: name, name, gradingScale: [] }));
  const selectedSubject = subjectOptions.find((item) => item.id === subjectId);

  const visibleStudents = useMemo(
    () =>
      students.filter((student) => {
        const studentClass = student.classLevel || student.class;
        if (isTeacher && !teacherStudentIds.has(getStudentId(student))) {
          return false;
        }
        if (
          classId &&
          normalizeReference(studentClass) !==
            normalizeReference(selectedClass?.name)
        ) {
          return false;
        }
        if (
          stream &&
          normalizeReference(student.stream) !== normalizeReference(stream)
        ) {
          return false;
        }
        if (subjectId && !studentOffersSubject(student, selectedSubject)) {
          return false;
        }
        if (isTeacher) {
          return teacherAssignmentsForClass.some((assignment) => {
            const assignedClass = safeSchoolClasses.find((item) =>
              matchesReference(assignment.classId, item),
            );
            const classMatches =
              normalizeReference(studentClass) ===
                normalizeReference(assignedClass?.name) ||
              normalizeReference(studentClass) ===
                normalizeReference(assignment.classId);
            const streamMatches =
              !assignment.stream ||
              normalizeReference(student.stream) ===
                normalizeReference(assignment.stream);
            const assignmentSubject = safeConfiguredSubjects.find((item) =>
              matchesReference(assignment.subjectId, item),
            );
            const subjectMatches =
              assignmentSubject &&
              (!subjectId ||
                matchesReference(assignment.subjectId, selectedSubject)) &&
              studentOffersSubject(
                student,
                subjectId ? selectedSubject : assignmentSubject,
              );
            return classMatches && streamMatches && subjectMatches;
          });
        }
        return true;
      }),
    [
      students,
      isTeacher,
      teacherStudentIds,
      classId,
      selectedClass,
      stream,
      subjectId,
      selectedSubject,
      teacherAssignmentsForClass,
      safeSchoolClasses,
      safeConfiguredSubjects,
    ],
  );

  useEffect(() => {
    if (!visibleStudents.length) {
      if (studentId) setStudentId("");
      return;
    }
    if (!visibleStudents.some((item) => getStudentId(item) === normalizeReference(studentId))) {
      setStudentId(visibleStudents[0]._id || visibleStudents[0].id || "");
    }
  }, [visibleStudents, studentId]);

  const visibleStudentIds = useMemo(
    () => new Set(visibleStudents.map(getStudentId).filter(Boolean)),
    [visibleStudents],
  );
  const visibleResults = useMemo(
    () =>
      results.filter((result) => {
        const resultStudentId = getStudentId(result.student);
        if (!visibleStudentIds.has(resultStudentId)) return false;
        if (subjectId && normalizeReference(result.subject) !== normalizeReference(selectedSubject?.name)) {
          return false;
        }
        return true;
      }),
    [results, visibleStudentIds, subjectId, selectedSubject],
  );

  const getGradeAndRemark = (value, subjectRecord = selectedSubject) => {
    const numericScore = Number(value);
    if (!subjectRecord || value === "" || !Number.isFinite(numericScore)) {
      return null;
    }
    return (
      subjectRecord.gradingScale?.find(
        (range) =>
          numericScore >= Number(range.min) && numericScore <= Number(range.max),
      ) || null
    );
  };
  const currentGrade = getGradeAndRemark(score);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!canSubmitResults) {
      setError("Your role cannot submit student results.");
      notify("Your role cannot submit student results.", "error");
      return;
    }
    const numericScore = Number(score);
    if (!Number.isFinite(numericScore) || numericScore < 0 || numericScore > 100) {
      setError("Enter a score between 0 and 100.");
      return;
    }
    const selectedStudent = students.find(
      (student) => getStudentId(student) === normalizeReference(studentId),
    );
    if (!selectedStudent || !selectedSubject) {
      setError("Choose a valid student and configured subject.");
      return;
    }
    if (isTeacher) {
      const studentClass = selectedStudent.classLevel || selectedStudent.class;
      const assigned = safeTeacherAssignments.some((assignment) => {
        const assignedClass = safeSchoolClasses.find((item) =>
          matchesReference(assignment.classId, item),
        );
        return (
          (normalizeReference(studentClass) ===
            normalizeReference(assignedClass?.name) ||
            normalizeReference(studentClass) ===
              normalizeReference(assignment.classId)) &&
          matchesReference(assignment.subjectId, selectedSubject) &&
          (!assignment.stream ||
            normalizeReference(assignment.stream) ===
              normalizeReference(selectedStudent.stream)) &&
          studentOffersSubject(selectedStudent, selectedSubject)
        );
      });
      if (!assigned) {
        setError("You can only submit marks for your assigned class, stream, and subject.");
        notify("You can only submit marks for assigned students and subjects.", "error");
        return;
      }
    }
    const resultYear = Number(academicConfig.academicYear);
    if (!Number.isFinite(resultYear)) {
      setError("The active academic year is not a valid number.");
      return;
    }
    setLoading(true);
    try {
      await apiRequest.post(`/api/admin/mark-results/${studentId}`, {
        score: numericScore,
        subject: selectedSubject.name,
        term: termKey(academicConfig.currentTerm),
        year: resultYear,
      });
      setMessage("Result saved.");
      notify("Result saved for the active academic year and term.");
      setScore("");
      await fetchData();
    } catch (requestError) {
      setError(
        requestError.response?.data?.error ||
          requestError.response?.data?.message ||
          "Failed to save result.",
      );
      notify(
        requestError.response?.data?.error ||
          requestError.response?.data?.message ||
          "Failed to save result.",
        "error",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateResult = async () => {
    if (!canManageResults || !editingResult) return;
    const numericScore = Number(editScore);
    if (!Number.isFinite(numericScore) || numericScore < 0 || numericScore > 100) {
      notify("Enter a score between 0 and 100.", "error");
      return;
    }
    setSavingResult(true);
    try {
      await apiRequest.put(`/api/admin/results/${editingResult._id}`, {
        score: numericScore,
      });
      await fetchData();
      setEditingResult(null);
      try {
        await logActivity(
          `Updated ${editingResult.subject} result for ${editingResult.student?.name || "student"} from ${editingResult.score}% to ${numericScore}%`,
        );
        notify("Result updated and activity logged.");
      } catch (activityError) {
        notify(
          `Result updated, but its activity could not be logged: ${activityError.message}`,
          "warning",
        );
      }
    } catch (requestError) {
      notify(
        requestError.response?.data?.error ||
          requestError.response?.data?.message ||
          "Failed to update result.",
        "error",
      );
    } finally {
      setSavingResult(false);
    }
  };

  const handleDeleteResult = async () => {
    if (!canManageResults || !resultToDelete) return;
    setSavingResult(true);
    try {
      await apiRequest.delete(`/api/admin/results/${resultToDelete._id}`);
      setResultToDelete(null);
      await fetchData();
      try {
        await logActivity(
          `Deleted ${resultToDelete.subject} result for ${resultToDelete.student?.name || "student"} (${resultToDelete.score}%)`,
        );
        notify("Result deleted and activity logged.");
      } catch (activityError) {
        notify(
          `Result deleted, but its activity could not be logged: ${activityError.message}`,
          "warning",
        );
      }
    } catch (requestError) {
      notify(
        requestError.response?.data?.error ||
          requestError.response?.data?.message ||
          "Failed to delete result.",
        "error",
      );
    } finally {
      setSavingResult(false);
    }
  };

  const getResultGrade = (result) => {
    const resultSubject = safeConfiguredSubjects.find(
      (item) =>
        String(item.name || "").toLowerCase() === String(result.subject || "").toLowerCase(),
    );
    return getGradeAndRemark(result.score, resultSubject);
  };
  const averageScore =
    visibleResults.length > 0
      ? (
          visibleResults.reduce(
            (sum, result) => sum + Number(result.score || 0),
            0,
          ) / visibleResults.length
        ).toFixed(1)
      : "0.0";

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Header
        title="Exams and Grades"
        subtitle="Record marks and review results for your school."
      />

      <Alert severity="info" icon={<SchoolOutlinedIcon />} sx={{ mb: 2 }}>
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1}
          alignItems={{ sm: "center" }}
        >
          <Typography variant="body2" fontWeight={700}>
            Active academic settings
          </Typography>
          <Chip size="small" label={`Academic Year ${academicConfig.academicYear}`} />
          <Chip size="small" label={academicConfig.currentTerm} />
          <Typography variant="caption" color="text.secondary">
            Set by the headteacher
          </Typography>
        </Stack>
      </Alert>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {message && <Alert severity="success" sx={{ mb: 2 }}>{message}</Alert>}

      <Grid container spacing={3} sx={{ mb: 0.5 }}>
        {[
          { title: "Students", value: visibleStudents.length, icon: <SchoolOutlinedIcon />, bg: "#eef2ff", color: "#4f46e5" },
          { title: "Subjects", value: subjectOptions.length, icon: <MenuBookOutlinedIcon />, bg: "#ecfeff", color: "#0284c7" },
          { title: "Average Score", value: `${averageScore}%`, icon: <TrendingUpOutlinedIcon />, bg: "#f0fdf4", color: "#16a34a" },
          { title: "Graded Results", value: visibleResults.length, icon: <AssignmentTurnedInOutlinedIcon />, bg: "#fff7ed", color: "#ea580c" },
        ].map((item) => (
          <Grid item xs={12} sm={6} md={3} key={item.title}>
            <Card sx={{ borderRadius: 3 }}>
              <CardContent>
                <Avatar variant="rounded" sx={{ bgcolor: item.bg, color: item.color, mb: 1.5 }}>
                  {item.icon}
                </Avatar>
                <Typography variant="body2" color="text.secondary">{item.title}</Typography>
                <Typography variant="h4" sx={{ fontWeight: 800, color: "#0f172a" }}>{item.value}</Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Card
        component="form"
        onSubmit={handleSubmit}
        sx={{ borderRadius: 3, p: { xs: 2, md: 3 }, mb: 3, mt: 3 }}
      >
        <Stack spacing={2}>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6} md={3}>
              <FormControl fullWidth>
                <InputLabel id="exam-class-label">Class</InputLabel>
                <Select
                  labelId="exam-class-label"
                  label="Class"
                  value={classId}
                  onChange={(event) => {
                    setClassId(event.target.value);
                    setStream("");
                    setSubjectId("");
                  }}
                >
                  <MenuItem value="">All assigned classes</MenuItem>
                  {classOptions.map((item) => (
                    <MenuItem key={item.id} value={item.id}>{item.name}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <FormControl fullWidth>
                <InputLabel id="exam-stream-label">Stream</InputLabel>
                <Select
                  labelId="exam-stream-label"
                  label="Stream"
                  value={stream}
                  onChange={(event) => setStream(event.target.value)}
                >
                  <MenuItem value="">All assigned streams</MenuItem>
                  {streamOptions.map((item) => (
                    <MenuItem key={item} value={item}>{item}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <FormControl fullWidth required>
                <InputLabel id="result-subject-label">Subject</InputLabel>
                <Select
                  labelId="result-subject-label"
                  label="Subject"
                  value={subjectId}
                  onChange={(event) => setSubjectId(event.target.value)}
                >
                  {subjectOptions.map((item) => (
                    <MenuItem key={item.id} value={item.id}>
                      {item.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <FormControl fullWidth required>
                <InputLabel id="result-student-label">Student</InputLabel>
                <Select
                  labelId="result-student-label"
                  label="Student"
                  value={studentId}
                  onChange={(event) => setStudentId(event.target.value)}
                >
                  {visibleStudents.map((student) => (
                    <MenuItem key={student._id || student.id} value={student._id || student.id}>
                      {student.name} ({student.classLevel || student.class || "Class"})
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                required
                fullWidth
                type="number"
                label="Score"
                inputProps={{ min: 0, max: 100, step: 0.1 }}
                value={score}
                onChange={(event) => setScore(event.target.value)}
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                fullWidth
                label="Term"
                value={academicConfig.currentTerm || ""}
                InputProps={{ readOnly: true }}
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                fullWidth
                label="Academic Year"
                value={academicConfig.academicYear || ""}
                InputProps={{ readOnly: true }}
              />
            </Grid>
          </Grid>
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={1}
            alignItems={{ sm: "center" }}
            justifyContent="space-between"
          >
            {score !== "" && selectedSubject ? (
              currentGrade ? (
                <Stack direction="row" spacing={1} alignItems="center">
                  <Typography variant="body2" color="text.secondary">Calculated grade:</Typography>
                  <Chip color="primary" label={`Grade ${currentGrade.grade}`} />
                  <Typography variant="body2">{currentGrade.remark}</Typography>
                </Stack>
              ) : (
                <Alert severity="warning" sx={{ py: 0 }}>
                  No grading range is configured for this score.
                </Alert>
              )
            ) : (
              <Typography variant="body2" color="text.secondary">
                Grade and remark calculate from the selected subject&apos;s grading scale.
              </Typography>
            )}
            <Button
              type="submit"
              variant="contained"
              disabled={
                loading ||
                !canSubmitResults ||
                !studentId ||
                !subjectId ||
                !visibleStudents.some(
                  (item) => getStudentId(item) === normalizeReference(studentId),
                )
              }
            >
              Save result
            </Button>
          </Stack>
        </Stack>
      </Card>

      <Card sx={{ borderRadius: 3, p: { xs: 1, md: 2 } }}>
        <Typography variant="h6" sx={{ fontWeight: 700, px: 1, py: 1 }}>
          Recent Results
        </Typography>
        <TableContainer sx={{ overflowX: "auto" }}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Student</TableCell>
                <TableCell>Class</TableCell>
                <TableCell>Subject</TableCell>
                <TableCell>Term</TableCell>
                <TableCell>Year</TableCell>
                <TableCell>Score</TableCell>
                <TableCell>Grade</TableCell>
                <TableCell>Remark</TableCell>
                {canManageResults && <TableCell>Actions</TableCell>}
              </TableRow>
            </TableHead>
            <TableBody>
              {visibleResults.map((result) => {
                const gradeResult = getResultGrade(result);
                return (
                  <TableRow key={result._id}>
                    <TableCell>{result.student?.name || "Student record unavailable"}</TableCell>
                    <TableCell>{result.student?.classLevel || "-"}</TableCell>
                    <TableCell>{result.subject}</TableCell>
                    <TableCell>
                      {({ first: "Term 1", second: "Term 2", third: "Term 3" })[
                        result.term
                      ] || result.term}
                    </TableCell>
                    <TableCell>{result.year}</TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={`${result.score}%`}
                        sx={{
                          bgcolor: Number(result.score) >= 70 ? "#dcfce7" : "#fee2e2",
                          color: Number(result.score) >= 70 ? "#166534" : "#991b1b",
                        }}
                      />
                    </TableCell>
                    <TableCell>{gradeResult?.grade || "—"}</TableCell>
                    <TableCell>{gradeResult?.remark || "—"}</TableCell>
                    {canManageResults && (
                      <TableCell>
                        <Stack direction="row" spacing={0.5}>
                          <Button
                            size="small"
                            startIcon={<EditOutlinedIcon />}
                            onClick={() => {
                              setEditingResult(result);
                              setEditScore(String(result.score));
                            }}
                          >
                            Edit
                          </Button>
                          <Button
                            size="small"
                            color="error"
                            startIcon={<DeleteOutlineIcon />}
                            onClick={() => setResultToDelete(result)}
                          >
                            Delete
                          </Button>
                        </Stack>
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
              {visibleResults.length === 0 && (
                <TableRow>
                  <TableCell colSpan={canManageResults ? 9 : 8}>
                    No results match the selected class, stream, and subject.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>

      <Dialog
        open={Boolean(editingResult)}
        onClose={() => {
          if (!savingResult) setEditingResult(null);
        }}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>Edit saved result</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Typography variant="body2" color="text.secondary">
              {editingResult?.student?.name || "Student"} ·{" "}
              {editingResult?.subject || "Subject"} · {editingResult?.year} ·{" "}
              {editingResult?.term}
            </Typography>
            <TextField
              autoFocus
              fullWidth
              type="number"
              label="Score"
              value={editScore}
              inputProps={{ min: 0, max: 100, step: 0.1 }}
              onChange={(event) => setEditScore(event.target.value)}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button
            onClick={() => setEditingResult(null)}
            disabled={savingResult}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={handleUpdateResult}
            disabled={savingResult}
          >
            {savingResult ? "Saving..." : "Save Changes"}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={Boolean(resultToDelete)}
        onClose={() => {
          if (!savingResult) setResultToDelete(null);
        }}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>Delete saved result?</DialogTitle>
        <DialogContent>
          <Typography>
            Delete the {resultToDelete?.subject || "subject"} result for{" "}
            {resultToDelete?.student?.name || "this student"}? This cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button
            onClick={() => setResultToDelete(null)}
            disabled={savingResult}
          >
            Cancel
          </Button>
          <Button
            color="error"
            variant="contained"
            onClick={handleDeleteResult}
            disabled={savingResult}
          >
            {savingResult ? "Deleting..." : "Delete Result"}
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
          sx={{ width: "100%" }}
        >
          {toast.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default Exams;
