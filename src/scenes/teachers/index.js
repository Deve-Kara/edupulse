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
} from "@mui/material";
import * as XLSX from "xlsx";

import { useState, useContext } from "react";
import { AuthContext } from "../../context/AuthContext";
import { apiRequest } from "../../api";
import { tokens } from "../../theme";
import Stack from "@mui/material/Stack";

import SearchIcon from "@mui/icons-material/Search";
import TeachersTable from "../../components/TeachersTable";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import InputLabel from "@mui/material/InputLabel";
import OutlinedInput from "@mui/material/OutlinedInput";
import MenuItem from "@mui/material/MenuItem";
import FormControl from "@mui/material/FormControl";
import Select from "@mui/material/Select";
// import SaveIcon from "@mui/icons-material/Save";
import AddIcon from "@mui/icons-material/Add";
import ExportIcon from "@mui/icons-material/Download";
import Alert from "@mui/material/Alert";
import UploadIcon from "@mui/icons-material/Upload";

const Teachers = () => {
  const theme = useTheme();
  const colors = tokens(theme.palette.mode);
  const [error, setError] = useState("");
  const { user } = useContext(AuthContext);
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
  const [files, setFiles] = useState([]);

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
    setFiles([]);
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
    setFiles(selectedFiles);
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
    <Box m="20px">
      <Box mb={2.5}>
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
        <Box display="flex" justifyContent="space-between" alignItems="center">
          <Box>
            <Typography variant="h3" fontWeight="bold" mb={1}>
              {files && null}
              Teachers
            </Typography>
            <Typography variant="h6" color="text.secondary">
              Manage your Teachers right here.
            </Typography>
          </Box>
        </Box>
      </Box>
      {/* here */}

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
              color: colors.primary[500],
              width: { xs: "100%", sm: "auto" },
              minWidth: { xs: "100%", sm: "50px" },
            }}
            onClick={handleClickOpen}
            variant="contained"
            startIcon={<AddIcon />}
            color={theme.palette.mode === "dark" ? "secondary" : "primary"}
          >
            Add
          </Button>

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

      {/* end */}

      <Box mt={0}>
        <TeachersTable
          search={search}
          classFilter={classFilter}
          isexport={isexport}
          refresh={refresh}
        />
      </Box>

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
    </Box>
  );
};

export default Teachers;
