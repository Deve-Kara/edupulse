import * as React from "react";
import { useContext, useState } from "react";
import * as XLSX from "xlsx";
import {
  Box,
  InputBase,
  IconButton,
  Button,
  useTheme,
  Card,
  Chip,
  Avatar,
  Typography,
} from "@mui/material";
import Stack from "@mui/material/Stack";
import Alert from "@mui/material/Alert";
import { AuthContext } from "../../context/AuthContext";

import TextField from "@mui/material/TextField";
import SearchIcon from "@mui/icons-material/Search";
import { tokens } from "../../theme";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import InputLabel from "@mui/material/InputLabel";
import OutlinedInput from "@mui/material/OutlinedInput";
import MenuItem from "@mui/material/MenuItem";
import FormControl from "@mui/material/FormControl";
import Select from "@mui/material/Select";
import SaveIcon from "@mui/icons-material/Save";
import { apiRequest } from "../../api";
import { useSchool } from "../../context/SchoolContext";
import StudentsTable from "../../components/StudentsTableData";
import AddIcon from "@mui/icons-material/Add";
import DownloadIcon from "@mui/icons-material/Download";
import UploadIcon from "@mui/icons-material/Upload";
import Header from "../../components/Header";
import { uploadImageFile } from "../../utils/imageUpload";

import Snackbar from "@mui/material/Snackbar";
import Fade from "@mui/material/Fade";
import Slide from "@mui/material/Slide";

function SlideTransition(props) {
  return <Slide {...props} direction="up" />;
}

const normalizeClassName = (value) => String(value || "").replace(/\s|\./g, "").toUpperCase();

const getNextClassName = (currentClass, classes) => {
  const normalized = normalizeClassName(currentClass);
  const classIndex = classes.findIndex(
    (schoolClass) => normalizeClassName(schoolClass.name) === normalized,
  );
  if (classIndex >= 0 && classIndex < classes.length - 1) {
    const next = classes[classIndex + 1];
    if (normalizeClassName(currentClass) === "P7" && normalizeClassName(next.name) !== "S1") {
      return classes.find((schoolClass) => normalizeClassName(schoolClass.name) === "S1")?.name || null;
    }
    return next.name;
  }
  const primaryMatch = normalized.match(/^P(\d+)$/);
  if (primaryMatch) {
    const year = Number(primaryMatch[1]);
    if (year < 7) return `P${year + 1}`;
    if (year === 7) {
      return classes.find((schoolClass) => normalizeClassName(schoolClass.name) === "S1")?.name || "S1";
    }
  }
  const secondaryMatch = normalized.match(/^S(\d+)$/);
  if (secondaryMatch && Number(secondaryMatch[1]) < 6) {
    return `S${Number(secondaryMatch[1]) + 1}`;
  }
  return null;
};

