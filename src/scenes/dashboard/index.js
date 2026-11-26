import { useContext, useEffect, useMemo, useState } from "react";
import {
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
  MenuItem,
  Paper,
  Select,
  Tab,
  Tabs,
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
import { apiRequest } from "../../api";
import useClasses from "../../hooks/useClasses";
import useAttendance from "../../hooks/useAttendance";

const PRIMARY_CLASSES = ["P1", "P2", "P3", "P4", "P5", "P6", "P7"];
const SECONDARY_CLASSES = ["S1", "S2", "S3", "S4", "S5", "S6"];

const fallbackAdmissions = [
  {
    id: 1,
    name: "Amina Nakato",
    classLevel: "P5",
    level: "Primary",
    admissionDate: "2026-11-24",
    feeStatus: "Paid",
    admissionNumber: "EP-2601",
  },
  {
    id: 2,
    name: "Brian Okello",
    classLevel: "S3",
    level: "Secondary",
    admissionDate: "2026-11-22",
    feeStatus: "Partial",
    admissionNumber: "EP-2598",
  },
  {
    id: 3,
    name: "Grace Auma",
    classLevel: "P2",
    level: "Primary",
    admissionDate: "2026-11-20",
    feeStatus: "Pending",
    admissionNumber: "EP-2594",
  },
  {
    id: 4,
    name: "Daniel Mugisha",
    classLevel: "S6",
    level: "Secondary",
    admissionDate: "2026-11-18",
    feeStatus: "Paid",
    admissionNumber: "EP-2589",
  },
  {
    id: 5,
    name: "Ruth Namazzi",
    classLevel: "P7",
    level: "Primary",
    admissionDate: "2026-11-16",
    feeStatus: "Paid",
    admissionNumber: "EP-2582",
  },
];

const fallbackCapacity = {
  Primary: [
    { name: "P1", students: 38, capacity: 42, attendance: 96 },
    { name: "P2", students: 40, capacity: 42, attendance: 94 },
    { name: "P3", students: 36, capacity: 42, attendance: 92 },
    { name: "P4", students: 39, capacity: 42, attendance: 95 },
    { name: "P5", students: 41, capacity: 42, attendance: 91 },
    { name: "P6", students: 37, capacity: 42, attendance: 93 },
    { name: "P7", students: 35, capacity: 42, attendance: 97 },
  ],
  Secondary: [
    { name: "S1", students: 44, capacity: 48, attendance: 93 },
    { name: "S2", students: 46, capacity: 48, attendance: 95 },
    { name: "S3", students: 42, capacity: 48, attendance: 90 },
    { name: "S4", students: 45, capacity: 48, attendance: 94 },
    { name: "S5", students: 40, capacity: 48, attendance: 92 },
    { name: "S6", students: 38, capacity: 48, attendance: 96 },
  ],
};

const subjectSets = {
  Primary: [
    "English",
    "Mathematics",
    "Science",
    "Social Studies",
    "ICT",
    "Creative Arts",
  ],
  Secondary: [
    "English",
    "Mathematics",
    "Physics",
    "Chemistry",
    "Biology",
    "History",
    "Geography",
    "ICT",
  ],
};

const notices = [
  {
    title: "Mid-term academic reports",
    detail: "Publish class reports by Friday",
    date: "Nov 27",
    icon: <CampaignOutlinedIcon />,
  },
  {
    title: "Parents' engagement meeting",
    detail: "Main hall · 9:00 AM",
    date: "Dec 02",
    icon: <EventOutlinedIcon />,
  },
  {
    title: "Inter-house sports day",
    detail: "Staff briefing at 2:30 PM",
    date: "Dec 08",
    icon: <EventOutlinedIcon />,
  },
];

const Dashboard = () => {
  const navigate = useNavigate();
  const { user } = useContext(AuthContext);
  const { classesData } = useClasses();
  const attendance = useAttendance(user);
  const { setSelectedClass } = attendance;
  const attendanceRecords = attendance.attendanceRecords;

  const [levelFilter, setLevelFilter] = useState("All Levels");
  const [capacityLevel, setCapacityLevel] = useState("Primary");
  const [dashboardData, setDashboardData] = useState({
    students: [],
    teachers: [],
    subjects: [],
  });

  useEffect(() => {
    const fetchDashboardData = async () => {
      if (!user?.school_name) return;

      const [studentsResult, subjectsResult, teachersResult] =
        await Promise.allSettled([
          apiRequest.get(
            `/api/admin/students/${encodeURIComponent(user.school_name)}?page=1&limit=1000`,
          ),
          apiRequest.get("/api/subjects"),
          user?.school_id
            ? apiRequest.get(
                `/api/admin/admins/${encodeURIComponent(user.school_id)}`,
              )
            : Promise.resolve({ data: {} }),
        ]);

      const students =
        studentsResult.status === "fulfilled"
          ? studentsResult.value.data?.students || []
          : [];
      const subjects =
        subjectsResult.status === "fulfilled"
          ? subjectsResult.value.data?.subjects ||
            subjectsResult.value.data ||
            []
          : [];
      const teachers =
        teachersResult.status === "fulfilled"
          ? teachersResult.value.data?.admins ||
            teachersResult.value.data?.teachers ||
            []
          : [];

      setDashboardData({ students, teachers, subjects });
    };

    fetchDashboardData();
  }, [user?.school_name, user?.school_id]);

  useEffect(() => {
    setSelectedClass(capacityLevel === "Primary" ? "P1" : "S1");
  }, [capacityLevel, setSelectedClass]);

  const students = useMemo(
    () => (dashboardData.students.length > 0 ? dashboardData.students : []),
    [dashboardData.students],
  );

  const filteredStudents = useMemo(() => {
    if (levelFilter === "All Levels") return students;
    const levelName = levelFilter.startsWith("Primary")
      ? "Primary"
      : "Secondary";
    return students.filter((student) => {
      const classLevel = String(student.classLevel || student.class || "");
      return levelName === "Primary"
        ? PRIMARY_CLASSES.includes(classLevel)
        : SECONDARY_CLASSES.includes(classLevel);
    });
  }, [students, levelFilter]);

  const totalStudents =
    levelFilter === "All Levels"
      ? filteredStudents.length || 2460
      : filteredStudents.length ||
        (levelFilter.startsWith("Primary") ? 1510 : 950);

  const teachingStaff = dashboardData.teachers.length || 184;
  const activeSubjects = dashboardData.subjects.length || 24;
  const feeCollection = 78.4;

  const capacityRows = useMemo(() => {
    const classNames =
      capacityLevel === "Primary" ? PRIMARY_CLASSES : SECONDARY_CLASSES;
    const apiByName = new Map(
      classesData.map((item) => [String(item.name), item.studentCount]),
    );
    return classNames.map((name, index) => {
      const count = apiByName.get(name);
      const fallback = fallbackCapacity[capacityLevel][index];
      const liveAttendance =
        attendanceRecords.length > 0
          ? Math.round(
              (attendanceRecords.filter((record) => record.status === "present")
                .length /
                attendanceRecords.length) *
                100,
            )
          : fallback.attendance;

      return {
        name,
        students: count || fallback.students,
        capacity: fallback.capacity,
        attendance: liveAttendance,
      };
    });
  }, [capacityLevel, classesData, attendanceRecords]);

  const admissions = useMemo(() => {
    const mapped = students
      .filter((student) => student.createdAt || student.admissionDate)
      .sort(
        (a, b) =>
          new Date(b.createdAt || b.admissionDate || 0) -
          new Date(a.createdAt || a.admissionDate || 0),
      )
      .slice(0, 5)
      .map((student, index) => {
        const classLevel = String(student.classLevel || student.class || "P1");
        const level = PRIMARY_CLASSES.includes(classLevel)
          ? "Primary"
          : "Secondary";
        return {
          id: student._id || index,
          name: student.name || student.fullName || "New Student",
          classLevel,
          level,
          admissionDate: (
            student.createdAt ||
            student.admissionDate ||
            ""
          ).slice(0, 10),
          feeStatus: student.feeStatus || "Pending",
          admissionNumber: student.admissionNumber || `EP-${2600 - index}`,
        };
      });
    return mapped.length > 0 ? mapped : fallbackAdmissions;
  }, [students]);

  const kpis = [
    {
      title: "Total Students",
      value: totalStudents.toLocaleString(),
      trend: "+8.2%",
      icon: <SchoolOutlinedIcon />,
      avatarBg: "#eef2ff",
      avatarColor: "#4f46e5",
    },
    {
      title: "Teaching Staff",
      value: teachingStaff.toLocaleString(),
      trend: "+2.1%",
      icon: <GroupOutlinedIcon />,
      avatarBg: "#ecfeff",
      avatarColor: "#0284c7",
    },
    {
      title: "Active Subjects",
      value: activeSubjects.toLocaleString(),
      trend: "+3 subjects",
      icon: <MenuBookOutlinedIcon />,
      avatarBg: "#f0fdf4",
      avatarColor: "#16a34a",
    },
    {
      title: "Term Fee Collection",
      value: `${feeCollection}%`,
      trend: "+5.6%",
      icon: <AccountBalanceWalletOutlinedIcon />,
      avatarBg: "#fff7ed",
      avatarColor: "#ea580c",
    },
  ];

  const feeChipColor = (status) => {
    if (status === "Paid") return { bgcolor: "#dcfce7", color: "#166534" };
    if (status === "Partial") return { bgcolor: "#fef3c7", color: "#92400e" };
    return { bgcolor: "#fee2e2", color: "#991b1b" };
  };

  return (
    <Box sx={{ px: { xs: 2, sm: 3 }, pb: 4 }}>
      <Header
        title="Administration Dashboard"
        subtitle="School operations overview"
      />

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
                Here is what is happening across {user?.school || "your school"}{" "}
                today.
              </Typography>
              <Chip
                label="Academic Term: 2026/2027"
                sx={{
                  bgcolor: "rgba(255,255,255,0.14)",
                  color: "#ffffff",
                  border: "1px solid rgba(255,255,255,0.18)",
                }}
              />
            </Box>

            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1.5,
                flexWrap: "wrap",
              }}
            >
              <Select
                size="small"
                value={levelFilter}
                onChange={(event) => setLevelFilter(event.target.value)}
                sx={{
                  minWidth: 190,
                  bgcolor: "#ffffff",
                  borderRadius: 2,
                  color: "#0f172a",
                  "& .MuiOutlinedInput-notchedOutline": {
                    borderColor: "#e2e8f0",
                  },
                }}
              >
                <MenuItem value="All Levels">All Levels</MenuItem>
                <MenuItem value="Primary (P1–P7)">Primary (P1–P7)</MenuItem>
                <MenuItem value="Secondary (S1–S6)">Secondary (S1–S6)</MenuItem>
              </Select>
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
            </Box>
          </Paper>
        </Grid>

        {kpis.map((kpi) => (
          <Grid item xs={12} sm={6} lg={3} key={kpi.title}>
            <Card sx={{ height: "100%" }}>
              <CardContent sx={{ p: 2.5 }}>
                <Box
                  sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                  }}
                >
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
                  <Chip
                    label={kpi.trend}
                    size="small"
                    sx={{
                      bgcolor: "#ecfdf5",
                      color: "#15803d",
                      fontWeight: 700,
                    }}
                  />
                </Box>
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
              </CardContent>
            </Card>
          </Grid>
        ))}

        <Grid item xs={12} md={7}>
          <Card sx={{ height: "100%" }}>
            <CardContent sx={{ p: 2.5 }}>
              <Box
                sx={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  mb: 1,
                }}
              >
                <Box>
                  <Typography
                    variant="h6"
                    sx={{ fontWeight: 700, color: "#0f172a" }}
                  >
                    Class Capacity & Attendance
                  </Typography>
                  <Typography variant="body2" sx={{ color: "#64748b" }}>
                    Enrollment and today's attendance
                  </Typography>
                </Box>
              </Box>
              <Tabs
                value={capacityLevel}
                onChange={(event, value) => setCapacityLevel(value)}
                sx={{
                  mb: 2,
                  "& .MuiTab-root": { textTransform: "none", fontWeight: 700 },
                }}
              >
                <Tab value="Primary" label="Primary (P1–P7)" />
                <Tab value="Secondary" label="Secondary (S1–S6)" />
              </Tabs>
              <Box sx={{ display: "grid", gap: 2 }}>
                {capacityRows.map((item) => (
                  <Box key={item.name}>
                    <Box
                      sx={{
                        display: "flex",
                        justifyContent: "space-between",
                        mb: 0.75,
                      }}
                    >
                      <Typography
                        sx={{ fontSize: 14, fontWeight: 700, color: "#334155" }}
                      >
                        {item.name} · {item.students}/{item.capacity} students
                      </Typography>
                      <Typography
                        sx={{ fontSize: 13, fontWeight: 700, color: "#4f46e5" }}
                      >
                        {item.attendance}% attendance
                      </Typography>
                    </Box>
                    <LinearProgress
                      variant="determinate"
                      value={Math.min(
                        100,
                        (item.students / item.capacity) * 100,
                      )}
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
                Configured Subjects by Level
              </Typography>
              <Typography variant="body2" sx={{ color: "#64748b", mb: 2 }}>
                Subject sets available for scheduling
              </Typography>

              {Object.entries(subjectSets).map(([level, subjects]) => (
                <Box key={level} sx={{ mb: 2 }}>
                  <Typography
                    sx={{
                      fontSize: 13,
                      fontWeight: 700,
                      color: "#475569",
                      mb: 1,
                    }}
                  >
                    {level} ({level === "Primary" ? "P1–P7" : "S1–S6"})
                  </Typography>
                  <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
                    {subjects.map((subject) => (
                      <Chip
                        key={subject}
                        label={subject}
                        size="small"
                        sx={{ bgcolor: "#f1f5f9", color: "#475569" }}
                      />
                    ))}
                  </Box>
                </Box>
              ))}

              <Button
                variant="outlined"
                endIcon={<ArrowForwardOutlinedIcon />}
                onClick={() => navigate("/exams-grades")}
                sx={{ mt: "auto", alignSelf: "flex-start" }}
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
                  Latest enrollment activity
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
                    {admissions.map((student) => (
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
                          <Typography
                            variant="caption"
                            sx={{ color: "#64748b" }}
                          >
                            {student.admissionNumber} ·{" "}
                            {student.admissionDate || "Recent"}
                          </Typography>
                        </TableCell>
                        <TableCell sx={{ fontWeight: 600 }}>
                          {student.classLevel}
                        </TableCell>
                        <TableCell>
                          <Chip
                            label={student.level}
                            size="small"
                            sx={{
                              bgcolor:
                                student.level === "Primary"
                                  ? "#eef2ff"
                                  : "#ecfeff",
                              color:
                                student.level === "Primary"
                                  ? "#4f46e5"
                                  : "#0369a1",
                            }}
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
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} lg={4}>
          <Card sx={{ height: "100%" }}>
            <CardContent sx={{ p: 0 }}>
              <Box sx={{ p: 2.5, pb: 1 }}>
                <Typography
                  variant="h6"
                  sx={{ fontWeight: 700, color: "#0f172a" }}
                >
                  School Notices & Upcoming Events
                </Typography>
              </Box>
              <List disablePadding>
                {notices.map((notice, index) => (
                  <Box key={notice.title}>
                    {index > 0 && <Divider />}
                    <ListItem
                      sx={{ px: 2.5, py: 1.75 }}
                      secondaryAction={
                        <Typography
                          variant="caption"
                          sx={{ color: "#4f46e5", fontWeight: 700 }}
                        >
                          {notice.date}
                        </Typography>
                      }
                    >
                      <Avatar
                        variant="rounded"
                        sx={{
                          width: 38,
                          height: 38,
                          mr: 1.5,
                          bgcolor: index === 0 ? "#eef2ff" : "#f0f9ff",
                          color: index === 0 ? "#4f46e5" : "#0284c7",
                        }}
                      >
                        {notice.icon}
                      </Avatar>
                      <ListItemText
                        primary={notice.title}
                        secondary={notice.detail}
                        primaryTypographyProps={{
                          fontSize: 14,
                          fontWeight: 700,
                          color: "#0f172a",
                        }}
                        secondaryTypographyProps={{
                          fontSize: 12,
                          color: "#64748b",
                        }}
                      />
                    </ListItem>
                  </Box>
                ))}
              </List>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};

export default Dashboard;
