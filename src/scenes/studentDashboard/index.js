// student dashboard to display results and graphs and attendance
import {
  Box,
  Chip,
  Divider,
  Typography,
  Grid,
  Card,
  CardContent,
  LinearProgress,
} from "@mui/material";
import { useState, useEffect } from "react";
// import { apiRequest } from "../../api";
import Header from "../../components/Header";

const StudentDashboard = () => {
  // Mock data - in real app, fetch from API
  const [attendanceData, setAttendanceData] = useState([
    { month: "Jan", attendance: 95 },
    { month: "Feb", attendance: 92 },
    { month: "Mar", attendance: 98 },
    { month: "Apr", attendance: 96 },
    { month: "May", attendance: 94 },
  ]);

  const [resultsData, setResultsData] = useState([
    { subject: "Math", grade: "A", score: 85 },
    { subject: "English", grade: "B+", score: 78 },
    { subject: "Science", grade: "A-", score: 82 },
    { subject: "History", grade: "B", score: 75 },
    { subject: "Art", grade: "A", score: 88 },
  ]);

  const [performanceData, setPerformanceData] = useState([
    {
      id: "Performance",
      data: [
        { x: "Term 1", y: 75 },
        { x: "Term 2", y: 82 },
        { x: "Term 3", y: 78 },
      ],
    },
  ]);

  const [attendancePieData, setAttendancePieData] = useState([
    { id: "Present", value: 95, color: "#4cceac" },
    { id: "Absent", value: 5, color: "#db4f4a" },
  ]);

  // Fetch real data if needed
  useEffect(() => {
    setAttendanceData([
      { month: "Jan", attendance: 95 },
      { month: "Feb", attendance: 92 },
      { month: "Mar", attendance: 98 },
      { month: "Apr", attendance: 96 },
      { month: "May", attendance: 94 },
    ]);

    setResultsData([
      { subject: "Math", grade: "A", score: 85 },
      { subject: "English", grade: "B+", score: 78 },
      { subject: "Science", grade: "A-", score: 82 },
      { subject: "History", grade: "B", score: 75 },
      { subject: "Art", grade: "A", score: 88 },
    ]);

    setPerformanceData([
      {
        id: "Performance",
        data: [
          { x: "Term 1", y: 75 },
          { x: "Term 2", y: 82 },
          { x: "Term 3", y: 78 },
        ],
      },
    ]);

    setAttendancePieData([
      { id: "Present", value: 95, color: "#4cceac" },
      { id: "Absent", value: 5, color: "#db4f4a" },
    ]);

    // Example: fetch attendance
    // apiRequest.get('/student/attendance').then(res => setAttendanceData(res.data));
  }, []);

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Header
        title="Student Dashboard"
        subtitle="Your attendance, academic progress, and recent grades at a glance."
      />

      <Grid container spacing={3}>
        {/* Attendance Overview */}
        <Grid item xs={12} md={6}>
          <Card sx={{ borderRadius: 3, height: "100%" }}>
            <CardContent sx={{ p: { xs: 2, md: 3 } }}>
              <Typography variant="h6" mb={2} sx={{ fontWeight: 700, color: "#0f172a" }}>
                Attendance Overview
              </Typography>
              <Box sx={{ display: "flex", alignItems: "center", gap: 2, mb: 2 }}>
                <Typography variant="h3" sx={{ fontWeight: 800, color: "#0f172a" }}>
                  {attendancePieData.find((item) => item.id === "Present")?.value || 0}%
                </Typography>
                <Chip label="Present" size="small" sx={{ bgcolor: "#dcfce7", color: "#166534" }} />
                <Chip label={`${attendancePieData.find((item) => item.id === "Absent")?.value || 0}% absent`} size="small" sx={{ bgcolor: "#fee2e2", color: "#991b1b" }} />
              </Box>
              <LinearProgress
                variant="determinate"
                value={attendancePieData.find((item) => item.id === "Present")?.value || 0}
                sx={{
                  height: 12,
                  borderRadius: 999,
                  bgcolor: "#fee2e2",
                  "& .MuiLinearProgress-bar": { bgcolor: "#16a34a", borderRadius: 999 },
                }}
              />
              <Typography variant="body2" sx={{ mt: 1, color: "#64748b" }}>
                Attendance rate this term
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        {/* Performance Trend */}
        <Grid item xs={12} md={6}>
          <Card sx={{ borderRadius: 3, height: "100%" }}>
            <CardContent sx={{ p: { xs: 2, md: 3 } }}>
              <Typography variant="h6" mb={2} sx={{ fontWeight: 700, color: "#0f172a" }}>
                Performance Trend
              </Typography>
              {(performanceData[0]?.data || []).map((term) => (
                <Box key={term.x} sx={{ mb: 2 }}>
                  <Box sx={{ display: "flex", justifyContent: "space-between", mb: 0.75 }}>
                    <Typography variant="body2" sx={{ color: "#64748b" }}>{term.x}</Typography>
                    <Typography variant="body2" sx={{ fontWeight: 700, color: "#334155" }}>{term.y}%</Typography>
                  </Box>
                  <LinearProgress
                    variant="determinate"
                    value={term.y}
                    sx={{ height: 9, borderRadius: 999, bgcolor: "#e2e8f0", "& .MuiLinearProgress-bar": { bgcolor: "#4f46e5", borderRadius: 999 } }}
                  />
                </Box>
              ))}
            </CardContent>
          </Card>
        </Grid>

        {/* Subject Results */}
        <Grid item xs={12}>
          <Card sx={{ borderRadius: 3 }}>
            <CardContent sx={{ p: { xs: 2, md: 3 } }}>
              <Typography variant="h6" mb={2} sx={{ fontWeight: 700, color: "#0f172a" }}>
                Subject Results
              </Typography>
              <Grid container spacing={2}>
                {resultsData.map((item) => (
                  <Grid item xs={12} sm={6} md={4} key={item.subject}>
                    <Box sx={{ p: 2, bgcolor: "#f8fafc", borderRadius: 2 }}>
                      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 1 }}>
                        <Typography sx={{ fontWeight: 700, color: "#334155" }}>{item.subject}</Typography>
                        <Chip
                          size="small"
                          label={item.grade}
                          sx={{
                            bgcolor: item.grade.startsWith("A") ? "#dcfce7" : item.grade.startsWith("B") ? "#eef2ff" : "#fef3c7",
                            color: item.grade.startsWith("A") ? "#166534" : item.grade.startsWith("B") ? "#4338ca" : "#92400e",
                            fontWeight: 700,
                          }}
                        />
                      </Box>
                      <LinearProgress
                        variant="determinate"
                        value={item.score}
                        sx={{ height: 8, borderRadius: 999, bgcolor: "#e2e8f0", "& .MuiLinearProgress-bar": { bgcolor: "#4f46e5", borderRadius: 999 } }}
                      />
                      <Typography variant="caption" sx={{ display: "block", mt: 0.75, color: "#64748b" }}>{item.score}%</Typography>
                    </Box>
                  </Grid>
                ))}
              </Grid>
            </CardContent>
          </Card>
        </Grid>

        {/* Attendance Details */}
        <Grid item xs={12} md={6}>
          <Card sx={{ borderRadius: 3, height: "100%" }}>
            <CardContent sx={{ p: { xs: 2, md: 3 } }}>
              <Typography variant="h6" mb={2} sx={{ fontWeight: 700, color: "#0f172a" }}>
                Monthly Attendance
              </Typography>
              <Box>
                {attendanceData.map((item, index) => (
                  <Box key={item.month} sx={{ mb: 1.5 }}>
                    <Box display="flex" justifyContent="space-between" mb={0.75}>
                      <Typography sx={{ color: "#64748b" }}>{item.month}</Typography>
                      <Typography sx={{ color: "#166534", fontWeight: 700 }}>{item.attendance}%</Typography>
                    </Box>
                    <LinearProgress variant="determinate" value={item.attendance} sx={{ height: 7, borderRadius: 999, bgcolor: "#e2e8f0", "& .MuiLinearProgress-bar": { bgcolor: index === 4 ? "#16a34a" : "#0ea5e9", borderRadius: 999 } }} />
                  </Box>
                ))}
              </Box>
            </CardContent>
          </Card>
        </Grid>

        {/* Recent Results */}
        <Grid item xs={12} md={6}>
          <Card sx={{ borderRadius: 3, height: "100%" }}>
            <CardContent sx={{ p: { xs: 2, md: 3 } }}>
              <Typography variant="h6" mb={2} sx={{ fontWeight: 700, color: "#0f172a" }}>
                Recent Grades
              </Typography>
              <Box>
                {resultsData.map((item, index) => (
                  <Box key={item.subject}>
                    {index > 0 && <Divider sx={{ my: 1 }} />}
                    <Box display="flex" justifyContent="space-between" alignItems="center" py={0.5}>
                      <Typography sx={{ color: "#334155" }}>{item.subject}</Typography>
                      <Chip
                        size="small"
                        label={`${item.grade} · ${item.score}%`}
                        sx={{
                          bgcolor: item.grade.startsWith("A") ? "#dcfce7" : item.grade.startsWith("B") ? "#eef2ff" : "#fef3c7",
                          color: item.grade.startsWith("A") ? "#166534" : item.grade.startsWith("B") ? "#4338ca" : "#92400e",
                          fontWeight: 700,
                        }}
                      />
                    </Box>
                  </Box>
                ))}
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};

export default StudentDashboard;