const Students = () => {
  const theme = useTheme();
  const colors = tokens(theme.palette.mode);
  const [error, setError] = React.useState("");
  const { user } = useContext(AuthContext);
  const {
    classes: schoolClasses,
    academicConfig,
    students: schoolStudents,
    generateAdmissionNumber,
    schoolType,
    logActivity,
  } = useSchool();
  const showCombination = schoolType === "secondary";
  const [open, setOpen] = React.useState(false);
  const [studentData, setStudentData] = React.useState({
    name: "",
    email: "",
    gender: "male",
    password: "",
    classLevel: "",
    phone: "",
    school_name: user?.school_name,
    admissionNumber: "",
    stream: "",
    photo: "",
    combination: "N/A",
    nin: "",
    address: "",
    healthStatus: "N/A",
    emergencyContact: "",
    username: "",
    lin: "Kmss",
    subjects: [],
  });
  const [availableSubjects, setAvailableSubjects] = React.useState([]);
  const [openSuccess, setOpenSuccess] = React.useState(false);
  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [isexport, setIsexport] = useState(false);
  const [refresh, setRefresh] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [savingStudent, setSavingStudent] = useState(false);
  const [promotionDialogOpen, setPromotionDialogOpen] = useState(false);
  const [promotionLoading, setPromotionLoading] = useState(false);
  const [promotionError, setPromotionError] = useState("");
  const [promotionNotice, setPromotionNotice] = useState("");
  const [promotionOutcomes, setPromotionOutcomes] = useState([]);
  const admissionSequence = React.useRef(1);
  const canManageSchool = ["headteacher", "admin", "super-admin"].includes(
    user?.role,
  );
  const admissionClass = schoolClasses.find(
    (schoolClass) =>
      normalizeClassName(schoolClass.name) ===
      normalizeClassName(studentData.classLevel),
  );
  const admissionStreams = admissionClass?.streams || [];
  const promotionClass = schoolClasses.find(
    (schoolClass) =>
      normalizeClassName(schoolClass.name) ===
      normalizeClassName(classFilter),
  );
  const promotionPassMark = Number(promotionClass?.passMark ?? 50);

  React.useEffect(() => {
    admissionSequence.current = Math.max(
      admissionSequence.current,
      schoolStudents.length + 1,
    );
  }, [schoolStudents.length]);

  React.useEffect(() => {
    let active = true;
    apiRequest
      .get("/api/subjects")
      .then((response) => {
        if (active) {
          setAvailableSubjects(
            Array.isArray(response.data?.subjects) ? response.data.subjects : [],
          );
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(
            requestError.response?.data?.error ||
              requestError.response?.data?.message ||
              "Subjects could not be loaded.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setStudentData((current) => ({
      ...current,
      [name]: value,
      ...(name === "classLevel" ? { stream: "" } : {}),
      ...(name === "classLevel" && !showCombination ? { combination: "N/A" } : {}),
    }));
  };

  const handleStudentPhotoUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const photo = await uploadImageFile(file);
      setStudentData((current) => ({ ...current, photo }));
      setError("");
    } catch (uploadError) {
      setError(uploadError.message);
    } finally {
      event.target.value = "";
    }
  };

  const handleClickOpen = () => {
    const admissionNumber = generateAdmissionNumber(admissionSequence.current);
    admissionSequence.current += 1;
    setStudentData((current) => ({ ...current, admissionNumber }));
    setOpen(true);
  };

  const handlePromoteClass = async () => {
    if (!canManageSchool) {
      setPromotionError("Only a headteacher can promote students.");
      return;
    }
    if (!classFilter) {
      setPromotionError("Select a class before starting promotion.");
      return;
    }
    if (!user?.school_name || !user?.school_id) {
      setPromotionError("School information is unavailable; promotion cannot continue.");
      return;
    }

    setPromotionLoading(true);
    setPromotionError("");
    setPromotionNotice("");
    setPromotionOutcomes([]);
    try {
      const [studentResponse, resultResponse] = await Promise.all([
        apiRequest.get(
          `/api/admin/students/${encodeURIComponent(user.school_name)}?class=${encodeURIComponent(classFilter)}&page=1&limit=1000`,
        ),
        apiRequest.get(`/api/admin/results/${user.school_id}`),
      ]);
      const classStudents = studentResponse.data?.students || [];
      const schoolResults = resultResponse.data?.results || [];
      const resultsByStudent = new Map();
      schoolResults.forEach((result) => {
        const resultStudentId = String(
          result.student?._id || result.student?.id || result.student || "",
        );
        if (!resultStudentId) return;
        const score = Number(result.score);
        if (Number.isFinite(score)) {
          const marks = resultsByStudent.get(resultStudentId) || [];
          marks.push(score);
          resultsByStudent.set(resultStudentId, marks);
        }
      });

      const outcomes = await Promise.all(
        classStudents.map(async (student) => {
          const studentMarks =
            resultsByStudent.get(String(student._id || student.id)) || [];
          const average = studentMarks.length
            ? studentMarks.reduce((sum, mark) => sum + mark, 0) /
              studentMarks.length
            : null;
          const currentClass = schoolClasses.find(
            (schoolClass) =>
              normalizeClassName(schoolClass.name) ===
              normalizeClassName(student.classLevel || classFilter),
          );
          const classPassMark = Number(currentClass?.passMark ?? 50);
          const passed = average !== null && average >= classPassMark;
          const nextClass = passed
            ? getNextClassName(student.classLevel || classFilter, schoolClasses)
            : null;
          const status = passed
            ? nextClass
              ? "Promoted"
              : "Graduated"
            : "Detained / Repeat";
          const updates = {
            status,
            ...(passed && nextClass ? { classLevel: nextClass } : {}),
          };

          try {
            const response = await apiRequest.put(
              `/api/admin/update-student/${student._id || student.id}`,
              updates,
            );
            if (!response.data?.student) {
              throw new Error(
                response.data?.message || "The student record was not updated.",
              );
            }
            return {
              id: student._id || student.id,
              name: student.name,
              previousClass: student.classLevel || classFilter,
              nextClass,
              average,
              status,
              updated: true,
            };
          } catch (updateError) {
            return {
              id: student._id || student.id,
              name: student.name,
              previousClass: student.classLevel || classFilter,
              nextClass,
              average,
              status,
              updated: false,
              error:
                updateError.response?.data?.message ||
                updateError.message ||
                "Update failed.",
            };
          }
        }),
      );

      const successful = outcomes.filter((outcome) => outcome.updated);
      const promoted = successful.filter((outcome) => outcome.status === "Promoted").length;
      const graduated = successful.filter((outcome) => outcome.status === "Graduated").length;
      const detained = successful.filter(
        (outcome) => outcome.status === "Detained / Repeat",
      ).length;
      const failed = outcomes.length - successful.length;
      setPromotionOutcomes(outcomes);
      setPromotionNotice(
        `Promotion complete: ${promoted} promoted, ${graduated} completed the final class, ${detained} detained / repeat${failed ? `, ${failed} update${failed === 1 ? "" : "s"} failed` : ""}.`,
      );
      try {
        await logActivity(
          `Promoted class ${classFilter} using its ${promotionPassMark}% pass mark: ${promoted} promoted, ${detained} detained / repeat, ${graduated} graduated`,
        );
      } catch (activityError) {
        setPromotionError(
          `Promotion completed, but the activity log could not be saved: ${activityError.message}`,
        );
      }
      if (failed) {
        setPromotionError(
          "Some student records could not be updated. Review the failed rows below and try again.",
        );
      }
      setPromotionDialogOpen(false);
      setRefresh((previous) => !previous);
    } catch (promotionRequestError) {
      setPromotionError(
        promotionRequestError.response?.data?.error ||
          promotionRequestError.response?.data?.message ||
          promotionRequestError.message ||
          "Could not load class students and results. No promotion updates were attempted.",
      );
    } finally {
      setPromotionLoading(false);
    }
  };

  const handleClose = (event, reason) => {
    if (reason !== "backdropClick") {
      setOpen(false);
      setError("");
      clearForm();
    }
  };

  const clearForm = () => {
    setStudentData({
      name: "",
      email: "",
      gender: "male",
      password: "",
      classLevel: "",
      phone: "",
      school_name: user?.school_name,
      admissionNumber: "",
      stream: "",
      photo: "",
      combination: "N/A",
      nin: "",
      address: "",
      healthStatus: "N/A",
      emergencyContact: "",
      username: "",
      lin: "Kmss",
      subjects: [],
    });
  };

  const handleSave = async (event) => {
    event?.preventDefault();
    const requiredFields = [
      ["name", "Student name"],
      ["email", "Email"],
      ["password", "Password"],
      ["classLevel", "Class"],
      ["stream", "Stream"],
      ["admissionNumber", "Admission number"],
      ["username", "Username"],
    ];
    const missingField = requiredFields.find(
      ([field]) => !String(studentData[field] || "").trim(),
    );
    if (missingField) {
      setError(`${missingField[1]} is required.`);
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(studentData.email.trim())) {
      setError("Enter a valid student email address.");
      return;
    }
    if (studentData.password.length < 8) {
      setError("Student password must be at least 8 characters.");
      return;
    }
    setSavingStudent(true);
    setError("");
    try {
      const response = await apiRequest.post(
        "/api/admin/signup-student",
        {
          ...studentData,
          name: studentData.name.trim(),
          email: studentData.email.trim().toLowerCase(),
          username: studentData.username.trim().toLowerCase(),
          admissionNumber: studentData.admissionNumber.trim(),
          combination: showCombination ? studentData.combination || "N/A" : "N/A",
        },
      );

      if (!response.data?.student) {
        throw new Error(
          response.data?.message ||
            response.data?.error ||
            "The server did not return the created student record.",
        );
      }

      setOpenSuccess(response.data.message || "Student added successfully.");
      clearForm();
      setOpen(false);
      setRefresh((prev) => !prev);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          err.message ||
          "Student could not be added.",
      );
    } finally {
      setSavingStudent(false);
    }
  };

  const downloadTemplate = () => {
    // Create a sample template with all required fields
    setSnapy({
      open: true,
      msg: "Template Download Started!",
      Transition: SlideTransition,
    });
    const templateData = [
      {
        "ADMISSION NO": "ADM001",
        NAME: "John Doe",
        CLASS: "S1",
        STREAM: "SCI",
        GENDER: "male",
        PHONE: "+256700000000",
        EMAIL: "john.doe@school.com",
        NIN: "CM123456789ABC",
        ...(showCombination ? { COMBINATION: "PCM" } : {}),
        ADDRESS: "123 Main Street, Kampala",
        "HEALTH STATUS": "Healthy",
        "EMERGENCY CONTACT": "+256711111111",
        USERNAME: "johndoe",
        LIN: "Kmss",
        PASSWORD: "defaultpassword123",
      },
      {
        "ADMISSION NO": "ADM002",
        NAME: "Jane Smith",
        CLASS: "S2",
        STREAM: "ARTS",
        GENDER: "female",
        PHONE: "+256722222222",
        EMAIL: "jane.smith@school.com",
        NIN: "CF987654321XYZ",
        ...(showCombination ? { COMBINATION: "BCM" } : {}),
        ADDRESS: "456 Oak Avenue, Entebbe",
        "HEALTH STATUS": "Healthy",
        "EMERGENCY CONTACT": "+256733333333",
        USERNAME: "janesmith",
        LIN: "Kmss",
        PASSWORD: "defaultpassword123",
      },
    ];

    const worksheet = XLSX.utils.json_to_sheet(templateData);
    const workbook = XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(workbook, worksheet, "Student_Template");

    XLSX.writeFile(workbook, "student_import_template.xlsx");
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
          "/api/bulk/students/import",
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
      setOpenSuccess(`${totalSuccess} student(s) imported successfully!`);
    } else if (totalSuccess === 0) {
      setError(`Bulk import failed: ${allErrors.join(", ")}`);
    } else {
      setOpenSuccess(
        `${totalSuccess} student(s) imported, ${totalFailed} failed. ${allErrors.length > 0 ? "Check console for details." : ""}`,
      );
    }
  };

  const handleFileUpload = (e) => {
    const selectedFiles = Array.from(e.target.files);
    if (selectedFiles.length > 0) {
      uploadMultipleFiles(selectedFiles);
    }
  };

  // close success on window click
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

  const [snapy, setSnapy] = React.useState({
    open: false,
    msg: "...",
    Transition: Fade,
  });

  const handleCloseTransition = () => {
    setSnapy({
      ...snapy,
      open: false,
    });
  };

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Snackbar
        open={snapy.open}
        onClose={handleCloseTransition}
        slots={{ transition: snapy.Transition }}
        message={snapy.msg}
        key={snapy.Transition.name}
        autoHideDuration={1500}
      />
      {/* error */}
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
        title="Students"
        subtitle="Manage student records, admissions, and class assignments."
        action={
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={handleClickOpen}
          >
            + Add Student
          </Button>
        }
      />
      {/* dialog */}
      <Dialog
        disableEscapeKeyDown
        open={open}
        onClose={handleClose}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>Fill Student Data</DialogTitle>
        {error && (
          <Box>
            <Alert severity="info" sx={{ color: colors.blueAccent[300] }}>
              {error}
            </Alert>
          </Box>
        )}
        <DialogContent sx={{ p: { xs: 2, sm: 3 } }}>
          <Box
            className="student-form"
            component="form"
            onSubmit={handleSave}
            sx={{
              color: colors.blueAccent[300],
              display: "flex",
              flexDirection: "column",
              gap: 2,
              maxWidth: "100%",
            }}
          >
            <Stack direction="row" spacing={2} alignItems="center">
              <Avatar
                src={studentData.photo || undefined}
                alt={studentData.name || "Student photo"}
                sx={{ width: 64, height: 64 }}
              >
                {studentData.name?.charAt(0)?.toUpperCase()}
              </Avatar>
              <Button component="label" variant="outlined" startIcon={<UploadIcon />}>
                Upload student photo
                <input
                  hidden
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleStudentPhotoUpload}
                />
              </Button>
            </Stack>
            <FormControl sx={{ color: colors.blueAccent[300] }}>
              {/* Name field */}
              <TextField
                name="name"
                label="Name"
                required
                variant="filled"
                value={studentData.name}
                onChange={handleChange}
                sx={{
                  "& .MuiOutlinedInput-root": {
                    backgroundColor:
                      colors.primary[theme.palette.mode === "dark" ? 900 : 100],
                    color:
                      colors.grey[theme.palette.mode === "dark" ? 100 : 900],
                    "& fieldset": {
                      borderColor:
                        colors.primary[
                          theme.palette.mode === "dark" ? 600 : 300
                        ],
                    },
                    "&:hover fieldset": {
                      borderColor:
                        colors.greenAccent[
                          theme.palette.mode === "dark" ? 500 : 600
                        ],
                    },
                    "&.Mui-focused fieldset": {
                      borderColor:
                        colors.greenAccent[
                          theme.palette.mode === "dark" ? 400 : 500
                        ],
                    },
                  },
                  "& .MuiInputLabel-root": {
                    color:
                      colors.grey[theme.palette.mode === "dark" ? 100 : 500],
                  },
                }}
                onFocus={() => setError("")}
              />
            </FormControl>
            <FormControl sx={{ color: colors.blueAccent[300] }}>
              <TextField
                name="phone"
                label="Phone"
                variant="filled"
                value={studentData.phone}
                onChange={handleChange}
                sx={{
                  "& .MuiOutlinedInput-root": {
                    backgroundColor:
                      colors.primary[theme.palette.mode === "dark" ? 900 : 100],
                    color:
                      colors.grey[theme.palette.mode === "dark" ? 100 : 900],
                    "& fieldset": {
                      borderColor:
                        colors.primary[
                          theme.palette.mode === "dark" ? 600 : 300
                        ],
                    },
                    "&:hover fieldset": {
                      borderColor:
                        colors.greenAccent[
                          theme.palette.mode === "dark" ? 500 : 600
                        ],
                    },
                    "&.Mui-focused fieldset": {
                      borderColor:
                        colors.greenAccent[
                          theme.palette.mode === "dark" ? 400 : 500
                        ],
                    },
                  },
                  "& .MuiInputLabel-root": {
                    color:
                      colors.grey[theme.palette.mode === "dark" ? 100 : 500],
                  },
                }}
                onFocus={() => setError("")}
              />
            </FormControl>
            <FormControl sx={{ color: colors.blueAccent[300] }}>
              <InputLabel
                id="gender-id"
                sx={{
                  color: colors.grey[theme.palette.mode === "dark" ? 100 : 500],
                }}
              >
                Gender
              </InputLabel>
              <Select
                labelId="gender-id"
                name="gender"
                value={studentData.gender}
                onChange={handleChange}
                input={
                  <OutlinedInput
                    label="Gender"
                    sx={{
                      color:
                        colors.grey[theme.palette.mode === "dark" ? 100 : 500],
                      "& .MuiOutlinedInput-root": {
                        backgroundColor:
                          colors.primary[
                            theme.palette.mode === "dark" ? 900 : 100
                          ],
                        color:
                          colors.grey[
                            theme.palette.mode === "dark" ? 100 : 900
                          ],
                        "& fieldset": {
                          borderColor:
                            colors.primary[
                              theme.palette.mode === "dark" ? 600 : 300
                            ],
                        },
                        "&:hover fieldset": {
                          borderColor:
                            colors.greenAccent[
                              theme.palette.mode === "dark" ? 500 : 600
                            ],
                        },
                        "&.Mui-focused fieldset": {
                          borderColor:
                            colors.greenAccent[
                              theme.palette.mode === "dark" ? 400 : 500
                            ],
                        },
                      },
                      "& .MuiInputLabel-root": {
                        color:
                          colors.grey[
                            theme.palette.mode === "dark" ? 100 : 500
                          ],
                      },
                    }}
                  />
                }
                onFocus={() => setError("")}
              >
                <MenuItem value="male">Male</MenuItem>
                <MenuItem value="female">Female</MenuItem>
              </Select>
            </FormControl>
            <FormControl sx={{ color: colors.blueAccent[300] }}>
              <TextField
                name="email"
                label="Email"
                type="email"
                required
                variant="filled"
                value={studentData.email}
                onChange={handleChange}
                sx={{
                  "& .MuiOutlinedInput-root": {
                    backgroundColor:
                      colors.primary[theme.palette.mode === "dark" ? 900 : 100],
                    color:
                      colors.grey[theme.palette.mode === "dark" ? 100 : 900],
                    "& fieldset": {
                      borderColor:
                        colors.primary[
                          theme.palette.mode === "dark" ? 600 : 300
                        ],
                    },
                    "&:hover fieldset": {
                      borderColor:
                        colors.greenAccent[
                          theme.palette.mode === "dark" ? 500 : 600
                        ],
                    },
                    "&.Mui-focused fieldset": {
                      borderColor:
                        colors.greenAccent[
                          theme.palette.mode === "dark" ? 400 : 500
                        ],
                    },
                  },
                  "& .MuiInputLabel-root": {
                    color:
                      colors.grey[theme.palette.mode === "dark" ? 100 : 500],
                  },
                }}
                onFocus={() => setError("")}
              />
            </FormControl>
            <FormControl sx={{ color: colors.blueAccent[300] }}>
              <TextField
                name="password"
                label="Password"
                type="password"
                required
                inputProps={{ minLength: 8 }}
                variant="filled"
                value={studentData.password}
                onChange={handleChange}
                sx={{
                  "& .MuiOutlinedInput-root": {
                    backgroundColor:
                      colors.primary[theme.palette.mode === "dark" ? 900 : 100],
                    color:
                      colors.grey[theme.palette.mode === "dark" ? 100 : 900],
                    "& fieldset": {
                      borderColor:
                        colors.primary[
                          theme.palette.mode === "dark" ? 600 : 300
                        ],
                    },
                    "&:hover fieldset": {
                      borderColor:
                        colors.greenAccent[
                          theme.palette.mode === "dark" ? 500 : 600
                        ],
                    },
                    "&.Mui-focused fieldset": {
                      borderColor:
                        colors.greenAccent[
                          theme.palette.mode === "dark" ? 400 : 500
                        ],
                    },
                  },
                  "& .MuiInputLabel-root": {
                    color:
                      colors.grey[theme.palette.mode === "dark" ? 100 : 500],
                  },
                }}
                onFocus={() => setError("")}
              />
            </FormControl>{" "}
            <FormControl sx={{ color: colors.blueAccent[300] }}>
              <InputLabel
                id="classLevel-id"
                sx={{
                  color: colors.grey[theme.palette.mode === "dark" ? 300 : 500],
                }}
              >
                Class Level
              </InputLabel>
              <Select
                labelId="classLevel-id"
                name="classLevel"
                required
                value={studentData.classLevel}
                onChange={handleChange}
                input={
                  <OutlinedInput
                    label="Class Level"
                    sx={{
                      "& .MuiOutlinedInput-root": {
                        backgroundColor:
                          colors.primary[
                            theme.palette.mode === "dark" ? 900 : 100
                          ],
                        color:
                          colors.grey[
                            theme.palette.mode === "dark" ? 100 : 900
                          ],
                        "& fieldset": {
                          borderColor:
                            colors.primary[
                              theme.palette.mode === "dark" ? 600 : 300
                            ],
                        },
                        "&:hover fieldset": {
                          borderColor:
                            colors.greenAccent[
                              theme.palette.mode === "dark" ? 500 : 600
                            ],
                        },
                        "&.Mui-focused fieldset": {
                          borderColor:
                            colors.greenAccent[
                              theme.palette.mode === "dark" ? 400 : 500
                            ],
                        },
                      },
                    }}
                  />
                }
                onFocus={() => setError("")}
              >
                {schoolClasses.map((schoolClass) => (
                  <MenuItem key={schoolClass.id} value={schoolClass.name}>
                    {schoolClass.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl sx={{ color: colors.blueAccent[300] }}>
              <TextField
                name="admissionNumber"
                label="Admission Number"
                required
                variant="filled"
                value={studentData.admissionNumber}
                onChange={handleChange}
                sx={{
                  "& .MuiOutlinedInput-root": {
                    backgroundColor:
                      colors.primary[theme.palette.mode === "dark" ? 900 : 100],
                    color:
                      colors.grey[theme.palette.mode === "dark" ? 100 : 900],
                    "& fieldset": {
                      borderColor:
                        colors.primary[
                          theme.palette.mode === "dark" ? 600 : 300
                        ],
                    },
                    "&:hover fieldset": {
                      borderColor:
                        colors.greenAccent[
                          theme.palette.mode === "dark" ? 500 : 600
                        ],
                    },
                    "&.Mui-focused fieldset": {
                      borderColor:
                        colors.greenAccent[
                          theme.palette.mode === "dark" ? 400 : 500
                        ],
                    },
                  },
                  "& .MuiInputLabel-root": {
                    color:
                      colors.grey[theme.palette.mode === "dark" ? 100 : 500],
                  },
                }}
                onFocus={() => setError("")}
              />
            </FormControl>
            <FormControl sx={{ color: colors.blueAccent[300] }}>
              <InputLabel
                id="stream-id"
                sx={{
                  color: colors.grey[theme.palette.mode === "dark" ? 100 : 500],
                }}
              >
                Stream
              </InputLabel>
              <Select
                labelId="stream-id"
                name="stream"
                required
                value={studentData.stream}
                onChange={handleChange}
                input={
                  <OutlinedInput
                    label="Stream"
                    sx={{
                      color:
                        colors.grey[theme.palette.mode === "dark" ? 100 : 500],
                      "& fieldset": {
                        borderColor:
                          colors.primary[
                            theme.palette.mode === "dark" ? 600 : 300
                          ],
                      },
                      "&:hover fieldset": {
                        borderColor:
                          colors.greenAccent[
                            theme.palette.mode === "dark" ? 500 : 600
                          ],
                      },
                      "&.Mui-focused fieldset": {
                        borderColor:
                          colors.greenAccent[
                            theme.palette.mode === "dark" ? 400 : 500
                          ],
                      },
                    }}
                  />
                }
                onFocus={() => setError("")}
              >
                {(admissionStreams.length
                  ? admissionStreams
                  : ["SCI", "ARTS", "N", "E", "S", "W", "NE", "NW", "SE", "SW"]
                ).map((stream) => (
                  <MenuItem key={stream} value={stream}>{stream}</MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl fullWidth>
              <InputLabel id="student-subjects-id">Subjects Offered</InputLabel>
              <Select
                labelId="student-subjects-id"
                name="subjects"
                multiple
                value={studentData.subjects}
                onChange={handleChange}
                input={<OutlinedInput label="Subjects Offered" />}
                renderValue={(selected) =>
                  availableSubjects
                    .filter((subject) =>
                      selected.includes(String(subject._id || subject.id)),
                    )
                    .map((subject) => subject.name)
                    .join(", ")
                }
              >
                {availableSubjects.map((subject) => (
                  <MenuItem
                    key={subject._id || subject.id}
                    value={String(subject._id || subject.id)}
                  >
                    {subject.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            {showCombination && (
            <FormControl sx={{ color: colors.blueAccent[300] }}>
              <InputLabel
                id="combination-id"
                sx={{
                  color: colors.grey[theme.palette.mode === "dark" ? 100 : 500],
                }}
              >
                Combination
              </InputLabel>
              <Select
                labelId="combination-id"
                name="combination"
                value={studentData.combination}
                onChange={handleChange}
                input={
                  <OutlinedInput
                    label="Combination"
                    sx={{
                      color:
                        colors.grey[theme.palette.mode === "dark" ? 100 : 500],
                      "& fieldset": {
                        borderColor:
                          colors.primary[
                            theme.palette.mode === "dark" ? 600 : 300
                          ],
                      },
                      "&:hover fieldset": {
                        borderColor:
                          colors.greenAccent[
                            theme.palette.mode === "dark" ? 500 : 600
                          ],
                      },
                      "&.Mui-focused fieldset": {
                        borderColor:
                          colors.greenAccent[
                            theme.palette.mode === "dark" ? 400 : 500
                          ],
                      },
                    }}
                  />
                }
                onFocus={() => setError("")}
              >
                <MenuItem value="PCM">PCM</MenuItem>
                <MenuItem value="PCB">PCB</MenuItem>
                <MenuItem value="BCM">BCM</MenuItem>
                <MenuItem value="BCFN">BCFN</MenuItem>
                <MenuItem value="N/A">N/A</MenuItem>
                <MenuItem value="MEE">MEE</MenuItem>
                <MenuItem value="MEA">MEA</MenuItem>
                <MenuItem value="HELL">HELL</MenuItem>
                <MenuItem value="MAT">MAT</MenuItem>
              </Select>
            </FormControl>
            )}
            <FormControl sx={{ color: colors.blueAccent[300] }}>
              <TextField
                name="nin"
                label="NIN"
                variant="filled"
                value={studentData.nin}
                onChange={handleChange}
                sx={{
                  "& .MuiOutlinedInput-root": {
                    backgroundColor:
                      colors.primary[theme.palette.mode === "dark" ? 900 : 100],
                    color:
                      colors.grey[theme.palette.mode === "dark" ? 100 : 900],
                    "& fieldset": {
                      borderColor:
                        colors.primary[
                          theme.palette.mode === "dark" ? 600 : 300
                        ],
                    },
                    "&:hover fieldset": {
                      borderColor:
                        colors.greenAccent[
                          theme.palette.mode === "dark" ? 500 : 600
                        ],
                    },
                    "&.Mui-focused fieldset": {
                      borderColor:
                        colors.greenAccent[
                          theme.palette.mode === "dark" ? 400 : 500
                        ],
                    },
                  },
                  "& .MuiInputLabel-root": {
                    color:
                      colors.grey[theme.palette.mode === "dark" ? 100 : 500],
                  },
                }}
                onFocus={() => setError("")}
              />
            </FormControl>
            <FormControl sx={{ color: colors.blueAccent[300] }}>
              <TextField
                name="address"
                label="Address"
                variant="filled"
                value={studentData.address}
                onChange={handleChange}
                sx={{
                  "& .MuiOutlinedInput-root": {
                    backgroundColor:
                      colors.primary[theme.palette.mode === "dark" ? 900 : 100],
                    color:
                      colors.grey[theme.palette.mode === "dark" ? 100 : 900],
                    "& fieldset": {
                      borderColor:
                        colors.primary[
                          theme.palette.mode === "dark" ? 600 : 300
                        ],
                    },
                    "&:hover fieldset": {
                      borderColor:
                        colors.greenAccent[
                          theme.palette.mode === "dark" ? 500 : 600
                        ],
                    },
                    "&.Mui-focused fieldset": {
                      borderColor:
                        colors.greenAccent[
                          theme.palette.mode === "dark" ? 400 : 500
                        ],
                    },
                  },
                  "& .MuiInputLabel-root": {
                    color:
                      colors.grey[theme.palette.mode === "dark" ? 100 : 500],
                  },
                }}
                onFocus={() => setError("")}
              />
            </FormControl>
            <FormControl sx={{ color: colors.blueAccent[300] }}>
              <InputLabel
                id="healthStatus-id"
                sx={{
                  color: colors.grey[theme.palette.mode === "dark" ? 100 : 500],
                }}
              >
                Health Status
              </InputLabel>
              <Select
                labelId="healthStatus-id"
                name="healthStatus"
                value={studentData.healthStatus}
                onChange={handleChange}
                input={
                  <OutlinedInput
                    label="Health Status"
                    sx={{
                      color:
                        colors.grey[theme.palette.mode === "dark" ? 100 : 500],
                      "& fieldset": {
                        borderColor:
                          colors.primary[
                            theme.palette.mode === "dark" ? 600 : 300
                          ],
                      },
                      "&:hover fieldset": {
                        borderColor:
                          colors.greenAccent[
                            theme.palette.mode === "dark" ? 500 : 600
                          ],
                      },
                      "&.Mui-focused fieldset": {
                        borderColor:
                          colors.greenAccent[
                            theme.palette.mode === "dark" ? 400 : 500
                          ],
                      },
                    }}
                  />
                }
                onFocus={() => setError("")}
              >
                <MenuItem value="Sick">Sick</MenuItem>
                <MenuItem value="N/A">N/A</MenuItem>
                <MenuItem value="Healthy">Healthy</MenuItem>
              </Select>
            </FormControl>
            <FormControl sx={{ color: colors.blueAccent[300] }}>
              <TextField
                name="emergencyContact"
                label="Emergency Contact"
                variant="filled"
                value={studentData.emergencyContact}
                onChange={handleChange}
                sx={{
                  "& .MuiOutlinedInput-root": {
                    backgroundColor:
                      colors.primary[theme.palette.mode === "dark" ? 900 : 100],
                    color:
                      colors.grey[theme.palette.mode === "dark" ? 100 : 900],
                    "& fieldset": {
                      borderColor:
                        colors.primary[
                          theme.palette.mode === "dark" ? 600 : 300
                        ],
                    },
                    "&:hover fieldset": {
                      borderColor:
                        colors.greenAccent[
                          theme.palette.mode === "dark" ? 500 : 600
                        ],
                    },
                    "&.Mui-focused fieldset": {
                      borderColor:
                        colors.greenAccent[
                          theme.palette.mode === "dark" ? 400 : 500
                        ],
                    },
                  },
                  "& .MuiInputLabel-root": {
                    color:
                      colors.grey[theme.palette.mode === "dark" ? 100 : 500],
                  },
                }}
                onFocus={() => setError("")}
              />
            </FormControl>
            <FormControl sx={{ color: colors.blueAccent[300] }}>
              <TextField
                name="username"
                label="Username"
                required
                variant="filled"
                value={studentData.username}
                onChange={handleChange}
                sx={{
                  "& .MuiOutlinedInput-root": {
                    backgroundColor:
                      colors.primary[theme.palette.mode === "dark" ? 900 : 100],
                    color:
                      colors.grey[theme.palette.mode === "dark" ? 100 : 900],
                    "& fieldset": {
                      borderColor:
                        colors.primary[
                          theme.palette.mode === "dark" ? 600 : 300
                        ],
                    },
                    "&:hover fieldset": {
                      borderColor:
                        colors.greenAccent[
                          theme.palette.mode === "dark" ? 500 : 600
                        ],
                    },
                    "&.Mui-focused fieldset": {
                      borderColor:
                        colors.greenAccent[
                          theme.palette.mode === "dark" ? 400 : 500
                        ],
                    },
                  },
                  "& .MuiInputLabel-root": {
                    color:
                      colors.grey[theme.palette.mode === "dark" ? 100 : 500],
                  },
                }}
                onFocus={() => setError("")}
              />
            </FormControl>
            <FormControl sx={{ color: colors.blueAccent[300] }}>
              <TextField
                name="lin"
                label="LIN"
                variant="filled"
                value={studentData.lin}
                onChange={handleChange}
                sx={{
                  "& .MuiOutlinedInput-root": {
                    backgroundColor:
                      colors.primary[theme.palette.mode === "dark" ? 900 : 100],
                    color:
                      colors.grey[theme.palette.mode === "dark" ? 100 : 900],
                    "& fieldset": {
                      borderColor:
                        colors.primary[
                          theme.palette.mode === "dark" ? 600 : 300
                        ],
                    },
                    "&:hover fieldset": {
                      borderColor:
                        colors.greenAccent[
                          theme.palette.mode === "dark" ? 500 : 600
                        ],
                    },
                    "&.Mui-focused fieldset": {
                      borderColor:
                        colors.greenAccent[
                          theme.palette.mode === "dark" ? 400 : 500
                        ],
                    },
                  },
                  "& .MuiInputLabel-root": {
                    color:
                      colors.grey[theme.palette.mode === "dark" ? 100 : 500],
                  },
                }}
                onFocus={() => setError("")}
              />
            </FormControl>
          </Box>
        </DialogContent>
        <DialogActions>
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
            onClick={handleClose}
            disabled={savingStudent}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleSave}
            disabled={savingStudent}
            variant="contained"
            startIcon={<SaveIcon />}
            sx={{
              borderBottom: "2px solid",
              color: colors.greenAccent[500],
              borderColor: colors.greenAccent[500],
              "&:hover": {
                backgroundColor: colors.greenAccent[500],
                color: colors.primary[500],
              },
            }}
          >
            {savingStudent ? "Saving..." : "Save"}
          </Button>
        </DialogActions>
      </Dialog>
      {/* end */}
      <Dialog
        open={promotionDialogOpen}
        onClose={() => {
          if (!promotionLoading) setPromotionDialogOpen(false);
        }}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>Promote class students?</DialogTitle>
        <DialogContent>
          <Stack spacing={1.5} sx={{ pt: 1 }}>
            <Typography>
              Confirm promotion for class <strong>{classFilter}</strong>.
            </Typography>
            <Alert severity="info">
              Students with an average of recorded marks at or above{" "}
              <strong>{promotionPassMark}%</strong> for this class will move to
              the next class. Students below the cutoff, including those with
              no recorded marks, will be marked <strong>Detained / Repeat</strong>.
            </Alert>
            <Typography variant="body2" color="text.secondary">
              Academic year: {academicConfig.academicYear} · {academicConfig.currentTerm}
            </Typography>
            {promotionError && <Alert severity="error">{promotionError}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2.5, pt: 0 }}>
          <Button
            onClick={() => setPromotionDialogOpen(false)}
            disabled={promotionLoading}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            color="secondary"
            onClick={handlePromoteClass}
            disabled={promotionLoading}
          >
            {promotionLoading ? "Promoting…" : "Confirm Promote"}
          </Button>
        </DialogActions>
      </Dialog>

      {promotionNotice && (
        <Alert severity={promotionError ? "warning" : "success"} sx={{ mb: 2 }}>
          {promotionNotice}
        </Alert>
      )}
      {promotionError && !promotionDialogOpen && (
        <Alert severity="error" sx={{ mb: 2 }}>{promotionError}</Alert>
      )}
      {promotionOutcomes.length > 0 && (
        <Card sx={{ p: { xs: 2, md: 3 }, mb: 2, borderRadius: 3 }}>
          <Typography variant="h6" fontWeight={700} sx={{ mb: 1.5 }}>
            Promotion results · {classFilter}
          </Typography>
          <Stack spacing={1}>
            {promotionOutcomes.map((outcome) => (
              <Stack
                key={outcome.id}
                direction={{ xs: "column", sm: "row" }}
                spacing={1}
                alignItems={{ sm: "center" }}
                justifyContent="space-between"
                sx={{ py: 0.75, borderBottom: "1px solid", borderColor: "divider" }}
              >
                <Box>
                  <Typography fontWeight={600}>{outcome.name}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {outcome.average === null
                      ? "No recorded marks"
                      : `Average: ${outcome.average.toFixed(1)}%`}
                    {outcome.updated && outcome.nextClass
                      ? ` · ${outcome.previousClass} → ${outcome.nextClass}`
                      : ""}
                    {outcome.error ? ` · ${outcome.error}` : ""}
                  </Typography>
                </Box>
                <Chip
                  size="small"
                  color={
                    !outcome.updated
                      ? "warning"
                      : outcome.status === "Detained / Repeat"
                        ? "error"
                        : outcome.status === "Graduated"
                          ? "info"
                          : "success"
                  }
                  label={outcome.updated ? outcome.status : "Update failed"}
                />
              </Stack>
            ))}
          </Stack>
        </Card>
      )}

      <Card sx={{ p: { xs: 2, md: 3 }, mb: 2, borderRadius: 3 }}>
        <Stack
          direction={{ xs: "column", md: "row" }}
          spacing={1}
          alignItems={{ xs: "stretch", md: "center" }}
          sx={{ width: "100%" }}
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
            sx={{
              color: colors.primary[500],
              width: { xs: "100%", sm: "auto" },
              minWidth: { xs: "100%", sm: "50px" },
            }}
            onClick={() => setIsexport(!isexport)}
            variant="contained"
            startIcon={<DownloadIcon />}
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
              sx={{ color: colors.blueAccent[300], flex: 1, px: 2 }}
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
                {schoolClasses.map((schoolClass) => (
                  <MenuItem key={schoolClass.id} value={schoolClass.name}>
                    {schoolClass.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Box>
          {canManageSchool && (
            <Button
              variant="contained"
              color="secondary"
              disabled={!classFilter || promotionLoading}
              onClick={() => {
                setPromotionError("");
                setPromotionDialogOpen(true);
              }}
            >
              Promote Class Students
            </Button>
          )}
        </Box>
        </Stack>
      </Card>

      <Card sx={{ p: { xs: 1, md: 2 }, borderRadius: 3, overflow: "hidden" }}>
        <StudentsTable
          search={search}
          classFilter={classFilter}
          isexport={isexport}
          refresh={refresh}
        />
      </Card>
    </Box>
  );
};

export default Students;
