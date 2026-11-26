import { useMemo, useState } from "react";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  FormControl,
  Grid,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import Header from "../../components/Header";
import useAttendance from "../../hooks/useAttendance";
import { useContext } from "react";
import { AuthContext } from "../../context/AuthContext";

const STATUS_SERIES = [
  { key: "present", label: "Present", color: "#16a34a" },
  { key: "absent", label: "Absent", color: "#dc2626" },
  { key: "late", label: "Late", color: "#f59e0b" },
];
const EMPTY_LIST = [];

const getStudentId = (student) =>
  String(student?._id || student?.id || student?.userId || "");

const getStudentClass = (student) => student?.classLevel || student?.class || "";

const DonutChart = ({ records }) => {
  const [activeStatus, setActiveStatus] = useState("");
  const safeRecords = Array.isArray(records) ? records : [];
  const counts = STATUS_SERIES.map((status) => ({
    ...status,
    count: safeRecords.filter(
      (record) => String(record?.status || "").toLowerCase() === status.key,
    ).length,
  }));
  const total = counts.reduce((sum, item) => sum + item.count, 0);
  const circumference = 2 * Math.PI * 58;
  const activeItem = counts.find((item) => item.key === activeStatus);
  let offset = 0;

  return (
    <Stack spacing={2} alignItems="center">
      <Tooltip
        title={
          activeItem
            ? `${activeItem.label}: ${activeItem.count}`
            : "Select a chart segment or legend item"
        }
      >
        <Box sx={{ position: "relative", width: 220, height: 220 }}>
          <svg
            viewBox="0 0 160 160"
            role="img"
            aria-label="Attendance distribution by status"
            style={{ width: "100%", height: "100%" }}
          >
            <circle
              cx="80"
              cy="80"
              r="58"
              fill="none"
              stroke="#e2e8f0"
              strokeWidth="24"
            />
            {total > 0 &&
              counts.map((item) => {
                if (!item.count) return null;
                const segmentLength = (item.count / total) * circumference;
                const segmentOffset = offset;
                offset += segmentLength;
                return (
                  <circle
                    key={item.key}
                    cx="80"
                    cy="80"
                    r="58"
                    fill="none"
                    stroke={item.color}
                    strokeWidth="24"
                    strokeDasharray={`${segmentLength} ${circumference - segmentLength}`}
                    strokeDashoffset={-segmentOffset}
                    transform="rotate(-90 80 80)"
                    role="button"
                    tabIndex={0}
                    aria-label={`${item.label}: ${item.count}`}
                    onMouseEnter={() => setActiveStatus(item.key)}
                    onFocus={() => setActiveStatus(item.key)}
                    onClick={() =>
                      setActiveStatus((current) =>
                        current === item.key ? "" : item.key,
                      )
                    }
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setActiveStatus((current) =>
                          current === item.key ? "" : item.key,
                        );
                      }
                    }}
                    style={{ cursor: "pointer", outline: "none" }}
                  />
                );
              })}
          </svg>
          <Stack
            spacing={0.25}
            alignItems="center"
            justifyContent="center"
            sx={{
              position: "absolute",
              inset: 0,
              pointerEvents: "none",
            }}
          >
            <Typography variant="h4" fontWeight={800}>
              {activeItem?.count ?? total}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {activeItem?.label || "Marked"}
            </Typography>
          </Stack>
        </Box>
      </Tooltip>
      <Stack
        direction="row"
        spacing={1}
        useFlexGap
        flexWrap="wrap"
        justifyContent="center"
      >
        {counts.map((item) => (
          <Tooltip key={item.key} title={`${item.count} ${item.label.toLowerCase()} records`}>
            <Button
              size="small"
              onMouseEnter={() => setActiveStatus(item.key)}
              onMouseLeave={() => setActiveStatus("")}
              onClick={() =>
                setActiveStatus((current) =>
                  current === item.key ? "" : item.key,
                )
              }
              aria-pressed={activeStatus === item.key}
              sx={{
                color: "text.primary",
                textTransform: "none",
                borderRadius: 2,
                bgcolor:
                  activeStatus === item.key ? "action.selected" : "transparent",
              }}
            >
              <Box
                component="span"
                sx={{
                  width: 10,
                  height: 10,
                  borderRadius: "50%",
                  bgcolor: item.color,
                  mr: 0.75,
                }}
              />
              {item.label} ({item.count})
            </Button>
          </Tooltip>
        ))}
      </Stack>
    </Stack>
  );
};

