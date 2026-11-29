import * as React from "react";
import {
  Box,
  Typography,
  Button,
  TextField,
  useTheme,
  InputBase,
  IconButton,
  useMediaQuery,
  Card,
  Dialog,
  Chip,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Divider,
  Alert,
  OutlinedInput,
} from "@mui/material";
import * as XLSX from "xlsx";

import { useState, useContext } from "react";
import { AuthContext } from "../../context/AuthContext";
import { apiRequest } from "../../api";
import { tokens } from "../../theme";
import Stack from "@mui/material/Stack";

import SearchIcon from "@mui/icons-material/Search";
import TeachersTable from "../../components/TeachersTable";
// import SaveIcon from "@mui/icons-material/Save";
import AddIcon from "@mui/icons-material/Add";
import ExportIcon from "@mui/icons-material/Download";
import UploadIcon from "@mui/icons-material/Upload";
import Header from "../../components/Header";
import { useSchool } from "../../context/SchoolContext";

const Teachers = () => {
  const theme = useTheme();
  const colors = tokens(theme.palette.mode);
  const [error, setError] = useState("");
  const { user } = useContext(AuthContext);
  const {
    classes: schoolClasses,
    subjects: schoolSubjects,
    teacherAssignments,
    addTeacherAssignment,
  } = useSchool();
  const [open, setOpen] = useState(false);
  const [teacherData, setTeacherData] = useState({
    name: "",
    email: "",
    gender: "",
    password: "",
    phone: "",
    school_name: user?.school_name,
    subjects: "",
    qualification: "",
    experience: "",
    address: "",
    status: "active",
  });
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));

  const [openSuccess, setOpenSuccess] = useState(false);
  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [isexport, setIsexport] = useState(false);
  const [refresh, setRefresh] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [roster, setRoster] = useState([]);
  const [rosterError, setRosterError] = useState("");
  const [assignmentOpen, setAssignmentOpen] = useState(false);
  const [assignmentTeacher, setAssignmentTeacher] = useState("");
  const [assignmentClass, setAssignmentClass] = useState("");
  const [assignmentStream, setAssignmentStream] = useState("");
  const [assignmentSubject, setAssignmentSubject] = useState("");
  const [assignmentFeedback, setAssignmentFeedback] = useState("");
  const canManageAssignments = ["headteacher", "admin", "super-admin"].includes(
    user?.role,
  );
  const selectedSchoolClass = schoolClasses.find(
    (schoolClass) => schoolClass.id === assignmentClass,
  );
  const selectedAssignmentTeacher = roster.find(
    (teacher) => String(teacher._id || teacher.id) === assignmentTeacher,
  );
  const assignmentProfileSubjects = (
    Array.isArray(selectedAssignmentTeacher?.subjects)
      ? selectedAssignmentTeacher.subjects
      : String(selectedAssignmentTeacher?.subjects || "").split(",")
  )
    .map((subject) => String(subject).trim().toLowerCase());
  const assignmentSubjects = schoolSubjects.filter((subject) =>
    [subject.name, subject.code, subject.id]
      .filter(Boolean)
      .some((value) =>
        assignmentProfileSubjects.includes(String(value).trim().toLowerCase()),
      ),
  );

  React.useEffect(() => {
    if (!user?.school_name) return undefined;
    let active = true;
    apiRequest
      .get(`/api/teachers/${encodeURIComponent(user.school_name)}`)
      .then((response) => {
        if (active) setRoster(response.data?.teachers || []);
      })
      .catch(() => {
        if (active)
          setRosterError(
            "Teacher assignments could not load the teacher list.",
          );
      });
    return () => {
      active = false;
    };
  }, [user?.school_name, refresh]);

  const openAssignmentDialog = (teacher = "") => {
    setAssignmentTeacher(String(teacher));
    setAssignmentClass("");
    setAssignmentStream("");
    setAssignmentSubject("");
    setAssignmentFeedback("");
    setAssignmentOpen(true);
  };

  const saveTeacherAssignment = async () => {
    if (!assignmentTeacher || !assignmentClass || !assignmentSubject) {
      setAssignmentFeedback("Select a teacher, class, and subject.");
      return;
    }
    const subject = assignmentSubjects.find(
      (item) => item.id === assignmentSubject,
    );
    if (!subject) {
      setAssignmentFeedback("Choose a subject listed on this teacher's profile.");
      return;
    }
    const alreadyAssigned = teacherAssignments.some(
      (assignment) =>
        String(assignment.teacherId) === assignmentTeacher &&
        assignment.classId === assignmentClass &&
        assignment.stream === assignmentStream &&
        assignment.subjectId === assignmentSubject,
    );
    if (alreadyAssigned) {
      setAssignmentFeedback(
        "This class, stream, and subject are already assigned to the teacher.",
      );
      return;
    }
    try {
      await addTeacherAssignment({
        teacherId: assignmentTeacher,
        classId: assignmentClass,
        stream: assignmentStream,
        subjectId: assignmentSubject,
        subjectName: subject.name,
        subjectCode: subject.code,
      });
      setAssignmentOpen(false);
      setAssignmentFeedback("");
    } catch (assignmentError) {
      setAssignmentFeedback(
        assignmentError.response?.data?.error ||
          assignmentError.message ||
          "Teacher allocation could not be saved.",
      );
    }
  };

  const teacherAssignmentsFor = (teacher) =>
    teacherAssignments.filter(
      (assignment) =>
        String(assignment.teacherId) === String(teacher._id || teacher.id),
    );

  const handleChange = (event) => {
    setTeacherData({ ...teacherData, [event.target.name]: event.target.value });
  };

  const handleClickOpen = () => {
    setOpen(true);
    setIsUploading(true);
  };

  const handleClose = (event, reason) => {
    if (reason !== "backdropClick") {
      setOpen(false);
      setError("");
      clearForm();
      setIsUploading(false);
    }
  };

  const clearForm = () => {
    setTeacherData({
      name: "",
      email: "",
      gender: "",
      password: "",
      phone: "",
      school_name: user?.school_name,
      subjects: "",
      qualification: "",
      experience: "",
      address: "",
      status: "active",
    });
  };

  const handleSave = async () => {
    try {
      const dataToSend = {
        ...teacherData,
        subjects: teacherData.subjects
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      };
      const response = await apiRequest.post("/api/teachers/add", dataToSend);

      const msg = response.data.message;
      setOpenSuccess(msg || "Teacher added successfully!");
      clearForm();
      setOpen(false);
      setError("");
      setRefresh((prev) => !prev);
    } catch (err) {
      setError("Failed. Please check fields and try again.");
    }
  };

  const uploadMultipleFiles = async (selectedFiles) => {
    if (selectedFiles.length === 0) return;

    setIsUploading(true);
    let totalSuccess = 0;
    let totalFailed = 0;
    let allErrors = [];

    for (const file of selectedFiles) {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("school_name", user?.school_name);

      try {
        const response = await apiRequest.post(
          "/api/bulk/teachers/import",
          formData,
          {
            headers: {
              "Content-Type": "multipart/form-data",
            },
          },
        );

        if (response.data.results) {
          totalSuccess += response.data.results.success;
          totalFailed += response.data.results.failed;
          if (
            response.data.results.errors &&
            response.data.results.errors.length > 0
          ) {
            allErrors.push(...response.data.results.errors);
          }
        } else {
          totalSuccess += 1; // For backward compatibility
        }
      } catch (error) {
        totalFailed++;
        const errorMessage =
          error.response?.data?.message || `Failed to upload ${file.name}`;
        allErrors.push(errorMessage);
        console.error(`Failed to upload ${file.name}:`, error);
      }
    }

    setRefresh((prev) => !prev);
    setIsUploading(false);

    if (totalFailed === 0) {
      setOpenSuccess(`${totalSuccess} teacher(s) imported successfully!`);
    } else if (totalSuccess === 0) {
      setError(`Bulk import failed: ${allErrors.join(", ")}`);
    } else {
      setOpenSuccess(
        `${totalSuccess} teacher(s) imported, ${totalFailed} failed. ${allErrors.length > 0 ? "Check console for details." : ""}`,
      );
    }
  };

  const handleFileUpload = (e) => {
    const selectedFiles = Array.from(e.target.files);
    if (selectedFiles.length > 0) {
      uploadMultipleFiles(selectedFiles);
    }
  };

  // Template
  const downloadTemplate = () => {
    // Create a sample template with all required fields
    const templateData = [
      {
        NAME: "John Doe",
        GENDER: "male",
        PHONE: "+256700000000",
        EMAIL: "john.doe@school.com",
        ADDRESS: "123 Main Street, Kampala",
        SUBJECTS: "Mathematics",
        QUALIFICATION: "Professional",
        EXPERIENCE: "5 years",
        STATUS: "Active",
        PASSWORD: "12345",
      },
      {
        NAME: "Kara",
        GENDER: "female",
        PHONE: "+256700353185",
        EMAIL: "kara@gmail.com",
        ADDRESS: "123 Main, Kampala",
        SUBJECTS: "Mathematics",
        QUALIFICATION: "Professional",
        EXPERIENCE: "10 years",
        STATUS: "Active",
        PASSWORD: "12345",
      },
    ];

    const worksheet = XLSX.utils.json_to_sheet(templateData);
    const workbook = XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(workbook, worksheet, "Teacher_Template");

    XLSX.writeFile(workbook, "teaher_import_template.xlsx");
  };

  React.useEffect(() => {
    if (openSuccess) {
      const timer = setTimeout(() => {
        setOpenSuccess(false);
      }, 3000);
      return () => clearTimeout(timer);
    }
    if (error) {
      const timer = setTimeout(() => {
        setError("");
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [openSuccess, error]);

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Box mb={2}>
        {error && (
          <Box>
            <Alert severity="info" sx={{ color: colors.blueAccent[300] }}>
              {error}
            </Alert>
          </Box>
        )}
        {openSuccess && (
          <Box sx={{ color: colors.blueAccent[300] }}>
            <Alert severity="success" sx={{ color: colors.blueAccent[300] }}>
              {openSuccess}
            </Alert>
          </Box>
        )}
        <Header
          title="Teachers"
          subtitle="Manage teacher records, subjects, and assignments."
          action={
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={handleClickOpen}
            >
              + Add Teacher
            </Button>
          }
        />
      </Box>
      {/* here */}

      <Card sx={{ p: { xs: 2, md: 3 }, mb: 2, borderRadius: 3 }}>
        <Stack
          direction={{ xs: "column", sm: "row" }}
          justifyContent="space-between"
          alignItems={{ sm: "center" }}
          spacing={1}
          sx={{ mb: 2 }}
        >
          <Box>
            <Typography variant="h6" fontWeight={700}>
              Class & subject allocations
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Review each teacher&apos;s classes, streams, and assigned
              subjects.
            </Typography>
          </Box>
          {canManageAssignments && (
            <Button
              variant="outlined"
              startIcon={<AddIcon />}
              onClick={() => openAssignmentDialog()}
            >
              Assign Class & Subject
            </Button>
          )}
        </Stack>
        {rosterError && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            {rosterError}
          </Alert>
        )}
        <Stack spacing={1.5} divider={<Divider flexItem />}>
          {roster.map((teacher) => {
            const assignedItems = teacherAssignmentsFor(teacher);
            return (
              <Stack
                key={teacher._id || teacher.id}
                direction={{ xs: "column", md: "row" }}
                spacing={1.5}
                alignItems={{ md: "center" }}
              >
                <Typography sx={{ fontWeight: 700, minWidth: { md: 180 } }}>
                  {teacher.name}
                </Typography>
                <Stack
                  direction="row"
                  spacing={0.75}
                  useFlexGap
                  flexWrap="wrap"
                  sx={{ flex: 1 }}
                >
                  {assignedItems.map((assignment, index) => {
                    const schoolClass = schoolClasses.find(
                      (item) => item.id === assignment.classId,
                    );
                    const subject = schoolSubjects.find(
                      (item) => item.id === assignment.subjectId,
                    );
                    return (
                      <Chip
                        key={`${assignment.classId}-${assignment.subjectId}-${index}`}
                        size="small"
                        color="primary"
                        variant="outlined"
                        label={[
                          schoolClass?.name || "Class",
                          assignment.stream || "All streams",
                          subject?.name || "Subject",
                        ].join(" · ")}
                      />
                    );
                  })}
                  {assignedItems.length === 0 && (
                    <Typography variant="body2" color="text.secondary">
                      No allocations yet
                    </Typography>
                  )}
                </Stack>
                {canManageAssignments && (
                  <Button
                    size="small"
                    onClick={() =>
                      openAssignmentDialog(teacher._id || teacher.id)
                    }
                  >
                    Assign
                  </Button>
                )}
              </Stack>
            );
          })}
          {roster.length === 0 && !rosterError && (
            <Typography color="text.secondary">No teachers found.</Typography>
          )}
        </Stack>
      </Card>

      <Card sx={{ p: { xs: 2, md: 3 }, mb: 2, borderRadius: 3 }}>
        <Stack
          direction={{ xs: "column", md: "row" }}
          spacing={1}
          mt="10px"
          mb="5px"
          alignItems={{ xs: "stretch", md: "center" }}
          sx={{
            width: "100%",
            display: "flex",
            flexDirection: [isMobile ? "column" : "row"],
          }}
        >
          <Stack
            spacing={2}
            direction={{ xs: "column", sm: "row" }}
            sx={{ flex: 1, width: { xs: "100%", md: "auto" } }}
          >
            <Button
              sx={{
                color: colors.blueAccent[300],
                width: { xs: "100%", sm: "auto" },
                minWidth: { xs: "100%", sm: "50px" },
              }}
              onClick={downloadTemplate}
              variant="outlined"
              color={theme.palette.mode === "dark" ? "primary" : "secondary"}
            >
              Download Template
            </Button>

            {/* Single upload button for multiple files */}
            <Box
              sx={{
                color: colors.blueAccent[300],
                width: { xs: "100%", sm: "auto" },
              }}
            >
              <input
                type="file"
                accept=".xlsx,.xls"
                multiple
                onChange={handleFileUpload}
                style={{ display: "none" }}
                id="upload-files-input"
              />
              <Button
                component="label"
                htmlFor="upload-files-input"
                disabled={isUploading}
                sx={{
                  color: colors.primary[500],
                  width: { xs: "100%", sm: "auto" },
                  minWidth: { xs: "100%", sm: "50px" },
                }}
                variant="contained"
                startIcon={<UploadIcon />}
                color={theme.palette.mode === "dark" ? "secondary" : "primary"}
              >
                {isUploading ? "Importing..." : "Bulk Import"}
              </Button>
            </Box>

            <Button
              variant="contained"
              sx={{
                color: colors.primary[500],
                width: { xs: "100%", sm: "auto" },
                minWidth: { xs: "100%", sm: "50px" },
              }}
              onClick={setIsexport.bind(null, true)}
              startIcon={<ExportIcon />}
              color={theme.palette.mode === "dark" ? "secondary" : "primary"}
            >
              Export
            </Button>
          </Stack>

          <Box
            display="flex"
            flexDirection={{ xs: "column", sm: "row" }}
            gap={2}
            sx={{ width: { xs: "100%", md: "auto" } }}
          >
            {/* SearchIcon */}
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
                sx={{
                  color: colors.blueAccent[300],
                  flex: 1,
                  px: 2,
                }}
                placeholder="Search by name"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <IconButton type="button" sx={{ color: colors.blueAccent[300] }}>
                <SearchIcon />
              </IconButton>
            </Box>

            {/* All Students */}
            <Box
              sx={{
                color: colors.blueAccent[300],
                width: { xs: "100%", sm: "150px" },
              }}
            >
              <FormControl fullWidth>
                <InputLabel id="classLevel-label">Class</InputLabel>
                <Select
                  labelId="label"
                  value={classFilter}
                  label="Class"
                  onChange={(e) => setClassFilter(e.target.value)}
                >
                  <MenuItem value="">
                    <em>All Students</em>
                  </MenuItem>
                  <MenuItem value="S1">S1</MenuItem>
                  <MenuItem value="S2">S2</MenuItem>
                  <MenuItem value="S3">S3</MenuItem>
                  <MenuItem value="S4">S4</MenuItem>
                  <MenuItem value="S5">S5</MenuItem>
                  <MenuItem value="S6">S6</MenuItem>
                </Select>
              </FormControl>
            </Box>
          </Box>
        </Stack>
      </Card>

      {/* end */}

      <Card sx={{ p: { xs: 1, md: 2 }, borderRadius: 3, overflow: "hidden" }}>
        <TeachersTable
          search={search}
          classFilter={classFilter}
          isexport={isexport}
          refresh={refresh}
        />
      </Card>

      {/* Add Teacher Dialog */}
      <Dialog open={open} onClose={handleClose} maxWidth="md" fullWidth>
        <DialogTitle
          sx={{
            backgroundColor: colors.primary[400],
            color: colors.greenAccent[300],
          }}
        >
          Add New Teacher
        </DialogTitle>
        <DialogContent>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2, pt: 1 }}>
            <Box sx={{ display: "flex", gap: 2 }}>
              <TextField
                fullWidth
                label="Full Name"
                name="name"
                value={teacherData.name}
                onChange={handleChange}
                required
              />
              <TextField
                fullWidth
                label="Email"
                name="email"
                type="email"
                value={teacherData.email}
                onChange={handleChange}
                required
              />
            </Box>
            <Box sx={{ display: "flex", gap: 2 }}>
              <TextField
                fullWidth
                label="Password"
                name="password"
                type="password"
                value={teacherData.password}
                onChange={handleChange}
                required
              />
              <TextField
                fullWidth
                label="Phone"
                name="phone"
                value={teacherData.phone}
                onChange={handleChange}
              />
            </Box>
            <Box sx={{ display: "flex", gap: 2 }}>
              <FormControl fullWidth>
                <InputLabel>Gender</InputLabel>
                <Select
                  name="gender"
                  value={teacherData.gender}
                  onChange={handleChange}
                  input={<OutlinedInput label="Gender" />}
                >
                  <MenuItem value="male">Male</MenuItem>
                  <MenuItem value="female">Female</MenuItem>
                </Select>
              </FormControl>
              <FormControl fullWidth>
                <InputLabel>Status</InputLabel>
                <Select
                  name="status"
                  value={teacherData.status}
                  onChange={handleChange}
                  input={<OutlinedInput label="Status" />}
                >
                  <MenuItem value="active">Active</MenuItem>
                  <MenuItem value="inactive">Inactive</MenuItem>
                </Select>
              </FormControl>
            </Box>
            <TextField
              fullWidth
              label="Subjects (comma-separated)"
              name="subjects"
              value={teacherData.subjects}
              onChange={handleChange}
              placeholder="Mathematics, Physics, Chemistry"
            />
            <Box sx={{ display: "flex", gap: 2 }}>
              <TextField
                fullWidth
                label="Qualification"
                name="qualification"
                value={teacherData.qualification}
                onChange={handleChange}
              />
              <TextField
                fullWidth
                label="Experience"
                name="experience"
                value={teacherData.experience}
                onChange={handleChange}
                placeholder="e.g., 5 years"
              />
            </Box>
            <TextField
              fullWidth
              label="Address"
              name="address"
              multiline
              rows={2}
              value={teacherData.address}
              onChange={handleChange}
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClose}>Cancel</Button>
          <Button onClick={handleSave} variant="contained" color="primary">
            Add Teacher
          </Button>
        </DialogActions>
      </Dialog>

      {/* Success Dialog */}
      <Dialog open={openSuccess} onClose={() => setOpenSuccess(false)}>
        <DialogTitle>Success</DialogTitle>
        <DialogContent>
          <Typography>{openSuccess}</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenSuccess(false)}>OK</Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={assignmentOpen}
        onClose={() => setAssignmentOpen(false)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>Assign Class & Subject</DialogTitle>
        <DialogContent>
          {assignmentFeedback && (
            <Alert severity="info" sx={{ mb: 2 }}>
              {assignmentFeedback}
            </Alert>
          )}
          <Stack spacing={2} sx={{ pt: 1 }}>
            <FormControl fullWidth>
              <InputLabel id="assignment-teacher-label">Teacher</InputLabel>
              <Select
                labelId="assignment-teacher-label"
                label="Teacher"
                value={assignmentTeacher}
                onChange={(event) => {
                  setAssignmentTeacher(event.target.value);
                  setAssignmentSubject("");
                }}
              >
                {roster.map((teacher) => {
                  const teacherId = String(teacher._id || teacher.id);
                  return (
                    <MenuItem key={teacherId} value={teacherId}>
                      {teacher.name}
                    </MenuItem>
                  );
                })}
              </Select>
            </FormControl>
            <FormControl fullWidth>
              <InputLabel id="assignment-class-label">Class</InputLabel>
              <Select
                labelId="assignment-class-label"
                label="Class"
                value={assignmentClass}
                onChange={(event) => {
                  setAssignmentClass(event.target.value);
                  setAssignmentStream("");
                  setAssignmentSubject("");
                }}
              >
                {schoolClasses.map((schoolClass) => (
                  <MenuItem key={schoolClass.id} value={schoolClass.id}>
                    {schoolClass.name} ({schoolClass.level})
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl fullWidth>
              <InputLabel id="assignment-stream-label">Stream</InputLabel>
              <Select
                labelId="assignment-stream-label"
                label="Stream"
                value={assignmentStream}
                onChange={(event) => setAssignmentStream(event.target.value)}
              >
                <MenuItem value="">All streams</MenuItem>
                {(selectedSchoolClass?.streams || []).map((stream) => (
                  <MenuItem key={stream} value={stream}>
                    {stream}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl fullWidth>
              <InputLabel id="assignment-subject-label">Subject</InputLabel>
              <Select
                labelId="assignment-subject-label"
                label="Subject"
                value={assignmentSubject}
                onChange={(event) => setAssignmentSubject(event.target.value)}
              >
                {assignmentSubjects.map((subject) => (
                  <MenuItem key={subject.id} value={subject.id}>
                    {subject.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2.5, pt: 0 }}>
          <Button onClick={() => setAssignmentOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={saveTeacherAssignment}
            disabled={!assignmentSubjects.length}
          >
            Save Allocation
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default Teachers;
