import { useContext, useMemo } from "react";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  Grid,
  IconButton,
  LinearProgress,
  List,
  ListItem,
  ListItemText,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import SchoolOutlinedIcon from "@mui/icons-material/SchoolOutlined";
import GroupOutlinedIcon from "@mui/icons-material/GroupOutlined";
import MenuBookOutlinedIcon from "@mui/icons-material/MenuBookOutlined";
import AccountBalanceWalletOutlinedIcon from "@mui/icons-material/AccountBalanceWalletOutlined";
import AddOutlinedIcon from "@mui/icons-material/AddOutlined";
import ArrowForwardOutlinedIcon from "@mui/icons-material/ArrowForwardOutlined";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import EventOutlinedIcon from "@mui/icons-material/EventOutlined";
import CampaignOutlinedIcon from "@mui/icons-material/CampaignOutlined";
import { useNavigate } from "react-router-dom";
import Header from "../../components/Header";
import { AuthContext } from "../../context/AuthContext";
import { useSchool } from "../../context/SchoolContext";
import useAttendance from "../../hooks/useAttendance";

const EMPTY_LIST = [];

const normalizeId = (value) => {
  const id =
    value && typeof value === "object"
      ? value._id || value.id || value.userId
      : value;
  return String(id || "").trim();
};

const normalizeClassName = (value) =>
  String(
    value && typeof value === "object"
      ? value.name || value.classLevel || ""
      : value || "",
  )
    .replace(/[\s.-]/g, "")
    .toLowerCase();

const getStudentClass = (student) =>
  student?.classLevel || student?.class?.name || student?.class || "";

const getFeeAmount = (schoolClass, feeStructures) => {
  const keys = [schoolClass?.id, schoolClass?._id, schoolClass?.name].filter(
    Boolean,
  );
  const feeKey = keys.find((key) =>
    Object.prototype.hasOwnProperty.call(feeStructures || {}, key),
  );
  if (!feeKey) return null;
  const amount = Number(feeStructures[feeKey]);
  return Number.isFinite(amount) && amount >= 0 ? amount : null;
};

const getMessageType = (message) => {
  const configuredType = String(message?.type || message?.category || "")
    .trim()
    .toLowerCase();
  if (configuredType.includes("event")) return "Upcoming Event";
  if (configuredType.includes("activ")) return "Activity";
  if (configuredType.includes("update")) return "Update";

  const text = `${message?.title || ""} ${message?.content || ""}`;
  if (/\b(upcoming|event|meeting|sports day)\b/i.test(text)) {
    return "Upcoming Event";
  }
  if (/\b(admitted|completed|submitted|recorded|promoted)\b/i.test(text)) {
    return "Activity";
  }
  return "Update";
};