const ClassAttendanceChart = ({ stats }) => {
  const [activeClass, setActiveClass] = useState("");
  const safeStats = Array.isArray(stats) ? stats : EMPTY_LIST;
  const activeItem = safeStats.find((item) => item.name === activeClass);
  const chartHeight = Math.max(100, safeStats.length * 42);

  return (
    <Tooltip
      title={
        activeItem
          ? activeItem.percentage === null
            ? `${activeItem.name}: no roster`
            : `${activeItem.name}: ${activeItem.present} of ${activeItem.total} present`
          : "Hover over a class bar for its attendance details"
      }
    >
      <Box sx={{ width: "100%", overflowX: "auto" }}>
        <svg
          viewBox={`0 0 360 ${chartHeight}`}
          width="100%"
          height={chartHeight}
          role="img"
          aria-label="Attendance percentage by class"
          preserveAspectRatio="xMinYMin meet"
        >
          {safeStats.map((item, index) => {
            const y = index * 42 + 7;
            const percentage = Math.max(0, Math.min(100, item.percentage || 0));
            const barWidth = percentage * 2.15;
            return (
              <g
                key={item.name}
                role="img"
                tabIndex={0}
                aria-label={
                  item.percentage === null
                    ? `${item.name}: no roster`
                    : `${item.name}: ${percentage.toFixed(1)} percent attendance`
                }
                onMouseEnter={() => setActiveClass(item.name)}
                onFocus={() => setActiveClass(item.name)}
                onMouseLeave={() => setActiveClass("")}
                onBlur={() => setActiveClass("")}
              >
                <title>
                  {item.percentage === null
                    ? `${item.name}: no roster`
                    : `${item.name}: ${item.present} of ${item.total} present`}
                </title>
                <text x="0" y={y + 13} fontSize="12" fill="#475569">
                  {String(item.name).slice(0, 9)}
                </text>
                <rect
                  x="70"
                  y={y}
                  width="215"
                  height="16"
                  rx="8"
                  fill="#e2e8f0"
                />
                <rect
                  x="70"
                  y={y}
                  width={barWidth}
                  height="16"
                  rx="8"
                  fill={activeClass === item.name ? "#312e81" : "#4f46e5"}
                />
                <text
                  x="296"
                  y={y + 13}
                  fontSize="12"
                  fill="#475569"
                  textAnchor="start"
                >
                  {item.percentage === null
                    ? "-"
                    : `${item.percentage.toFixed(0)}%`}
                </text>
              </g>
            );
          })}
        </svg>
      </Box>
    </Tooltip>
  );
};

