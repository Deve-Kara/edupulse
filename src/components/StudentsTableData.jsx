import * as React from "react";
import * as XLSX from "xlsx";
import { useState, useEffect, useCallback } from "react";
import { useContext } from "react";
import { apiRequest } from "../api";
import { AuthContext } from "../context/AuthContext";
import { saveAs } from "file-saver";
import {
  Box,
  Alert,
  Typography,
  Button,
  useTheme,
  useMediaQuery,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Grid,
  Avatar,
  Stack,
  Divider,
  IconButton,
  Chip,
} from "@mui/material";
import { DataGrid } from "@mui/x-data-grid";
import VisibilityIcon from "@mui/icons-material/Visibility";
import DeleteIcon from "@mui/icons-material/Delete";
import { tokens } from "../theme";
import { useSchool } from "../context/SchoolContext";
import { uploadImageFile } from "../utils/imageUpload";

const normalizeClassName = (value) =>
  String(value || "").replace(/\s|\./g, "").toUpperCase();

function StudentsTable({ search, classFilter, isexport, refresh }) {
  const theme = useTheme();
  const colors = tokens(theme.palette.mode);
  const { user } = useContext(AuthContext);
  const { schoolType, classes: schoolClasses = [] } = useSchool();
  const showCombination = schoolType === "secondary";
  const canManageStudents = ["admin", "headteacher", "super-admin"].includes(
    user?.role,
  );
  const [students, setStudents] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = React.useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const fetchRequestSequence = React.useRef(0);

  // Responsive breakpoints
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  // const isTablet = useMediaQuery(theme.breakpoints.down("md"));

  // Profile modal state
  const [profileOpen, setProfileOpen] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [editMode, setEditMode] = useState(false);
  const [editedStudent, setEditedStudent] = useState({});

  const fetchStudents = useCallback(async () => {
    const requestSequence = ++fetchRequestSequence.current;
    if (!user?.school_name) {
      setStudents([]);
      setTotalPages(1);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(isMobile ? 5 : 10),
        search,
        class: classFilter,
      });
      const res = await apiRequest.get(
        `/api/admin/students/${encodeURIComponent(user.school_name)}?${params}`,
      );
      if (requestSequence === fetchRequestSequence.current) {
        setStudents(Array.isArray(res.data.students) ? res.data.students : []);
        setTotalPages(Math.max(Number(res.data.pages) || 1, 1));
      }
    } catch (err) {
      if (requestSequence === fetchRequestSequence.current) {
        setError(
          err.response?.data?.message ||
            err.response?.data?.error ||
            "Students could not be loaded.",
        );
      }
    } finally {
      if (requestSequence === fetchRequestSequence.current) setLoading(false);
    }
  }, [user?.school_name, page, search, classFilter, isMobile]);

  useEffect(() => {
    setPage(1);
  }, [search, classFilter]);

  useEffect(() => {
    fetchStudents();
  }, [fetchStudents, refresh]);

  const deleteStudent = async () => {
    if (!deleteTarget?.id || !canManageStudents) return;
    setDeleting(true);
    try {
      const response = await apiRequest.delete(
        `/api/admin/delete-student/${deleteTarget.id}`,
      );
      if (!response.data?.studentId) {
        throw new Error(
          response.data?.message || "The student record was not deleted.",
        );
      }
      const remainingStudents = students.filter(
        (student) => String(student._id) !== String(deleteTarget.id),
      );
      setStudents(remainingStudents);
      setDeleteTarget(null);
      if (!remainingStudents.length && page > 1) {
        setPage((current) => current - 1);
      } else {
        await fetchStudents();
      }
    } catch (deleteError) {
      setError(
        deleteError.response?.data?.message ||
          deleteError.response?.data?.error ||
          deleteError.message ||
          "Student could not be deleted.",
      );
    } finally {
      setDeleting(false);
    }
  };

  const handleViewProfile = (student) => {
    setSelectedStudent(student);
    setEditedStudent({ ...student });
    setEditMode(false);
    setProfileOpen(true);
  };

  const handleEditProfile = () => {
    setEditMode(true);
  };

  const handleSaveProfile = async () => {
    if (!canManageStudents || !selectedStudent) return;
    if (
      !String(editedStudent.name || "").trim() ||
      !String(editedStudent.email || "").trim() ||
      !String(editedStudent.classLevel || "").trim() ||
      !String(editedStudent.stream || "").trim() ||
      !String(editedStudent.admissionNumber || "").trim() ||
      !String(editedStudent.username || "").trim()
    ) {
      setError("Name, email, class, stream, admission number, and username are required.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(editedStudent.email.trim())) {
      setError("Enter a valid student email address.");
      return;
    }
    setSavingProfile(true);
    setError("");
    try {
      const response = await apiRequest.put(
        `/api/admin/update-student/${selectedStudent._id || selectedStudent.id}`,
        {
          ...editedStudent,
          name: editedStudent.name.trim(),
          email: editedStudent.email.trim().toLowerCase(),
          username: editedStudent.username.trim().toLowerCase(),
          gender: String(editedStudent.gender || "").toLowerCase(),
          combination: showCombination
            ? editedStudent.combination || "N/A"
            : "N/A",
        },
      );
      if (!response.data?.student) {
        throw new Error(
          response.data?.message || "The student record was not updated.",
        );
      }

      setEditMode(false);
      setProfileOpen(false);
      setSelectedStudent(null);
      await fetchStudents();
    } catch (saveError) {
      setError(
        saveError.response?.data?.message ||
          saveError.response?.data?.error ||
          saveError.message ||
          "Student could not be updated.",
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCancelEdit = () => {
    setEditedStudent({ ...selectedStudent });
    setEditMode(false);
  };

  const handleCloseProfile = () => {
    setProfileOpen(false);
    setSelectedStudent(null);
    setEditMode(false);
  };

  const handleInputChange = (field, value) => {
    setEditedStudent((prev) => ({
      ...prev,
      [field]: value,
      ...(field === "classLevel" ? { stream: "" } : {}),
    }));
  };

  const activeProfileClass = schoolClasses.find(
    (schoolClass) =>
      normalizeClassName(schoolClass.name) ===
      normalizeClassName(
        editMode ? editedStudent.classLevel : selectedStudent?.classLevel,
      ),
  );
  const profileClassOptions = [
    ...schoolClasses,
    ...(selectedStudent?.classLevel &&
    !schoolClasses.some(
      (schoolClass) =>
        normalizeClassName(schoolClass.name) ===
        normalizeClassName(selectedStudent.classLevel),
    )
      ? [{ id: selectedStudent.classLevel, name: selectedStudent.classLevel }]
      : []),
  ];
  const sameProfileClass =
    !editMode ||
    normalizeClassName(editedStudent.classLevel) ===
      normalizeClassName(selectedStudent?.classLevel);
  const profileStreamOptions = Array.from(
    new Set([
      ...(Array.isArray(activeProfileClass?.streams)
        ? activeProfileClass.streams
        : []),
      ...(sameProfileClass && selectedStudent?.stream
        ? [selectedStudent.stream]
        : []),
      ...(editedStudent.stream ? [editedStudent.stream] : []),
    ]),
  );

  const handlePhotoUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const photo = await uploadImageFile(file);
      handleInputChange("photo", photo);
      setError("");
    } catch (uploadError) {
      setError(uploadError.message);
    } finally {
      event.target.value = "";
    }
  };

  const capusername = (uname) => {
    if (!uname) return ""; // Handle empty or null strings
    return uname.charAt(0).toUpperCase() + uname.slice(1);
  };

  const exportExcel = useCallback(() => {
    const exportData = students?.map((student) => ({
      "ADMISSION NO": student.admissionNumber,
      NAME: capusername(student.name),
      CLASS: capusername(student.classLevel),
      STREAM: capusername(student.stream),
      GENDER: capusername(student.gender),
      PHONE: student.phone || "",
      EMAIL: student.email || "",
      NIN: student.nin || "",
      ...(showCombination
        ? { COMBINATION: capusername(student.combination) }
        : {}),
      ADDRESS: student.address || "",
      "HEALTH STATUS": capusername(student.healthStatus),
      "EMERGENCY CONTACT": student.emergencyContact || "",
      USERNAME: student.username || "",
      LIN: student.lin || "",
      PASSWORD: "RESERVED", // Default password for bulk import
    }));
    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(workbook, worksheet, "Students");

    const wbout = XLSX.write(workbook, { bookType: "xlsx", type: "array" });
    const blob = new Blob([wbout], { type: "application/octet-stream" });
    saveAs(blob, "students.xlsx");
  }, [students, showCombination]);

  //   export run once
  useEffect(() => {
    if (isexport) {
      exportExcel();
      return;
    }
  }, [isexport, exportExcel]);

  const columns = [
    {
      field: "id",
      headerName: "ID",
      minWidth: isMobile ? 80 : 100,
      flex: isMobile ? 0.8 : 1,
      hide: true, // Hide admission on mobile
    },
    {
      field: "admissionNumber",
      headerName: "Admission",
      minWidth: isMobile ? 80 : 100,
      flex: isMobile ? 0.8 : 1,
      hide: isMobile, // Hide admission number on mobile
    },
    {
      field: "name",
      headerName: "Name",
      minWidth: isMobile ? 100 : 150,
      flex: isMobile ? 2 : 2,
      hide: false,
    },
    {
      field: "classLevel",
      headerName: "Class",
      minWidth: isMobile ? 60 : 80,
      flex: isMobile ? 0.8 : 0.8,
      hide: false,
    },
    {
      field: "stream",
      headerName: "Stream",
      minWidth: isMobile ? 60 : 80,
      flex: isMobile ? 0.6 : 0.8,
      hide: isMobile, // Always hide stream
    },
    {
      field: "gender",
      headerName: "Gender",
      minWidth: isMobile ? 60 : 80,
      flex: isMobile ? 0.8 : 0.8,
      hide: false,
      renderCell: (params) => capusername(params.value),
    },
    {
      field: "status",
      headerName: "Status",
      minWidth: isMobile ? 60 : 80,
      flex: isMobile ? 0.6 : 0.8,
      hide: false,
      renderCell: (params) => {
        const status = params.value || "Active";
        const color =
          status === "Detained / Repeat"
            ? "error"
            : status === "Promoted"
              ? "success"
              : status === "Graduated"
                ? "info"
                : "default";
        return <Chip size="small" label={status} color={color} />;
      },
    },
    {
      field: "phone",
      headerName: "Phone",
      minWidth: isMobile ? 60 : 80,
      flex: isMobile ? 0.8 : 0.8,
      hide: true, // Hide phone on mobile
    },
    {
      field: "email",
      headerName: "Email",
      minWidth: isMobile ? 100 : 150,
      flex: isMobile ? 2 : 2,
      hide: true,
    },
    {
      field: "nin",
      headerName: "NIN",
      minWidth: isMobile ? 60 : 80,
      flex: isMobile ? 0.8 : 0.8,
      hide: true,
    },
    ...(showCombination
      ? [{
      field: "combination",
      headerName: "Combination",
      minWidth: isMobile ? 80 : 120,
      flex: isMobile ? 0.8 : 1.0,
      hide: true,
      }]
      : []),
    {
      field: "address",
      headerName: "Address",
      minWidth: isMobile ? 100 : 150,
      flex: isMobile ? 2 : 2,
      hide: true,
    },
    {
      field: "healthStatus",
      headerName: "Health Status",
      minWidth: isMobile ? 100 : 150,
      flex: isMobile ? 2 : 2,
      hide: true,
    },
    {
      field: "emergencyContact",
      headerName: "Emergency Contact",
      minWidth: isMobile ? 100 : 150,
      flex: isMobile ? 2 : 2,
      hide: isMobile,
    },
    {
      field: "username",
      headerName: "Username",
      minWidth: isMobile ? 80 : 120,
      flex: isMobile ? 0.8 : 1.0,
      hide: true,
    },
    {
      field: "lin",
      headerName: "LIN",
      minWidth: isMobile ? 80 : 120,
      flex: isMobile ? 0.8 : 1.0,
      hide: true,
    },
    {
      field: "actions",
      headerName: "Action",
      minWidth: isMobile ? 80 : 120,
      flex: isMobile ? 0.8 : 1.0,
      hide: false,
      renderCell: (params) => (
        <Box display="flex" justifyContent="center" width="100%" gap={0.2}>
          <IconButton
            onClick={() => handleViewProfile(params.row)}
            size="small"
            sx={{
              color:
                theme.palette.mode === "dark"
                  ? theme.palette.primary.light
                  : theme.palette.primary.main,
              "&:hover": {
                backgroundColor:
                  theme.palette.mode === "dark"
                    ? theme.palette.primary.dark
                    : theme.palette.primary.light,
                color: theme.palette.primary.contrastText,
              },
            }}
            title="View Profile"
          >
            <VisibilityIcon fontSize="medium" />
          </IconButton>
          {canManageStudents && (
            <IconButton
              onClick={() => setDeleteTarget(params.row)}
              size="small"
              sx={{
                color:
                  theme.palette.mode === "dark"
                    ? theme.palette.error.light
                    : theme.palette.error.main,
                "&:hover": {
                  backgroundColor:
                    theme.palette.mode === "dark"
                      ? theme.palette.error.dark
                      : theme.palette.error.light,
                  color: theme.palette.error.contrastText,
                },
              }}
              title="Delete"
              aria-label={`Delete ${params.row.name}`}
            >
              <DeleteIcon fontSize="medium" />
            </IconButton>
          )}
        </Box>
      ),
    },
  ];

  const rows =
    students?.map((student) => ({
      id: student._id,
      admissionNumber: student.admissionNumber,
      name: capusername(student.name),
      classLevel: capusername(student.classLevel),
      stream: capusername(student.stream),
      gender: student.gender || "",
      status: student.status || "Active",
      userId: student.userId,
      photo: student.photo,
      phone: student.phone,
      email: student.email,
      nin: student.nin,
      ...(showCombination ? { combination: student.combination } : {}),
      address: student.address,
      healthStatus: student.healthStatus,
      emergencyContact: student.emergencyContact,
      username: student.username,
      lin: student.lin,
    })) || [];

  return (
    <div>
      {error && (
        <Alert severity="error" sx={{ mb: 1.5 }} onClose={() => setError("")}>
          {error}
        </Alert>
      )}
      <Box
        sx={{
          height: isMobile ? 350 : 400,
          width: "100%",
          overflowX: "auto",
          overflowY: "hidden",
          "& .MuiDataGrid-root": {
            border: "none",
            fontSize: isMobile ? "0.75rem" : "0.875rem",
          },
          "& .MuiDataGrid-cell": {
            borderBottom: "1px solid #ddd",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
            py: isMobile ? 1 : 1.5,
          },
          "& .MuiDataGrid-columnHeaders": {
            backgroundColor: theme.palette.primary.main,
            color: theme.palette.primary.contrastText,
            borderBottom: "none",
            fontSize: isMobile ? "0.75rem" : "0.875rem",
            fontWeight: 600,
            minHeight: isMobile ? "40px" : "56px",
          },
          "& .MuiDataGrid-columnHeaderTitle": {
            fontWeight: 600,
          },
          "& .MuiDataGrid-virtualScroller": {
            overflowX: "auto",
          },
          "& .MuiDataGrid-footerContainer": {
            borderTop: "none",
            backgroundColor: theme.palette.background.paper,
            minHeight: isMobile ? "40px" : "56px",
          },
          "& .MuiDataGrid-row": {
            minHeight: isMobile ? "40px" : "52px",
          },
        }}
      >
        <DataGrid
          rows={rows}
          columns={columns}
          loading={loading}
          pageSize={isMobile ? 5 : 10}
          hideFooter
          disableSelectionOnClick
          disableColumnMenu
          disableColumnFilter
          disableColumnSelector
          disableDensitySelector
          hideFooterSelectedRowCount
          sx={{
            "& .MuiDataGrid-cell:focus": {
              outline: "none",
            },
            "& .MuiDataGrid-row:hover": {
              backgroundColor: theme.palette.action.hover,
            },
            "& .MuiDataGrid-cell:focus-within": {
              outline: "none",
            },
          }}
        />
      </Box>

      <div style={{ marginTop: "10px" }}>
        <Button
          disabled={page === 1}
          onClick={() => setPage(page - 1)}
          sx={{ p: 1 }}
          variant="contained"
          color={theme.palette.mode === "dark" ? "secondary" : "primary"}
        >
          Prev
        </Button>

        <span style={{ margin: "10px" }}>Page {page}</span>

        <Button
          disabled={page >= totalPages || loading}
          onClick={() => setPage((current) => current + 1)}
          sx={{ p: 1 }}
          variant="contained"
          color={theme.palette.mode === "dark" ? "secondary" : "primary"}
        >
          Next
        </Button>
        <Typography component="span" variant="body2" sx={{ ml: 1, color: "text.secondary" }}>
          of {totalPages}
        </Typography>
      </div>

      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Delete this student?</DialogTitle>
        <DialogContent>
          <Typography color="text.secondary">
            This will permanently delete {deleteTarget?.name || "the student"} and their linked student login.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setDeleteTarget(null)} disabled={deleting}>
            Cancel
          </Button>
          <Button
            color="error"
            variant="contained"
            onClick={deleteStudent}
            disabled={deleting}
          >
            {deleting ? "Deleting..." : "Delete student"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Student Profile Modal */}
      <Dialog
        open={profileOpen}
        onClose={handleCloseProfile}
        maxWidth="md"
        fullWidth
        fullScreen={isMobile}
      >
        <DialogTitle
          sx={{
            backgroundColor: theme.palette.primary.main,
            color: theme.palette.primary.contrastText,
            display: "flex",
            alignItems: "center",
            gap: 2,
          }}
        >
          <Avatar
            sx={{
              bgcolor: theme.palette.secondary.main,
              width: 40,
              height: 40,
            }}
          >
            {selectedStudent?.name?.charAt(0)?.toUpperCase()}
          </Avatar>

          <Typography variant="h6">
            {editMode ? "Edit Student Profile" : "Student Profile"}
          </Typography>
        </DialogTitle>

        <DialogContent sx={{ p: 3 }}>
          {error && (
            <Alert severity="error" sx={{ mt: 1 }} onClose={() => setError("")}>
              {error}
            </Alert>
          )}
          {selectedStudent && (
            <Box sx={{ mt: 2 }}>
              <Grid container spacing={3}>
                <Grid item xs={12}>
                  <Stack direction="row" spacing={2} alignItems="center">
                    <Avatar
                      src={
                        (editMode ? editedStudent.photo : selectedStudent.photo) ||
                        undefined
                      }
                      alt={selectedStudent.name}
                      sx={{ width: 72, height: 72 }}
                    >
                      {selectedStudent.name?.charAt(0)?.toUpperCase()}
                    </Avatar>
                    {editMode && (
                      <Button component="label" variant="outlined">
                        Change photo
                        <input
                          hidden
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          onChange={handlePhotoUpload}
                        />
                      </Button>
                    )}
                  </Stack>
                </Grid>
                {/* Basic Information */}
                <Grid item xs={12}>
                  <Typography
                    variant="h6"
                    gutterBottom
                    sx={{
                      color:
                        theme.palette.mode === "dark" ? "secondary" : "primary",
                    }}
                  >
                    Basic Information{" "}
                  </Typography>
                  <Divider sx={{ mb: 2 }} />
                </Grid>

                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="Admission Number"
                    value={
                      editMode
                        ? editedStudent.admissionNumber || ""
                        : selectedStudent.admissionNumber || ""
                    }
                    onChange={(e) =>
                      handleInputChange("admissionNumber", e.target.value)
                    }
                    InputProps={{ readOnly: !editMode }}
                    variant={editMode ? "outlined" : "filled"}
                  />
                </Grid>

                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="Full Name"
                    value={
                      editMode
                        ? editedStudent.name || ""
                        : selectedStudent.name || ""
                    }
                    onChange={(e) => handleInputChange("name", e.target.value)}
                    InputProps={{ readOnly: !editMode }}
                    variant={editMode ? "outlined" : "filled"}
                  />
                </Grid>

                <Grid item xs={12} sm={6}>
                  <FormControl
                    fullWidth
                    variant={editMode ? "outlined" : "filled"}
                  >
                    <InputLabel>Gender</InputLabel>
                    <Select
                      value={
                        editMode
                          ? editedStudent.gender || ""
                          : selectedStudent.gender || ""
                      }
                      onChange={(e) =>
                        handleInputChange("gender", e.target.value)
                      }
                      readOnly={!editMode}
                      inputProps={{ readOnly: !editMode }}
                    >
                      <MenuItem value="male">Male</MenuItem>
                      <MenuItem value="female">Female</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>

                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="Email"
                    value={
                      editMode
                        ? editedStudent.email || ""
                        : selectedStudent.email || ""
                    }
                    onChange={(e) => handleInputChange("email", e.target.value)}
                    InputProps={{ readOnly: !editMode }}
                    variant={editMode ? "outlined" : "filled"}
                  />
                </Grid>

                {/* Academic Information */}
                <Grid item xs={12}>
                  <Typography
                    variant="h6"
                    gutterBottom
                    color="primary"
                    sx={{
                      color:
                        theme.palette.mode === "dark" ? "secondary" : "primary",
                      mt: 2,
                    }}
                  >
                    Academic Information
                  </Typography>
                  <Divider sx={{ mb: 2 }} />
                </Grid>

                <Grid item xs={12} sm={6}>
                  <FormControl
                    fullWidth
                    variant={editMode ? "outlined" : "filled"}
                  >
                    <InputLabel>Class Level</InputLabel>
                    <Select
                      value={
                        editMode
                          ? editedStudent.classLevel || ""
                          : selectedStudent.classLevel || ""
                      }
                      onChange={(e) =>
                        handleInputChange("classLevel", e.target.value)
                      }
                      readOnly={!editMode}
                      inputProps={{ readOnly: !editMode }}
                    >
                      {profileClassOptions.map((schoolClass) => (
                        <MenuItem key={schoolClass.id || schoolClass.name} value={schoolClass.name}>
                          {schoolClass.name}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>

                <Grid item xs={12} sm={6}>
                  <FormControl
                    fullWidth
                    variant={editMode ? "outlined" : "filled"}
                  >
                    <InputLabel>Stream</InputLabel>
                    <Select
                      value={
                        editMode
                          ? editedStudent.stream || ""
                          : selectedStudent.stream || ""
                      }
                      onChange={(e) =>
                        handleInputChange("stream", e.target.value)
                      }
                      readOnly={!editMode}
                      inputProps={{ readOnly: !editMode }}
                    >
                      {profileStreamOptions.map((stream) => (
                        <MenuItem key={stream} value={stream}>
                          {stream}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>

                {/* Contact Information */}
                <Grid item xs={12}>
                  <Typography
                    variant="h6"
                    gutterBottom
                    color="primary"
                    sx={{
                      color:
                        theme.palette.mode === "dark" ? "secondary" : "primary",
                      mt: 2,
                    }}
                  >
                    Contact Information
                  </Typography>
                  <Divider sx={{ mb: 2 }} />
                </Grid>

                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="Phone Number"
                    value={
                      editMode
                        ? editedStudent.phone || ""
                        : selectedStudent.phone || ""
                    }
                    onChange={(e) => handleInputChange("phone", e.target.value)}
                    InputProps={{ readOnly: !editMode }}
                    variant={editMode ? "outlined" : "filled"}
                  />
                </Grid>

                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="Health Status"
                    value={
                      editMode
                        ? editedStudent.healthStatus || ""
                        : selectedStudent.healthStatus || ""
                    }
                    onChange={(e) =>
                      handleInputChange("healthStatus", e.target.value)
                    }
                    InputProps={{ readOnly: !editMode }}
                    variant={editMode ? "outlined" : "filled"}
                  />
                </Grid>

                {/* Additional Information */}
                <Grid item xs={12}>
                  <Typography
                    variant="h6"
                    gutterBottom
                    color="primary"
                    sx={{
                      color:
                        theme.palette.mode === "dark" ? "secondary" : "primary",
                      mt: 2,
                    }}
                  >
                    Additional Information
                  </Typography>
                  <Divider sx={{ mb: 2 }} />
                </Grid>

                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="National ID (NIN)"
                    value={
                      editMode
                        ? editedStudent.nin || ""
                        : selectedStudent.nin || ""
                    }
                    onChange={(e) => handleInputChange("nin", e.target.value)}
                    InputProps={{ readOnly: !editMode }}
                    variant={editMode ? "outlined" : "filled"}
                  />
                </Grid>

                {showCombination && (
                <Grid item xs={12} sm={6}>
                  <FormControl
                    fullWidth
                    variant={editMode ? "outlined" : "filled"}
                  >
                    <InputLabel>Subject Combination</InputLabel>
                    <Select
                      value={
                        editMode
                          ? editedStudent.combination || ""
                          : selectedStudent.combination || ""
                      }
                      onChange={(e) =>
                        handleInputChange("combination", e.target.value)
                      }
                      readOnly={!editMode}
                      inputProps={{ readOnly: !editMode }}
                    >
                      <MenuItem value="N/A">N/A</MenuItem>
                      <MenuItem value="PCM">PCM</MenuItem>
                      <MenuItem value="PCB">PCB</MenuItem>
                      <MenuItem value="BCM">BCM</MenuItem>
                      <MenuItem value="HELL">HELL</MenuItem>
                      <MenuItem value="MEE">MEE</MenuItem>
                      <MenuItem value="MEA">MEA</MenuItem>
                      <MenuItem value="MAT">MAT</MenuItem>
                      <MenuItem value="BCFN">BCFN</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>
                )}

                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="Username"
                    value={
                      editMode
                        ? editedStudent.username || ""
                        : selectedStudent.username || ""
                    }
                    onChange={(e) =>
                      handleInputChange("username", e.target.value)
                    }
                    InputProps={{ readOnly: !editMode }}
                    variant={editMode ? "outlined" : "filled"}
                  />
                </Grid>

                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="LIN"
                    value={
                      editMode
                        ? editedStudent.lin || ""
                        : selectedStudent.lin || ""
                    }
                    onChange={(e) => handleInputChange("lin", e.target.value)}
                    InputProps={{ readOnly: !editMode }}
                    variant={editMode ? "outlined" : "filled"}
                  />
                </Grid>

                {/* Health & Emergency Information */}
                <Grid item xs={12}>
                  <Typography
                    variant="h6"
                    gutterBottom
                    color="primary"
                    sx={{
                      color:
                        theme.palette.mode === "dark" ? "secondary" : "primary",
                      mt: 2,
                    }}
                  >
                    Health & Emergency Information
                  </Typography>
                  <Divider sx={{ mb: 2 }} />
                </Grid>

                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="Health Status"
                    value={
                      editMode
                        ? editedStudent.healthStatus || ""
                        : selectedStudent.healthStatus || ""
                    }
                    onChange={(e) =>
                      handleInputChange("healthStatus", e.target.value)
                    }
                    InputProps={{ readOnly: !editMode }}
                    variant={editMode ? "outlined" : "filled"}
                  />
                </Grid>

                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="Emergency Contact"
                    value={
                      editMode
                        ? editedStudent.emergencyContact || ""
                        : selectedStudent.emergencyContact || ""
                    }
                    onChange={(e) =>
                      handleInputChange("emergencyContact", e.target.value)
                    }
                    InputProps={{ readOnly: !editMode }}
                    variant={editMode ? "outlined" : "filled"}
                  />
                </Grid>

                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    label="Address"
                    multiline
                    rows={3}
                    value={
                      editMode
                        ? editedStudent.address || ""
                        : selectedStudent.address || ""
                    }
                    onChange={(e) =>
                      handleInputChange("address", e.target.value)
                    }
                    InputProps={{ readOnly: !editMode }}
                    variant={editMode ? "outlined" : "filled"}
                  />
                </Grid>
              </Grid>
            </Box>
          )}
        </DialogContent>

        <DialogActions sx={{ p: 3, pt: 0 }}>
          {!editMode ? (
            <>
              <Button
                sx={{
                  borderBottom: "2px solid",
                  borderColor: colors.greenAccent[500],
                  color: colors.greenAccent[500],
                  "&:hover": {
                    backgroundColor: colors.greenAccent[500],
                    color: colors.primary[500],
                  },
                }}
                onClick={handleCloseProfile}
                disabled={savingProfile}
                color="secondary"
              >
                Close
              </Button>
              {canManageStudents && (
                <Button
                  onClick={handleEditProfile}
                  variant="contained"
                  color="primary"
                >
                  Edit Profile
                </Button>
              )}
            </>
          ) : (
            <>
              <Button
                onClick={handleCancelEdit}
                variant="outlined"
                color="secondary"
              >
                Cancel
              </Button>
              <Button
                onClick={handleSaveProfile}
                disabled={savingProfile}
                variant="contained"
                color="primary"
              >
                {savingProfile ? "Saving..." : "Save Changes"}
              </Button>
            </>
          )}
        </DialogActions>
      </Dialog>
    </div>
  );
}

export default StudentsTable;
