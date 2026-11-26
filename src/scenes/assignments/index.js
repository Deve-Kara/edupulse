import * as React from "react";
import { useContext, useState, useCallback, useEffect } from "react";
import {
  Box,
  InputBase,
  IconButton,
  Button,
  Typography,
  useTheme,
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
  Card,
  CardContent,
  Chip,
  useMediaQuery,
} from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import CloseIcon from "@mui/icons-material/Close";
import { tokens } from "../../theme";
import { AuthContext } from "../../context/AuthContext";
import { apiRequest } from "../../api";
import { DataGrid } from "@mui/x-data-grid";
import Header from "../../components/Header";
import { useSchool } from "../../context/SchoolContext";

const Assignments = () => {
  const theme = useTheme();
  const colors = tokens(theme.palette.mode);
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const { user } = useContext(AuthContext);
  const { subjects: configuredSubjects } = useSchool();

  // State Management
  const [assignments, setAssignments] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [openDialog, setOpenDialog] = useState(false);
  const [subjectDialogOpen, setSubjectDialogOpen] = useState(false);
  const [subjectForm, setSubjectForm] = useState({ name: "", code: "" });
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const availableSubjects =
    [...new Set([
      ...configuredSubjects.map((subject) => subject.name),
      ...subjects.map((subject) => subject.name),
      ...(configuredSubjects.length || subjects.length
        ? []
        : ["Mathematics", "English", "Science"]),
    ])];

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    subject: "",
    classLevel: "",
    dueDate: "",
    totalMarks: "",
    instructions: "",
    school_id: user?.school_id || "",
  });

  // Fetch assignments
  const fetchAssignments = useCallback(async () => {
    try {
      if (!user?.school_id) return;

      let url = `/api/assignments/get-assignments/${user.school_id}`;
      const params = new URLSearchParams();

      if (search) params.append("search", search);
      if (classFilter) params.append("class", classFilter);
      if (subjectFilter) params.append("subject", subjectFilter);

      if (params.toString()) {
        url += `?${params.toString()}`;
      }

      const res = await apiRequest.get(url);
      setAssignments(res.data.assignments || []);
    } catch (err) {
      setError(
        err.response?.data?.error ||
          err.response?.data?.message ||
          "Failed to fetch assignments",
      );
    }
  }, [user?.school_id, search, classFilter, subjectFilter]);

  useEffect(() => {
    fetchAssignments();
  }, [fetchAssignments]);

  useEffect(() => {
    apiRequest
      .get("/api/subjects")
      .then((response) => setSubjects(response.data.subjects || []))
      .catch((err) =>
        setError(
          err.response?.data?.error || "Failed to fetch available subjects",
        ),
      );
  }, []);

  // Auto-clear success message after 3 seconds
  useEffect(() => {
    if (success) {
      const timer = setTimeout(() => setSuccess(""), 3000);
      return () => clearTimeout(timer);
    }
  }, [success]);

  // Auto-clear error message after 5 seconds
  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => setError(""), 5000);
      return () => clearTimeout(timer);
    }
  }, [error]);

  // Handle form input changes
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // Open dialog for create
  const handleCreateOpen = () => {
    setEditingId(null);
    setFormData({
      title: "",
      description: "",
      subject: "",
      classLevel: "",
      dueDate: "",
      totalMarks: "",
      instructions: "",
      school_id: user?.school_id || "",
    });
    setOpenDialog(true);
    setError("");
    setSuccess("");
  };

  // Open dialog for edit
  const handleEditOpen = (assignment) => {
    setEditingId(assignment._id);
    setFormData({
      title: assignment.title,
      description: assignment.description,
      subject: assignment.subject,
      classLevel: assignment.classLevel,
      dueDate: assignment.dueDate?.split("T")[0] || "",
      totalMarks: assignment.totalMarks,
      instructions: assignment.instructions || "",
    });
    setOpenDialog(true);
    setError("");
  };

  // Close dialog
  const handleDialogClose = () => {
    setOpenDialog(false);
    setEditingId(null);
    setError("");
    setFormData({
      title: "",
      description: "",
      subject: "",
      classLevel: "",
      dueDate: "",
      totalMarks: "",
      instructions: "",
      school_id: user?.school_id || "",
    });
  };

  // Save assignment
  const handleSave = async () => {
    try {
      if (!formData.title || !formData.subject || !formData.classLevel) {
        setError("Please fill in all required fields");
        return;
      }

      setLoading(true);
      const payload = formData;

      if (editingId) {
        // Update
        await apiRequest.put(`/api/assignments/${editingId}`, payload);
        setSuccess("Assignment updated successfully!");
      } else {
        // Create
        await apiRequest.post(
          `/api/assignments/create-assignment/${user.school_id}`,
          payload,
        );
        setSuccess("Assignment created successfully!");
      }

      setFormData({
        title: "",
        description: "",
        subject: "",
        classLevel: "",
        dueDate: "",
        totalMarks: "",
        instructions: "",
        school_id: user?.school_id || "",
      });
      setEditingId(null);
      setOpenDialog(false);
      setError("");
      await fetchAssignments();
    } catch (err) {
      setError(
        err.response?.data?.error ||
          err.response?.data?.message ||
          "Failed to save assignment",
      );
    } finally {
      setLoading(false);
    }
  };

  // Delete assignment
  const handleDelete = async (id) => {
    if (window.confirm("Are you sure you want to delete this assignment?")) {
      try {
        await apiRequest.delete(`/api/assignments/${id}`);
        setSuccess("Assignment deleted successfully!");
        fetchAssignments();
      } catch (err) {
        setError(
          err.response?.data?.error ||
            err.response?.data?.message ||
            "Failed to delete assignment",
        );
      }
    }
  };

  const handleCreateSubject = async (event) => {
    event.preventDefault();
    try {
      const response = await apiRequest.post(
        "/api/subjects/add-subject",
        subjectForm,
      );
      setSubjects((current) => [...current, response.data.subject]);
      setSuccess(response.data.message || "Subject created successfully.");
      setSubjectForm({ name: "", code: "" });
      setSubjectDialogOpen(false);
    } catch (err) {
      setError(
        err.response?.data?.error ||
          err.response?.data?.message ||
          "Failed to create subject.",
      );
    }
  };

  // Format date
  const formatDate = (dateString) => {
    if (!dateString) return "-";
    const date = new Date(dateString);
    return date.toLocaleDateString();
  };

  // Check if assignment is overdue
  const isOverdue = (dueDate) => {
    return new Date(dueDate) < new Date();
  };

  // DataGrid columns
  const columns = [
    {
      field: "title",
      headerName: "Title",
      flex: isMobile ? 1 : 1.5,
      minWidth: isMobile ? 100 : 150,
    },
    {
      field: "subject",
      headerName: "Subject",
      flex: 1,
      minWidth: 100,
      hide: isMobile,
    },
    {
      field: "classLevel",
      headerName: "Class",
      flex: 0.8,
      minWidth: 80,
    },
    {
      field: "dueDate",
      headerName: "Due Date",
      flex: 1,
      minWidth: 120,
      renderCell: (params) => (
        <Chip
          label={formatDate(params.row.dueDate)}
          size="small"
          color={isOverdue(params.row.dueDate) ? "error" : "success"}
          variant="outlined"
        />
      ),
    },
    {
      field: "totalMarks",
      headerName: "Marks",
      flex: 0.7,
      minWidth: 70,
      align: "center",
    },
    {
      field: "status",
      headerName: "Status",
      flex: 0.8,
      minWidth: 100,
      renderCell: (params) => {
        const graded = String(params.row.status || "").toLowerCase() === "graded";
        return (
          <Chip
            label={graded ? "Graded" : "Pending"}
            size="small"
            sx={{
              bgcolor: graded ? "#dcfce7" : "#fef3c7",
              color: graded ? "#166534" : "#92400e",
            }}
          />
        );
      },
    },
    {
      field: "actions",
      headerName: "Actions",
      flex: 1,
      minWidth: 120,
      sortable: false,
      renderCell: (params) => (
        <Box display="flex" gap={0.5}>
          <IconButton
            size="small"
            onClick={() => handleEditOpen(params.row)}
            title="Edit"
            sx={{
              color:
                theme.palette.mode === "dark"
                  ? colors.blueAccent[300]
                  : colors.blueAccent[700],
            }}
          >
            <EditIcon fontSize="small" />
          </IconButton>
          <IconButton
            size="small"
            onClick={() => handleDelete(params.row._id)}
            title="Delete"
            sx={{ color: colors.redAccent[600] }}
          >
            <DeleteIcon fontSize="small" />
          </IconButton>
        </Box>
      ),
    },
  ];

  const rows = assignments.map((assignment) => ({
    ...assignment,
    id: assignment._id,
  }));

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Header
        title="Assignments"
        subtitle="Create and manage student assignments"
      />

      {/* Alerts */}
      {error && (
        <Box
          sx={{
            backgroundColor: colors.redAccent[800],
            color: colors.redAccent[100],
            p: 2,
            borderRadius: 1,
            mb: 2,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <Typography>{error}</Typography>
          <IconButton
            size="small"
            onClick={() => setError("")}
            sx={{ color: colors.redAccent[100] }}
          >
            <CloseIcon />
          </IconButton>
        </Box>
      )}

      {success && (
        <Box
          sx={{
            backgroundColor: colors.greenAccent[800],
            color: colors.greenAccent[100],
            p: 2,
            borderRadius: 1,
            mb: 2,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <Typography>{success}</Typography>
          <IconButton
            size="small"
            onClick={() => setSuccess("")}
            sx={{ color: colors.greenAccent[100] }}
          >
            <CloseIcon />
          </IconButton>
        </Box>
      )}

      <Grid container spacing={3} sx={{ mb: 3 }}>
        {[
          { title: "Total Assignments", value: assignments.length, color: "#4f46e5", bg: "#eef2ff" },
          { title: "Active Subjects", value: availableSubjects.length, color: "#0284c7", bg: "#ecfeff" },
          { title: "Graded", value: assignments.filter((item) => item.status === "graded").length, color: "#16a34a", bg: "#f0fdf4" },
          { title: "Overdue", value: assignments.filter((item) => isOverdue(item.dueDate)).length, color: "#ea580c", bg: "#fff7ed" },
        ].map((item) => (
          <Grid item xs={12} sm={6} md={3} key={item.title}>
            <Card sx={{ borderRadius: 3 }}>
              <CardContent>
                <Typography variant="body2" color="text.secondary">{item.title}</Typography>
                <Typography variant="h4" sx={{ fontWeight: 800, color: item.color, mt: 0.5 }}>{item.value}</Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* Controls */}
      <Card sx={{ borderRadius: 3, p: { xs: 2, md: 3 }, mb: 3 }}>
        <Box
          sx={{
            display: "flex",
            gap: 2,
            flexWrap: "wrap",
            alignItems: "center",
          }}
        >
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={handleCreateOpen}
          color={theme.palette.mode === "dark" ? "primary" : "secondary"}
        >
          Create Assignment
        </Button>
        <Button
          variant="outlined"
          onClick={() => setSubjectDialogOpen(true)}
        >
          Add Subject
        </Button>

        {/* Search Box */}
        <Box
          display="flex"
          backgroundColor={colors.primary[400]}
          borderRadius="3px"
          sx={{ flex: { xs: 1, sm: "0 0 auto" }, minWidth: "200px" }}
        >
          <InputBase
            sx={{ color: colors.blueAccent[300], flex: 1, px: 2 }}
            placeholder="Search assignments..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <IconButton sx={{ color: colors.blueAccent[300] }}>
            <SearchIcon />
          </IconButton>
        </Box>

        {/* Filters */}
        <FormControl size="small" sx={{ minWidth: 120 }}>
          <InputLabel>Class</InputLabel>
          <Select
            value={classFilter}
            label="Class"
            onChange={(e) => setClassFilter(e.target.value)}
            sx={{
              backgroundColor: colors.primary[400],
            }}
          >
            <MenuItem value="">All Classes</MenuItem>
            <MenuItem value="S1">S1</MenuItem>
            <MenuItem value="S2">S2</MenuItem>
            <MenuItem value="S3">S3</MenuItem>
            <MenuItem value="S4">S4</MenuItem>
            <MenuItem value="S5">S5</MenuItem>
            <MenuItem value="S6">S6</MenuItem>
          </Select>
        </FormControl>

        <FormControl size="small" sx={{ minWidth: 120 }}>
          <InputLabel>Subject</InputLabel>
          <Select
            value={subjectFilter}
            label="Subject"
            onChange={(e) => setSubjectFilter(e.target.value)}
            sx={{
              backgroundColor: colors.primary[400],
            }}
          >
            <MenuItem value="">All Subjects</MenuItem>
            {availableSubjects.map((subject) => (
              <MenuItem key={subject} value={subject}>
                {subject}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        </Box>
      </Card>

      {/* Data Grid */}
      <Card
        sx={{
          borderRadius: 3,
          overflow: "hidden",
          minHeight: 420,
          "& .MuiDataGrid-root": {
            border: "none",
            fontSize: isMobile ? "0.75rem" : "0.875rem",
          },
          "& .MuiDataGrid-cell": {
            borderBottom: `1px solid ${colors.primary[300]}`,
            py: 1,
          },
          "& .MuiDataGrid-columnHeaders": {
            backgroundColor: colors.primary[500],
            borderBottom: "none",
            fontWeight: 600,
            fontSize: isMobile ? "0.75rem" : "0.875rem",
          },
          "& .MuiDataGrid-footerContainer": {
            borderTop: "none",
            backgroundColor: colors.primary[500],
          },
        }}
      >
        <DataGrid
          autoHeight
          rows={rows}
          columns={columns}
          pageSizeOptions={isMobile ? [5] : [5, 10, 25]}
          initialState={{
            pagination: {
              paginationModel: { page: 0, pageSize: isMobile ? 5 : 10 },
            },
          }}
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
            "& .MuiDataGrid-cell:focus-within": {
              outline: "none",
            },
            "& .MuiDataGrid-row:hover": {
              backgroundColor: colors.primary[300],
            },
          }}
        />
      </Card>

      {/* Create/Edit Dialog */}
      <Dialog
        open={openDialog}
        onClose={handleDialogClose}
        maxWidth="sm"
        fullWidth
        fullScreen={isMobile}
      >
        <DialogTitle
          sx={{
            backgroundColor: colors.primary[500],
            color: colors.grey[100],
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          {editingId ? "Edit Assignment" : "Create Assignment"}
          <IconButton
            onClick={handleDialogClose}
            sx={{ color: colors.grey[100] }}
          >
            <CloseIcon />
          </IconButton>
        </DialogTitle>

        <DialogContent sx={{ pt: 3 }}>
          <Grid container spacing={2}>
            {/* Title */}
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Assignment Title *"
                name="title"
                value={formData.title}
                onChange={handleInputChange}
                placeholder="e.g., Chapter 5 Exercises"
              />
            </Grid>

            {/* Description */}
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Description"
                name="description"
                value={formData.description}
                onChange={handleInputChange}
                multiline
                rows={3}
                placeholder="Assignment details..."
              />
            </Grid>

            {/* Subject */}
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth>
                <InputLabel>Subject *</InputLabel>
                <Select
                  name="subject"
                  value={formData.subject}
                  label="Subject *"
                  onChange={handleInputChange}
                >
                  {availableSubjects.map((subject) => (
                    <MenuItem key={subject} value={subject}>
                      {subject}
                    </MenuItem>
                  ))}
                  <MenuItem value="History">History</MenuItem>
                  <MenuItem value="Geography">Geography</MenuItem>
                  <MenuItem value="Biology">Biology</MenuItem>
                  <MenuItem value="Chemistry">Chemistry</MenuItem>
                  <MenuItem value="Physics">Physics</MenuItem>
                  <MenuItem value="Literature">Literature</MenuItem>
                  <MenuItem value="Other">Other</MenuItem>
                </Select>
              </FormControl>
            </Grid>

            {/* Class Level */}
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth>
                <InputLabel>Class Level *</InputLabel>
                <Select
                  name="classLevel"
                  value={formData.classLevel}
                  label="Class Level *"
                  onChange={handleInputChange}
                >
                  <MenuItem value="S1">S1</MenuItem>
                  <MenuItem value="S2">S2</MenuItem>
                  <MenuItem value="S3">S3</MenuItem>
                  <MenuItem value="S4">S4</MenuItem>
                  <MenuItem value="S5">S5</MenuItem>
                  <MenuItem value="S6">S6</MenuItem>
                </Select>
              </FormControl>
            </Grid>

            {/* Due Date */}
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Due Date"
                name="dueDate"
                type="date"
                value={formData.dueDate}
                onChange={handleInputChange}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>

            {/* Total Marks */}
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Total Marks"
                name="totalMarks"
                type="number"
                value={formData.totalMarks}
                onChange={handleInputChange}
                placeholder="e.g., 50"
              />
            </Grid>

            {/* Instructions */}
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Instructions"
                name="instructions"
                value={formData.instructions}
                onChange={handleInputChange}
                multiline
                rows={3}
                placeholder="Special instructions for students..."
              />
            </Grid>

            {/* Error Message */}
            {error && (
              <Grid item xs={12}>
                <Box
                  sx={{
                    backgroundColor: colors.redAccent[800],
                    color: colors.redAccent[100],
                    p: 1,
                    borderRadius: 1,
                  }}
                >
                  <Typography variant="body2">{error}</Typography>
                </Box>
              </Grid>
            )}
          </Grid>
        </DialogContent>

        <DialogActions sx={{ p: 2 }}>
          <Button
            onClick={handleDialogClose}
            variant="outlined"
            disabled={loading}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            variant="contained"
            color={theme.palette.mode === "dark" ? "primary" : "secondary"}
            disabled={loading}
          >
            {loading ? "Saving..." : editingId ? "Update" : "Create"}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={subjectDialogOpen}
        onClose={() => setSubjectDialogOpen(false)}
        maxWidth="xs"
        fullWidth
      >
        <Box component="form" onSubmit={handleCreateSubject}>
          <DialogTitle>Add Subject</DialogTitle>
          <DialogContent>
            <TextField
              required
              autoFocus
              margin="dense"
              label="Subject name"
              fullWidth
              value={subjectForm.name}
              onChange={(event) =>
                setSubjectForm((current) => ({
                  ...current,
                  name: event.target.value,
                }))
              }
            />
            <TextField
              required
              margin="dense"
              label="Subject code"
              fullWidth
              value={subjectForm.code}
              onChange={(event) =>
                setSubjectForm((current) => ({
                  ...current,
                  code: event.target.value,
                }))
              }
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setSubjectDialogOpen(false)}>Cancel</Button>
            <Button type="submit" variant="contained">
              Save subject
            </Button>
          </DialogActions>
        </Box>
      </Dialog>
    </Box>
  );
};

export default Assignments;
