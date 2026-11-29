import { useContext, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  Grid,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import Header from "../../components/Header";
import { apiRequest } from "../../api";
import { AuthContext } from "../../context/AuthContext";
import { useSchool } from "../../context/SchoolContext";

const isHeadteacher = (role) =>
  ["headteacher", "admin", "super-admin"].includes(role);

const Settings = () => {
  const { user } = useContext(AuthContext);
  const {
    academicConfig,
    updateAcademicConfig,
    schoolType,
    updateSchoolType,
    classes,
    subjects,
    teacherAssignments,
    updateSubjects,
    addTeacherAssignment,
    removeTeacherAssignment,
    logActivity,
  } = useSchool();
  const canManage = isHeadteacher(user?.role);
  const [tab, setTab] = useState(0);
  const [subjectName, setSubjectName] = useState("");
  const [subjectCode, setSubjectCode] = useState("");
  const [editingSubjectId, setEditingSubjectId] = useState("");
  const [subjectToDelete, setSubjectToDelete] = useState(null);
  const [deleteSubjectOpen, setDeleteSubjectOpen] = useState(false);
  const [selectedSubjectId, setSelectedSubjectId] = useState("");
  const [gradingRows, setGradingRows] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [teacherError, setTeacherError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [feedbackSeverity, setFeedbackSeverity] = useState("info");
  const [allocation, setAllocation] = useState({
    teacherId: "",
    classId: "",
    stream: "",
    subjectId: "",
  });

  useEffect(() => {
    if (!user?.school_name) return undefined;
    let active = true;
    apiRequest
      .get(`/api/teachers/${encodeURIComponent(user.school_name)}`)
      .then((response) => {
        if (active) setTeachers(response.data?.teachers || []);
      })
      .catch(() => {
        if (active) setTeacherError("Teacher list could not be loaded from the school service.");
      });
    return () => {
      active = false;
    };
  }, [user?.school_name]);

  const selectedSubject = useMemo(
    () => subjects.find((subject) => subject.id === selectedSubjectId) || subjects[0],
    [subjects, selectedSubjectId],
  );

  useEffect(() => {
    if (!selectedSubject) {
      setSelectedSubjectId("");
      setGradingRows([]);
      return;
    }
    setSelectedSubjectId(selectedSubject.id);
    setGradingRows((selectedSubject.gradingScale || []).map((row) => ({ ...row })));
  }, [selectedSubject]);

  const selectedClass = classes.find((item) => item.id === allocation.classId);
  const selectedTeacher = teachers.find(
    (teacher) =>
      String(teacher._id || teacher.id) === String(allocation.teacherId),
  );
  const availableStreams = selectedClass?.streams || [];
  const teacherProfileSubjects = (
    Array.isArray(selectedTeacher?.subjects)
      ? selectedTeacher.subjects
      : String(selectedTeacher?.subjects || "").split(",")
  )
    .map((subject) => String(subject).trim().toLowerCase());
  const availableSubjects = subjects.filter((subject) =>
    [subject.name, subject.code, subject.id]
      .filter(Boolean)
      .some((value) =>
        teacherProfileSubjects.includes(String(value).trim().toLowerCase()),
      ),
  );
  const getTeacherName = (teacherId) => {
    const teacher = teachers.find((item) => String(item._id || item.id) === String(teacherId));
    return teacher?.name || String(teacherId || "Unassigned teacher");
  };
  const getClassName = (classId) =>
    classes.find((item) => item.id === classId)?.name || String(classId || "Class");
  const getSubjectName = (subjectId) =>
    subjects.find((item) => item.id === subjectId)?.name || String(subjectId || "Subject");

  const handleAddSubject = async () => {
    const name = subjectName.trim();
    const code = subjectCode.trim();
    const editingSubject = subjects.find(
      (subject) => subject.id === editingSubjectId,
    );
    if (!name || !code) {
      setFeedbackSeverity("error");
      setFeedback("Enter both a subject name and code.");
      return;
    }
    if (
      subjects.some(
        (subject) =>
          subject.id !== editingSubjectId &&
          (subject.name.toLowerCase() === name.toLowerCase() ||
            subject.code.toLowerCase() === code.toLowerCase()),
      )
    ) {
      setFeedbackSeverity("error");
      setFeedback("A subject with that name or code already exists.");
      return;
    }
    const subject = {
      ...(editingSubject || {}),
      id:
        editingSubject?.id ||
        `subject-${code.toLowerCase()}-${Date.now()}`,
      name,
      code,
      gradingScale: editingSubject?.gradingScale || [
        { min: 80, max: 100, grade: "D1", remark: "Distinction" },
        { min: 70, max: 79, grade: "D2", remark: "Very Good" },
        { min: 60, max: 69, grade: "C3", remark: "Good" },
        { min: 50, max: 59, grade: "C4", remark: "Credit" },
        { min: 0, max: 49, grade: "F", remark: "Needs Improvement" },
      ],
    };
    updateSubjects((current) =>
      editingSubjectId
        ? current.map((item) => (item.id === editingSubjectId ? subject : item))
        : [...current, subject],
    );
    setSelectedSubjectId(subject.id);
    setSubjectName("");
    setSubjectCode("");
    setEditingSubjectId("");
    try {
      await logActivity(
        `${editingSubjectId ? "Updated" : "Added"} subject ${name} (${code})`,
      );
      setFeedbackSeverity("success");
      setFeedback(editingSubjectId ? "Subject updated." : "Subject added.");
    } catch (activityError) {
      setFeedbackSeverity("error");
      setFeedback(`Subject saved, but the activity log could not be saved: ${activityError.message}`);
    }
  };

  const editSubject = (subject) => {
    setEditingSubjectId(subject.id);
    setSubjectName(subject.name);
    setSubjectCode(subject.code);
    setFeedback("");
  };

  const confirmDeleteSubject = async () => {
    if (!subjectToDelete) return;
    const allocationsToRemove = teacherAssignments.filter(
      (assignment) => assignment.subjectId === subjectToDelete.id,
    );
    try {
      await Promise.all(
        allocationsToRemove.map((assignment) =>
          removeTeacherAssignment(assignment),
        ),
      );
    } catch (allocationError) {
      setFeedbackSeverity("error");
      setFeedback(
        allocationError.response?.data?.error ||
          allocationError.message ||
          "Teacher allocations for this subject could not be removed.",
      );
      return;
    }
    updateSubjects((current) =>
      current.filter((subject) => subject.id !== subjectToDelete.id),
    );
    setDeleteSubjectOpen(false);
    try {
      await logActivity(
        `Deleted subject ${subjectToDelete.name} (${subjectToDelete.code})`,
      );
      setFeedbackSeverity("success");
      setFeedback(`Deleted ${subjectToDelete.name}.`);
    } catch (activityError) {
      setFeedbackSeverity("error");
      setFeedback(`Subject deleted, but the activity log could not be saved: ${activityError.message}`);
    }
    setSubjectToDelete(null);
    if (editingSubjectId === subjectToDelete.id) {
      setEditingSubjectId("");
      setSubjectName("");
      setSubjectCode("");
    }
  };

  const updateGradingRow = (index, key, value) => {
    setGradingRows((current) =>
      current.map((row, rowIndex) =>
        rowIndex === index
          ? {
              ...row,
              [key]: key === "min" || key === "max" ? value : value,
            }
          : row,
      ),
    );
  };

  const saveGradingScale = () => {
    const normalizedRows = gradingRows.map((row) => ({
      ...row,
      min: Number(row.min),
      max: Number(row.max),
      grade: String(row.grade || "").trim(),
      remark: String(row.remark || "").trim(),
    }));
    const valid =
      normalizedRows.length > 0 &&
      normalizedRows.every(
        (row) =>
          Number.isFinite(row.min) &&
          Number.isFinite(row.max) &&
          row.min >= 0 &&
          row.max <= 100 &&
          row.min <= row.max &&
          row.grade &&
          row.remark,
      );
    if (!valid) {
      setFeedback("Each grading range needs scores from 0 to 100, a grade, and a remark.");
      return;
    }
    const sorted = [...normalizedRows].sort((a, b) => a.min - b.min);
    const noOverlap = sorted.every(
      (row, index) => index === 0 || sorted[index - 1].max < row.min,
    );
    if (!noOverlap) {
      setFeedback("Grading score ranges cannot overlap.");
      return;
    }
    updateSubjects((current) =>
      current.map((subject) =>
        subject.id === selectedSubjectId
          ? { ...subject, gradingScale: normalizedRows }
          : subject,
      ),
    );
    logActivity(`Updated grading scale for ${selectedSubject.name}`)
      .then(() => {
        setFeedbackSeverity("success");
        setFeedback("Grading scale saved.");
      })
      .catch((activityError) => {
        setFeedbackSeverity("error");
        setFeedback(`Grading scale saved, but the activity log could not be saved: ${activityError.message}`);
      });
  };

  const addGradingRow = () =>
    setGradingRows((current) => [
      ...current,
      { min: "", max: "", grade: "", remark: "" },
    ]);

  const addAllocation = async () => {
    if (!allocation.teacherId || !allocation.classId || !allocation.subjectId) {
      setFeedback("Choose a teacher, class, and subject before adding an allocation.");
      return;
    }
    const subject = availableSubjects.find(
      (item) => item.id === allocation.subjectId,
    );
    if (!subject) {
      setFeedbackSeverity("error");
      setFeedback("Choose a subject listed on this teacher's profile.");
      return;
    }
    const exists = teacherAssignments.some(
      (item) =>
        String(item.teacherId) === String(allocation.teacherId) &&
        item.classId === allocation.classId &&
        item.stream === allocation.stream &&
        item.subjectId === allocation.subjectId,
    );
    if (exists) {
      setFeedback("That teacher allocation already exists.");
      return;
    }
    try {
      await addTeacherAssignment({
        ...allocation,
        subjectName: subject.name,
        subjectCode: subject.code,
      });
    } catch (allocationError) {
      setFeedbackSeverity("error");
      setFeedback(
        allocationError.response?.data?.error ||
          allocationError.message ||
          "Teacher allocation could not be saved.",
      );
      return;
    }
    setAllocation((current) => ({ ...current, subjectId: "" }));
    try {
      await logActivity(
        `Assigned ${getTeacherName(allocation.teacherId)} to ${getClassName(allocation.classId)} (${getSubjectName(allocation.subjectId)})`,
      );
      setFeedbackSeverity("success");
      setFeedback("Teacher allocation added.");
    } catch (activityError) {
      setFeedbackSeverity("error");
      setFeedback(`Allocation saved, but the activity log could not be saved: ${activityError.message}`);
    }
  };

  const removeAllocation = async (assignment) => {
    try {
      await removeTeacherAssignment(assignment);
    } catch (allocationError) {
      setFeedbackSeverity("error");
      setFeedback(
        allocationError.response?.data?.error ||
          allocationError.message ||
          "Teacher allocation could not be removed.",
      );
      return;
    }
    try {
      await logActivity(
        `Removed teacher allocation for ${getTeacherName(assignment.teacherId)} from ${getClassName(assignment.classId)}`,
      );
      setFeedbackSeverity("success");
      setFeedback("Teacher allocation removed.");
    } catch (activityError) {
      setFeedbackSeverity("error");
      setFeedback(`Allocation removed, but the activity log could not be saved: ${activityError.message}`);
    }
  };

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Header title="Settings" subtitle="Configure academic structure, subjects, grading, and teacher allocations." />
      {!canManage && (
        <Alert severity="info" sx={{ mb: 2 }}>
          School-wide settings are managed by a headteacher. You can view the current configuration.
        </Alert>
      )}
      {feedback && <Alert severity={feedbackSeverity} sx={{ mb: 2 }}>{feedback}</Alert>}
      <Card sx={{ borderRadius: 3 }}>
        <Tabs
          value={tab}
          onChange={(_, value) => {
            setTab(value);
            setFeedback("");
            setFeedbackSeverity("info");
          }}
          variant="scrollable"
          scrollButtons="auto"
          aria-label="School settings"
          sx={{ px: { xs: 1, md: 2 }, borderBottom: 1, borderColor: "divider" }}
        >
          <Tab label="Academic Year" />
          <Tab label="School Subjects" />
          <Tab label="Subject Grading System" />
          <Tab label="Teacher Allocations" />
        </Tabs>
        <CardContent sx={{ p: { xs: 2, md: 3 } }}>
          {tab === 0 && (
            <Stack spacing={3} sx={{ maxWidth: 720 }}>
              <Typography variant="h6" fontWeight={700}>Academic year settings</Typography>
              <TextField
                label="Academic Year"
                value={academicConfig.academicYear}
                onChange={(event) => updateAcademicConfig({ academicYear: event.target.value })}
                disabled={!canManage}
                fullWidth
              />
              <TextField
                select
                label="Current Term"
                value={academicConfig.currentTerm}
                onChange={(event) => updateAcademicConfig({ currentTerm: event.target.value })}
                disabled={!canManage}
                fullWidth
              >
                {["Term 1", "Term 2", "Term 3"].map((term) => (
                  <MenuItem value={term} key={term}>{term}</MenuItem>
                ))}
              </TextField>
              <TextField
                select
                label="School Type"
                value={schoolType}
                onChange={async (event) => {
                  try {
                    await updateSchoolType(event.target.value);
                    setFeedbackSeverity("success");
                    setFeedback("School type updated.");
                  } catch (updateError) {
                    setFeedbackSeverity("error");
                    setFeedback(
                      updateError.response?.data?.error ||
                        updateError.message ||
                        "Could not update school type.",
                    );
                  }
                }}
                disabled={!canManage}
                fullWidth
              >
                <MenuItem value="primary">Primary</MenuItem>
                <MenuItem value="secondary">Secondary</MenuItem>
              </TextField>
            </Stack>
          )}

          {tab === 1 && (
            <Stack spacing={3}>
              <Box>
                <Typography variant="h6" fontWeight={700}>School subjects</Typography>
                <Typography variant="body2" color="text.secondary">
                  Create and maintain the subjects used for grading and teacher allocations.
                </Typography>
              </Box>
              {canManage && (
                <Grid container spacing={2} alignItems="center">
                  <Grid item xs={12} sm={5}>
                    <TextField fullWidth label="Subject name" value={subjectName} onChange={(event) => setSubjectName(event.target.value)} />
                  </Grid>
                  <Grid item xs={12} sm={4}>
                    <TextField fullWidth label="Subject code" value={subjectCode} onChange={(event) => setSubjectCode(event.target.value)} />
                  </Grid>
                  <Grid item xs={12} sm={3}>
                    <Stack direction="row" spacing={1}>
                      <Button fullWidth variant="contained" startIcon={editingSubjectId ? <EditOutlinedIcon /> : <AddIcon />} onClick={handleAddSubject}>
                        {editingSubjectId ? "Save" : "Add"}
                      </Button>
                      {editingSubjectId && (
                        <Button
                          onClick={() => {
                            setEditingSubjectId("");
                            setSubjectName("");
                            setSubjectCode("");
                          }}
                        >
                          Cancel
                        </Button>
                      )}
                    </Stack>
                  </Grid>
                </Grid>
              )}
              <Stack spacing={1}>
                {subjects.map((subject) => (
                  <Stack
                    key={subject.id}
                    direction="row"
                    spacing={1}
                    alignItems="center"
                  >
                    <Chip
                      label={`${subject.name} · ${subject.code}`}
                      variant="outlined"
                      sx={{ flex: 1, justifyContent: "flex-start" }}
                    />
                    {canManage && (
                      <>
                        <Button
                          size="small"
                          startIcon={<EditOutlinedIcon />}
                          onClick={() => editSubject(subject)}
                        >
                          Edit
                        </Button>
                        <Button
                          size="small"
                          color="error"
                          startIcon={<DeleteOutlineIcon />}
                          onClick={() => {
                            setSubjectToDelete(subject);
                            setDeleteSubjectOpen(true);
                          }}
                        >
                          Delete
                        </Button>
                      </>
                    )}
                  </Stack>
                ))}
                {subjects.length === 0 && (
                  <Typography variant="body2" color="text.secondary">
                    No subjects configured.
                  </Typography>
                )}
              </Stack>
            </Stack>
          )}

          {tab === 2 && (
            <Stack spacing={3}>
              <Box>
                <Typography variant="h6" fontWeight={700}>Subject grading system</Typography>
                <Typography variant="body2" color="text.secondary">Set non-overlapping score bands and the corresponding grade and remark.</Typography>
              </Box>
              <FormControl sx={{ maxWidth: 480 }} fullWidth>
                <InputLabel id="grading-subject-label">Subject</InputLabel>
                <Select
                  labelId="grading-subject-label"
                  label="Subject"
                  value={selectedSubject?.id || ""}
                  onChange={(event) => setSelectedSubjectId(event.target.value)}
                >
                  {subjects.map((subject) => (
                    <MenuItem value={subject.id} key={subject.id}>{subject.name}</MenuItem>
                  ))}
                </Select>
              </FormControl>
              {!selectedSubject && <Alert severity="info">Add a subject before configuring its grading system.</Alert>}
              {selectedSubject && (
                <Stack spacing={1.5}>
                  {gradingRows.map((row, index) => (
                    <Grid container spacing={1.5} key={`${selectedSubject.id}-grade-${index}`}>
                      <Grid item xs={6} sm={2}>
                        <TextField fullWidth type="number" label="Min" value={row.min} inputProps={{ min: 0, max: 100 }} disabled={!canManage} onChange={(event) => updateGradingRow(index, "min", event.target.value)} />
                      </Grid>
                      <Grid item xs={6} sm={2}>
                        <TextField fullWidth type="number" label="Max" value={row.max} inputProps={{ min: 0, max: 100 }} disabled={!canManage} onChange={(event) => updateGradingRow(index, "max", event.target.value)} />
                      </Grid>
                      <Grid item xs={12} sm={3}>
                        <TextField fullWidth label="Grade" value={row.grade} disabled={!canManage} onChange={(event) => updateGradingRow(index, "grade", event.target.value)} />
                      </Grid>
                      <Grid item xs={12} sm={4}>
                        <TextField fullWidth label="Remark" value={row.remark} disabled={!canManage} onChange={(event) => updateGradingRow(index, "remark", event.target.value)} />
                      </Grid>
                      <Grid item xs={12} sm={1} sx={{ display: "flex", alignItems: "center" }}>
                        {canManage && (
                          <Button color="error" aria-label="Remove grade range" onClick={() => setGradingRows((current) => current.filter((_, rowIndex) => rowIndex !== index))}>
                            <DeleteOutlineIcon />
                          </Button>
                        )}
                      </Grid>
                    </Grid>
                  ))}
                  {canManage && (
                    <Stack direction="row" spacing={1}>
                      <Button variant="outlined" startIcon={<AddIcon />} onClick={addGradingRow}>Add score range</Button>
                      <Button variant="contained" onClick={saveGradingScale}>Save grading system</Button>
                    </Stack>
                  )}
                </Stack>
              )}
            </Stack>
          )}

          {tab === 3 && (
            <Stack spacing={3}>
              <Box>
                <Typography variant="h6" fontWeight={700}>Teacher allocations</Typography>
                <Typography variant="body2" color="text.secondary">Assign the teacher to a class, stream, and subject.</Typography>
              </Box>
              {teacherError && <Alert severity="warning">{teacherError}</Alert>}
              {canManage && (
                <Grid container spacing={2} alignItems="center">
                  <Grid item xs={12} md={3}>
                    <TextField select fullWidth label="Teacher" value={allocation.teacherId} onChange={(event) => setAllocation({ teacherId: event.target.value, classId: "", stream: "", subjectId: "" })}>
                      {teachers.map((teacher) => {
                        const teacherId = teacher._id || teacher.id;
                        return <MenuItem key={teacherId} value={teacherId}>{teacher.name}</MenuItem>;
                      })}
                    </TextField>
                  </Grid>
                  <Grid item xs={12} md={3}>
                    <TextField select fullWidth label="Class" value={allocation.classId} onChange={(event) => setAllocation((current) => ({ ...current, classId: event.target.value, stream: "", subjectId: "" }))}>
                      {classes.map((schoolClass) => <MenuItem key={schoolClass.id} value={schoolClass.id}>{schoolClass.name} ({schoolClass.level})</MenuItem>)}
                    </TextField>
                  </Grid>
                  <Grid item xs={12} md={2}>
                    <TextField select fullWidth label="Stream" value={allocation.stream} onChange={(event) => setAllocation((current) => ({ ...current, stream: event.target.value }))}>
                      <MenuItem value="">All streams</MenuItem>
                      {availableStreams.map((stream) => <MenuItem key={stream} value={stream}>{stream}</MenuItem>)}
                    </TextField>
                  </Grid>
                  <Grid item xs={12} md={2}>
                    <TextField select fullWidth label="Subject" value={allocation.subjectId} onChange={(event) => setAllocation((current) => ({ ...current, subjectId: event.target.value }))}>
                      {availableSubjects.map((subject) => <MenuItem key={subject.id} value={subject.id}>{subject.name}</MenuItem>)}
                    </TextField>
                  </Grid>
                  <Grid item xs={12} md={2}>
                    <Button fullWidth variant="contained" startIcon={<AddIcon />} onClick={addAllocation}>Assign</Button>
                  </Grid>
                </Grid>
              )}
              <Divider />
              <Stack spacing={1.5}>
                {teacherAssignments.map((assignment, index) => (
                  <Stack key={`${assignment.teacherId}-${assignment.classId}-${assignment.subjectId}-${index}`} direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "center" }}>
                    <Typography sx={{ minWidth: { sm: 180 }, fontWeight: 600 }}>{getTeacherName(assignment.teacherId)}</Typography>
                    <Chip size="small" label={getClassName(assignment.classId)} />
                    {assignment.stream && <Chip size="small" label={assignment.stream} variant="outlined" />}
                    <Chip size="small" label={getSubjectName(assignment.subjectId)} color="primary" variant="outlined" />
                    {canManage && <Button color="error" size="small" onClick={() => removeAllocation(assignment)}>Remove</Button>}
                  </Stack>
                ))}
                {teacherAssignments.length === 0 && <Typography color="text.secondary">No teacher allocations configured.</Typography>}
              </Stack>
            </Stack>
          )}
        </CardContent>
      </Card>
      <Dialog
        open={deleteSubjectOpen}
        onClose={() => {
          setDeleteSubjectOpen(false);
          setSubjectToDelete(null);
        }}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Delete subject?</DialogTitle>
        <DialogContent>
          <Typography>
            Delete {subjectToDelete?.name || "this subject"}? Existing teacher
            allocations for this subject will also be removed.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button
            onClick={() => {
              setDeleteSubjectOpen(false);
              setSubjectToDelete(null);
            }}
          >
            Cancel
          </Button>
          <Button color="error" variant="contained" onClick={confirmDeleteSubject}>
            Delete Subject
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default Settings;