const Attendance = () => {
  const { user } = useContext(AuthContext);
  const {
    attendanceRecords,
    students,
    schoolStudents,
    classes,
    streamOptions,
    selectedDate,
    setSelectedDate,
    selectedClass,
    setSelectedClass,
    selectedStream,
    setSelectedStream,
    academicYear,
    currentTerm,
    error,
    setError,
    success,
    setSuccess,
    attendanceData,
    handleAttendanceChange,
    handleSaveAttendance,
    saving,
  } = useAttendance(user);

  const safeRecords = Array.isArray(attendanceRecords)
    ? attendanceRecords
    : EMPTY_LIST;
  const safeStudents = Array.isArray(students) ? students : EMPTY_LIST;
  const safeSchoolStudents = Array.isArray(schoolStudents)
    ? schoolStudents
    : EMPTY_LIST;
  const safeClasses = Array.isArray(classes) ? classes : EMPTY_LIST;
  const safeAttendanceData =
    attendanceData && typeof attendanceData === "object" ? attendanceData : {};

  const rosterById = useMemo(() => {
    const roster = new Map();
    [...safeSchoolStudents, ...safeStudents].forEach((student) => {
      const id = getStudentId(student);
      if (id) roster.set(id, student);
    });
    return roster;
  }, [safeSchoolStudents, safeStudents]);

  const attendanceByStudent = useMemo(() => {
    const recordsByStudent = new Map();
    safeRecords.forEach((record) => {
      const studentId = String(
        record?.studentId || record?.student?._id || record?.student || "",
      );
      if (studentId) {
        recordsByStudent.set(
          studentId,
          String(record?.status || "").toLowerCase(),
        );
      }
    });
    return recordsByStudent;
  }, [safeRecords]);

  const classStats = useMemo(
    () =>
      safeClasses.map((schoolClass) => {
        const enrolledStudents = [...rosterById.values()].filter(
          (student) =>
            String(getStudentClass(student)).toLowerCase() ===
            String(schoolClass?.name || "").toLowerCase(),
        );
        const present = enrolledStudents.filter(
          (student) =>
            attendanceByStudent.get(getStudentId(student)) === "present",
        ).length;
        const percentage = enrolledStudents.length
          ? (present / enrolledStudents.length) * 100
          : null;
        return {
          name: schoolClass?.name || "Class",
          present,
          total: enrolledStudents.length,
          percentage,
        };
      }),
    [safeClasses, rosterById, attendanceByStudent],
  );

  const selectedStatus = (student) =>
    safeAttendanceData[getStudentId(student)] || "present";

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, overflowX: "hidden" }}>
      <Header
        title="Attendance Management"
        subtitle="Register attendance and review class-by-class participation."
      />

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError("")}>
          {error}
        </Alert>
      )}
      {success && (
        <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess("")}>
          {success}
        </Alert>
      )}

      <Grid container spacing={3}>
        <Grid item xs={12} lg={7}>
          <Card sx={{ borderRadius: 3, height: "100%" }}>
            <CardContent sx={{ p: { xs: 2, md: 3 } }}>
              <Stack spacing={2.5}>
                <Box>
                  <Typography variant="h6" fontWeight={700}>
                    Register New Attendance
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Choose a class and mark each student for the selected date.
                  </Typography>
                </Box>

                <Grid container spacing={2}>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      fullWidth
                      type="date"
                      label="Date"
                      value={selectedDate}
                      onChange={(event) => setSelectedDate(event.target.value)}
                      InputLabelProps={{ shrink: true }}
                    />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      fullWidth
                      label="Academic Year"
                      value={academicYear || ""}
                      InputProps={{ readOnly: true }}
                    />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      fullWidth
                      label="Term"
                      value={currentTerm || ""}
                      InputProps={{ readOnly: true }}
                    />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <FormControl fullWidth>
                      <InputLabel id="attendance-class-label">Class</InputLabel>
                      <Select
                        labelId="attendance-class-label"
                        label="Class"
                        value={selectedClass}
                        onChange={(event) =>
                          setSelectedClass(event.target.value)
                        }
                      >
                        <MenuItem value="">Select class</MenuItem>
                        {safeClasses.map((schoolClass) => (
                          <MenuItem
                            key={schoolClass.id || schoolClass.name}
                            value={schoolClass.name}
                          >
                            {schoolClass.name}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <FormControl fullWidth disabled={!selectedClass}>
                      <InputLabel id="attendance-stream-label">Stream</InputLabel>
                      <Select
                        labelId="attendance-stream-label"
                        label="Stream"
                        value={selectedStream}
                        onChange={(event) =>
                          setSelectedStream(event.target.value)
                        }
                      >
                        <MenuItem value="">All streams</MenuItem>
                        {streamOptions.map((stream) => (
                          <MenuItem key={stream} value={stream}>
                            {stream}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  </Grid>
                </Grid>

                <Divider />
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                  spacing={1}
                >
                  <Typography variant="subtitle1" fontWeight={700}>
                    Student roll-call
                  </Typography>
                  <Chip
                    size="small"
                    label={`${safeStudents.length} students`}
                    color="primary"
                    variant="outlined"
                  />
                </Stack>

                {!selectedClass ? (
                  <Alert severity="info">Select a class to load its students.</Alert>
                ) : safeStudents.length === 0 ? (
                  <Alert severity="info">
                    No students are available for this class and stream.
                  </Alert>
                ) : (
                  <Stack spacing={1}>
                    {safeStudents.map((student) => {
                      const status = selectedStatus(student);
                      const studentId = getStudentId(student);
                      return (
                        <Stack
                          key={studentId}
                          direction={{ xs: "column", sm: "row" }}
                          spacing={1.5}
                          alignItems={{ sm: "center" }}
                          sx={{
                            p: 1.25,
                            border: "1px solid",
                            borderColor: "divider",
                            borderRadius: 2,
                          }}
                        >
                          <Avatar
                            src={student.photo || undefined}
                            alt={student.name || "Student"}
                            sx={{ width: 36, height: 36 }}
                          >
                            {student.name?.charAt(0)?.toUpperCase()}
                          </Avatar>
                          <Box sx={{ flex: 1, minWidth: 0 }}>
                            <Typography fontWeight={600} noWrap>
                              {student.name || "Unnamed student"}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {student.admissionNumber || "No admission number"}
                            </Typography>
                          </Box>
                          <Chip
                            size="small"
                            label={status.charAt(0).toUpperCase() + status.slice(1)}
                            color={
                              status === "present"
                                ? "success"
                                : status === "absent"
                                  ? "error"
                                  : status === "late"
                                    ? "warning"
                                    : "default"
                            }
                          />
                          <Stack direction="row" spacing={0.75}>
                            {STATUS_SERIES.map((item) => (
                              <Button
                                key={item.key}
                                size="small"
                                variant={
                                  status === item.key ? "contained" : "outlined"
                                }
                                color={
                                  item.key === "present"
                                    ? "success"
                                    : item.key === "absent"
                                      ? "error"
                                      : "warning"
                                }
                                onClick={() =>
                                  handleAttendanceChange(studentId, item.key)
                                }
                              >
                                {item.label}
                              </Button>
                            ))}
                          </Stack>
                        </Stack>
                      );
                    })}
                  </Stack>
                )}

                <Button
                  variant="contained"
                  onClick={handleSaveAttendance}
                  disabled={!selectedClass || !safeStudents.length || saving}
                  sx={{ alignSelf: { sm: "flex-end" } }}
                >
                  {saving ? "Saving..." : "Save Attendance"}
                </Button>
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} lg={5}>
          <Card sx={{ borderRadius: 3, height: "100%" }}>
            <CardContent sx={{ p: { xs: 2, md: 3 } }}>
              <Stack spacing={2.5}>
                <Box>
                  <Typography variant="h6" fontWeight={700}>
                    Attendance Summary
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    All available classes · {selectedDate}
                  </Typography>
                </Box>

                <Box>
                  <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>
                    Distribution by status
                  </Typography>
                  <DonutChart records={safeRecords} />
                </Box>

                <Divider />

                <Box>
                  <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 2 }}>
                    Attendance by class
                  </Typography>
                  {classStats.length ? (
                    <ClassAttendanceChart stats={classStats} />
                  ) : (
                    <Typography variant="body2" color="text.secondary">
                      No classes are configured in School Settings.
                    </Typography>
                  )}
                </Box>
              </Stack>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};

export default Attendance;