const Dashboard = () => {
  const navigate = useNavigate();
  const { user } = useContext(AuthContext);
  const {
    academicConfig,
    classes: contextClasses,
    dataLoading,
    error,
    feeLedger,
    feeStructures,
    messageError,
    messages: contextMessages,
    schoolProfile,
    schoolType,
    students: contextStudents,
    subjects: contextSubjects,
    teachers: contextTeachers,
  } = useSchool();
  const { attendanceRecords: rawAttendanceRecords } = useAttendance(user);

  const classes = Array.isArray(contextClasses) ? contextClasses : EMPTY_LIST;
  const students = Array.isArray(contextStudents) ? contextStudents : EMPTY_LIST;
  const teachers = Array.isArray(contextTeachers) ? contextTeachers : EMPTY_LIST;
  const subjects = Array.isArray(contextSubjects) ? contextSubjects : EMPTY_LIST;
  const attendanceRecords = Array.isArray(rawAttendanceRecords)
    ? rawAttendanceRecords
    : EMPTY_LIST;
  const messages = Array.isArray(contextMessages) ? contextMessages : EMPTY_LIST;
  const schoolLevel = schoolType === "secondary" ? "Secondary" : "Primary";

  const feeSummary = useMemo(() => {
    const feeLedgerByStudent = new Map();
    (Array.isArray(feeLedger) ? feeLedger : []).forEach((entry) => {
      const studentId = normalizeId(entry?.studentId || entry?.student);
      const amount = Number(entry?.amount);
      if (!studentId || !Number.isFinite(amount) || amount <= 0) return;
      feeLedgerByStudent.set(
        studentId,
        (feeLedgerByStudent.get(studentId) || 0) + amount,
      );
    });

    let expectedTotal = 0;
    let paidTotal = 0;
    students.forEach((student) => {
      const studentClass = classes.find(
        (schoolClass) =>
          normalizeClassName(schoolClass.name) ===
          normalizeClassName(getStudentClass(student)),
      );
      const expected = getFeeAmount(studentClass, feeStructures);
      if (expected === null) return;

      expectedTotal += expected;
      const studentId = normalizeId(student._id || student.id);
      const ledgerPaid = feeLedgerByStudent.get(studentId);
      const storedBalance = Number(student.feesBalance);
      const paid =
        ledgerPaid !== undefined
          ? ledgerPaid
          : Number.isFinite(storedBalance) && storedBalance > 0
            ? Math.max(0, expected - storedBalance)
            : 0;
      paidTotal += Math.min(expected, paid);
    });

    return {
      expectedTotal,
      paidTotal,
      percentage:
        expectedTotal > 0
          ? Math.min(100, (paidTotal / expectedTotal) * 100)
          : null,
      feeLedgerByStudent,
    };
  }, [classes, feeLedger, feeStructures, students]);

  const classRows = useMemo(() => {
    const attendanceByStudent = new Map();
    attendanceRecords.forEach((record) => {
      const studentId = normalizeId(record.studentId || record.student);
      if (studentId) {
        attendanceByStudent.set(
          studentId,
          String(record.status || "").toLowerCase(),
        );
      }
    });

    return classes.map((schoolClass) => {
      const enrolledStudents = students.filter(
        (student) =>
          normalizeClassName(getStudentClass(student)) ===
          normalizeClassName(schoolClass.name),
      );
      const enrolledIds = new Set(
        enrolledStudents
          .map((student) => normalizeId(student._id || student.id))
          .filter(Boolean),
      );
      const recordedStatuses = [...attendanceByStudent.entries()]
        .filter(([studentId]) => enrolledIds.has(studentId))
        .map(([, status]) => status);
      const attended = recordedStatuses.filter(
        (status) => status === "present" || status === "late",
      ).length;

      return {
        name: schoolClass.name,
        enrolled: enrolledStudents.length,
        attendance:
          recordedStatuses.length > 0
            ? Math.round((attended / recordedStatuses.length) * 100)
            : null,
      };
    });
  }, [attendanceRecords, classes, students]);

  const admissions = useMemo(
    () =>
      [...students]
        .sort((left, right) => {
          const leftDate = new Date(
            left.createdAt || left.admissionDate || 0,
          ).getTime();
          const rightDate = new Date(
            right.createdAt || right.admissionDate || 0,
          ).getTime();
          return (
            (Number.isFinite(rightDate) ? rightDate : 0) -
            (Number.isFinite(leftDate) ? leftDate : 0)
          );
        })
        .slice(0, 5)
        .map((student) => {
          const schoolClass = classes.find(
            (item) =>
              normalizeClassName(item.name) ===
              normalizeClassName(getStudentClass(student)),
          );
          const expected = getFeeAmount(schoolClass, feeStructures);
          const studentId = normalizeId(student._id || student.id);
          const ledgerPaid = feeSummary.feeLedgerByStudent.get(studentId);
          const storedBalance = Number(student.feesBalance);
          const paid =
            ledgerPaid !== undefined
              ? ledgerPaid
              : expected !== null &&
                  Number.isFinite(storedBalance) &&
                  storedBalance > 0
                ? Math.max(0, expected - storedBalance)
                : 0;
          let feeStatus = "Not configured";
          if (expected !== null) {
            feeStatus =
              expected === 0 || paid >= expected
                ? "Paid"
                : paid > 0
                  ? "Partial"
                  : "Pending";
          }

          return {
            id: student._id || student.id || student.admissionNumber || student.name,
            name: student.name || student.fullName || "Unnamed student",
            classLevel: getStudentClass(student) || "—",
            admissionDate: student.admissionDate || student.createdAt || "",
            admissionNumber: student.admissionNumber || "—",
            feeStatus,
          };
        }),
    [classes, feeStructures, feeSummary.feeLedgerByStudent, students],
  );

  const recentMessages = useMemo(
    () =>
      [...messages]
        .sort(
          (left, right) =>
            new Date(right.createdAt || 0).getTime() -
            new Date(left.createdAt || 0).getTime(),
        )
        .slice(0, 5),
    [messages],
  );

  const kpis = [
    {
      title: "Total Students",
      value: dataLoading ? "—" : students.length.toLocaleString(),
      icon: <SchoolOutlinedIcon />,
      avatarBg: "#eef2ff",
      avatarColor: "#4f46e5",
    },
    {
      title: "Teaching Staff",
      value: dataLoading ? "—" : teachers.length.toLocaleString(),
      icon: <GroupOutlinedIcon />,
      avatarBg: "#ecfeff",
      avatarColor: "#0284c7",
    },
    {
      title: "Configured Subjects",
      value: dataLoading ? "—" : subjects.length.toLocaleString(),
      icon: <MenuBookOutlinedIcon />,
      avatarBg: "#f0fdf4",
      avatarColor: "#16a34a",
    },
    {
      title: "Term Fee Collection",
      value:
        dataLoading || feeSummary.percentage === null
          ? "—"
          : `${feeSummary.percentage.toFixed(1)}%`,
      icon: <AccountBalanceWalletOutlinedIcon />,
      avatarBg: "#fff7ed",
      avatarColor: "#ea580c",
    },
  ];

  const feeChipColor = (status) => {
    if (status === "Paid") return { bgcolor: "#dcfce7", color: "#166534" };
    if (status === "Partial") return { bgcolor: "#fef3c7", color: "#92400e" };
    if (status === "Pending") return { bgcolor: "#fee2e2", color: "#991b1b" };
    return { bgcolor: "#f1f5f9", color: "#475569" };
  };

  const messageTypeColor = (type) => {
    if (type === "Upcoming Event") return "info";
    if (type === "Activity") return "success";
    return "default";
  };

  const formatDate = (dateValue) => {
    const date = new Date(dateValue);
    return Number.isFinite(date.getTime())
      ? date.toLocaleDateString()
      : "Date unavailable";
  };

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, overflowX: "hidden" }}>
      <Header
        title="Administration Dashboard"
        subtitle="A live overview of your school's operations"
      />

      {(error || messageError) && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          {[error, messageError].filter(Boolean).join(" ")}
        </Alert>
      )}

      <Grid container spacing={3}>
        <Grid item xs={12}>
          <Paper
            elevation={0}
            sx={{
              p: { xs: 2.5, md: 3 },
              border: "none",
              background: "linear-gradient(135deg, #312e81 0%, #4f46e5 100%)",
              color: "#ffffff",
              minHeight: 150,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 3,
              flexWrap: "wrap",
            }}
          >
            <Box>
              <Typography variant="h4" sx={{ fontWeight: 800, mb: 0.75 }}>
                Welcome back, {user?.name || "Administrator"}
              </Typography>
              <Typography sx={{ color: "rgba(255,255,255,0.78)", mb: 1.5 }}>
                {schoolProfile?.name || user?.school_name || "Your school"}
              </Typography>
              <Chip
                label={`${academicConfig?.currentTerm || "Academic term"} · ${
                  academicConfig?.academicYear || "Year unavailable"
                }`}
                sx={{
                  bgcolor: "rgba(255,255,255,0.14)",
                  color: "#ffffff",
                  border: "1px solid rgba(255,255,255,0.18)",
                }}
              />
              <Chip
                label={schoolLevel}
                sx={{
                  ml: 1,
                  bgcolor: "rgba(255,255,255,0.14)",
                  color: "#ffffff",
                  border: "1px solid rgba(255,255,255,0.18)",
                }}
              />
            </Box>

            <Button
              variant="contained"
              startIcon={<AddOutlinedIcon />}
              onClick={() => navigate("/students")}
              sx={{
                bgcolor: "#ffffff",
                color: "#4f46e5",
                boxShadow: "none",
                "&:hover": { bgcolor: "#f8fafc" },
              }}
            >
              Admit Student
            </Button>
          </Paper>
        </Grid>

        {kpis.map((kpi) => (
          <Grid item xs={12} sm={6} lg={3} key={kpi.title}>
            <Card sx={{ height: "100%" }}>
              <CardContent sx={{ p: 2.5 }}>
                <Avatar
                  variant="rounded"
                  sx={{
                    width: 44,
                    height: 44,
                    bgcolor: kpi.avatarBg,
                    color: kpi.avatarColor,
                  }}
                >
                  {kpi.icon}
                </Avatar>
                <Typography
                  variant="body2"
                  sx={{ color: "#64748b", mt: 2, mb: 0.5 }}
                >
                  {kpi.title}
                </Typography>
                <Typography
                  variant="h4"
                  sx={{ color: "#0f172a", fontWeight: 800 }}
                >
                  {kpi.value}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {kpi.title === "Term Fee Collection" &&
                  feeSummary.percentage === null
                    ? "Fee requirements are not configured"
                    : "Current school records"}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}

        <Grid item xs={12} md={7}>
          <Card sx={{ height: "100%" }}>
            <CardContent sx={{ p: 2.5 }}>
              <Box sx={{ mb: 2 }}>
                <Typography
                  variant="h6"
                  sx={{ fontWeight: 700, color: "#0f172a" }}
                >
                  Class Capacity & Attendance
                </Typography>
                <Typography variant="body2" sx={{ color: "#64748b" }}>
                  Enrollment and recorded attendance for today
                </Typography>
              </Box>
              {classRows.length ? (
                <Box sx={{ display: "grid", gap: 2 }}>
                  {classRows.map((item) => (
                    <Box key={item.name}>
                      <Box
                        sx={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "baseline",
                          gap: 1,
                          mb: 0.75,
                        }}
                      >
                        <Typography
                          sx={{ fontSize: 14, fontWeight: 700, color: "#334155" }}
                        >
                          {item.name} · {item.enrolled} enrolled
                        </Typography>
                        <Typography
                          sx={{ fontSize: 13, fontWeight: 700, color: "#4f46e5" }}
                        >
                          {item.attendance === null
                            ? "No records"
                            : `${item.attendance}% attendance`}
                        </Typography>
                      </Box>
                      <LinearProgress
                        variant="determinate"
                        value={item.attendance || 0}
                        sx={{
                          height: 8,
                          borderRadius: 999,
                          bgcolor: "#e2e8f0",
                          "& .MuiLinearProgress-bar": {
                            borderRadius: 999,
                            bgcolor: "#4f46e5",
                          },
                        }}
                      />
                    </Box>
                  ))}
                </Box>
              ) : (
                <Typography color="text.secondary">
                  No {schoolLevel.toLowerCase()} classes have been configured.
                </Typography>
              )}
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={5}>
          <Card sx={{ height: "100%" }}>
            <CardContent
              sx={{
                p: 2.5,
                display: "flex",
                flexDirection: "column",
                height: "100%",
              }}
            >
              <Typography
                variant="h6"
                sx={{ fontWeight: 700, color: "#0f172a", mb: 0.5 }}
              >
                Configured Subjects
              </Typography>
              <Typography variant="body2" sx={{ color: "#64748b", mb: 2 }}>
                Subjects currently available to this school
              </Typography>
              {subjects.length ? (
                <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
                  {subjects.map((subject) => (
                    <Chip
                      key={subject.id || subject._id || subject.code || subject.name}
                      label={`${subject.code ? `${subject.code} · ` : ""}${
                        subject.name || "Unnamed subject"
                      }`}
                      size="small"
                      sx={{ bgcolor: "#f1f5f9", color: "#475569" }}
                    />
                  ))}
                </Box>
              ) : (
                <Typography variant="body2" color="text.secondary">
                  No subjects are configured.
                </Typography>
              )}
              <Button
                variant="outlined"
                endIcon={<ArrowForwardOutlinedIcon />}
                onClick={() => navigate("/settings")}
                sx={{ mt: "auto", alignSelf: "flex-start", pt: 2 }}
              >
                Manage Subjects
              </Button>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} lg={8}>
          <Card>
            <CardContent sx={{ p: 0 }}>
              <Box sx={{ p: 2.5, pb: 1.5 }}>
                <Typography
                  variant="h6"
                  sx={{ fontWeight: 700, color: "#0f172a" }}
                >
                  Recent Student Admissions
                </Typography>
                <Typography variant="body2" sx={{ color: "#64748b" }}>
                  Latest enrolled students in {schoolLevel.toLowerCase()}
                </Typography>
              </Box>
              <TableContainer>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell>Student</TableCell>
                      <TableCell>Class</TableCell>
                      <TableCell>Level</TableCell>
                      <TableCell>Fee Status</TableCell>
                      <TableCell align="right">Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {admissions.length ? (
                      admissions.map((student) => (
                        <TableRow key={student.id} hover>
                          <TableCell>
                            <Typography
                              sx={{
                                fontWeight: 700,
                                color: "#0f172a",
                                fontSize: 14,
                              }}
                            >
                              {student.name}
                            </Typography>
                            <Typography variant="caption" sx={{ color: "#64748b" }}>
                              {student.admissionNumber} ·{" "}
                              {student.admissionDate
                                ? formatDate(student.admissionDate)
                                : "Date unavailable"}
                            </Typography>
                          </TableCell>
                          <TableCell sx={{ fontWeight: 600 }}>
                            {student.classLevel}
                          </TableCell>
                          <TableCell>
                            <Chip
                              label={schoolLevel}
                              size="small"
                              color={schoolType === "secondary" ? "info" : "primary"}
                            />
                          </TableCell>
                          <TableCell>
                            <Chip
                              label={student.feeStatus}
                              size="small"
                              sx={feeChipColor(student.feeStatus)}
                            />
                          </TableCell>
                          <TableCell align="right">
                            <IconButton
                              size="small"
                              aria-label={`View ${student.name}`}
                              onClick={() => navigate("/students")}
                              sx={{ color: "#64748b" }}
                            >
                              <VisibilityOutlinedIcon fontSize="small" />
                            </IconButton>
                            <IconButton
                              size="small"
                              aria-label={`Edit ${student.name}`}
                              onClick={() => navigate("/students")}
                              sx={{ color: "#4f46e5" }}
                            >
                              <EditOutlinedIcon fontSize="small" />
                            </IconButton>
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={5} align="center">
                          {dataLoading
                            ? "Loading student records..."
                            : "No student admissions are available."}
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} lg={4}>
          <Card sx={{ height: "100%" }}>
            <CardContent sx={{ p: 0 }}>
              <Stack
                direction="row"
                alignItems="center"
                justifyContent="space-between"
                sx={{ p: 2.5, pb: 1 }}
              >
                <Box>
                  <Typography
                    variant="h6"
                    sx={{ fontWeight: 700, color: "#0f172a" }}
                  >
                    School Notices & Upcoming Events
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Recent school messages and updates
                  </Typography>
                </Box>
                <Button
                  size="small"
                  endIcon={<ArrowForwardOutlinedIcon />}
                  onClick={() => navigate("/messages")}
                >
                  View all
                </Button>
              </Stack>
              <List disablePadding>
                {recentMessages.length ? (
                  recentMessages.map((message, index) => {
                    const type = getMessageType(message);
                    return (
                      <Box key={message._id || message.id || `${message.title}-${index}`}>
                        {index > 0 && <Divider />}
                        <ListItem sx={{ px: 2.5, py: 1.75, alignItems: "flex-start" }}>
                          <Avatar
                            variant="rounded"
                            sx={{
                              width: 38,
                              height: 38,
                              mr: 1.5,
                              bgcolor:
                                type === "Upcoming Event" ? "#f0f9ff" : "#eef2ff",
                              color:
                                type === "Upcoming Event" ? "#0284c7" : "#4f46e5",
                            }}
                          >
                            {type === "Upcoming Event" ? (
                              <EventOutlinedIcon />
                            ) : (
                              <CampaignOutlinedIcon />
                            )}
                          </Avatar>
                          <ListItemText
                            primary={
                              <Stack
                                direction="row"
                                alignItems="center"
                                spacing={1}
                                useFlexGap
                                flexWrap="wrap"
                              >
                                <Typography
                                  component="span"
                                  sx={{ fontSize: 14, fontWeight: 700, color: "#0f172a" }}
                                >
                                  {message.title || "School update"}
                                </Typography>
                                <Chip
                                  label={type}
                                  size="small"
                                  color={messageTypeColor(type)}
                                  variant="outlined"
                                />
                              </Stack>
                            }
                            secondary={
                              <>
                                <Typography
                                  component="span"
                                  variant="body2"
                                  sx={{
                                    display: "block",
                                    color: "#64748b",
                                    mt: 0.5,
                                    overflowWrap: "anywhere",
                                  }}
                                >
                                  {message.content || "No additional details."}
                                </Typography>
                                <Typography
                                  component="span"
                                  variant="caption"
                                  sx={{ display: "block", color: "#64748b", mt: 0.5 }}
                                >
                                  {formatDate(message.eventDate || message.createdAt)}
                                </Typography>
                              </>
                            }
                          />
                        </ListItem>
                      </Box>
                    );
                  })
                ) : (
                  <ListItem sx={{ px: 2.5, py: 2 }}>
                    <ListItemText
                      primary={
                        messageError
                          ? "Messages are unavailable."
                          : "No school messages have been posted."
                      }
                      primaryTypographyProps={{
                        variant: "body2",
                        color: "text.secondary",
                      }}
                    />
                  </ListItem>
                )}
              </List>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};

export default Dashboard;
