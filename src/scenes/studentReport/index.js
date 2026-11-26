import { useContext, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Avatar,
  Box,
  Card,
  Chip,
  Divider,
  FormControl,
  Grid,
  InputLabel,
  LinearProgress,
  MenuItem,
  Paper,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import Header from "../../components/Header";
import { apiRequest } from "../../api";
import { AuthContext } from "../../context/AuthContext";
import { useSchool } from "../../context/SchoolContext";

const normalize = (value) =>
  String(
    value && typeof value === "object"
      ? value._id || value.id || value.code || value.name
      : value || "",
  )
    .trim()
    .toLowerCase();
const termName = (term) => {
  const value = String(term || "").toLowerCase();
  if (value === "first" || value === "term 1") return "Term 1";
  if (value === "second" || value === "term 2") return "Term 2";
  if (value === "third" || value === "term 3") return "Term 3";
  return value;
};
const studentClassName = (student) => student?.classLevel || student?.class || "";
const isALevelStudent = (student) =>
  /^s\s*\.?\s*[56]\b/i.test(studentClassName(student)) ||
  /\bsenior\s*[56]\b/i.test(studentClassName(student));
const previousPeriod = (year, term) => {
  const currentTerm = termName(term);
  if (currentTerm === "Term 2") return { year: String(year), term: "Term 1" };
  if (currentTerm === "Term 3") return { year: String(year), term: "Term 2" };
  return { year: String(Number(year) - 1), term: "Term 3" };
};
const subjectRecordFor = (subjects, result) =>
  subjects.find(
    (subject) =>
      [subject.name, subject.code, subject.id, subject._id].some(
        (value) => normalize(value) === normalize(result?.subject),
      ) ||
      normalize(result?.subject?._id || result?.subject?.id) ===
        normalize(subject.id || subject._id),
  );
const gradeForResult = (subjects, result) => {
  const subject = subjectRecordFor(subjects, result);
  const scale = Array.isArray(subject?.gradingScale) ? subject.gradingScale : [];
  const score = Number(result?.score);
  const range = scale.find(
    (item) => score >= Number(item.min) && score <= Number(item.max),
  );
  return {
    subject,
    range,
    grade: range?.grade || result?.grade || "—",
    remark: range?.remark || result?.remark || "—",
  };
};
const isSubsidiaryResult = (subjects, result) => {
  const subject = subjectRecordFor(subjects, result);
  return (
    result?.isSubsidiary === true ||
    [
      result?.subjectType,
      result?.category,
      result?.type,
      subject?.subjectType,
      subject?.category,
      subject?.type,
      subject?.name,
      result?.subject,
    ].some((value) => /subsidiary|general paper/i.test(normalize(value)))
  );
};
const passedSubject = (subjects, result) => {
  const { grade, remark } = gradeForResult(subjects, result);
  if (/^(f\d*|u)$/i.test(String(grade || "")) || /fail/i.test(remark)) return false;
  return Number(result?.score) >= 50;
};
const pointsForResult = (subjects, result) => {
  const { range, grade } = gradeForResult(subjects, result);
  const configuredPoints = result?.points ?? result?.gradePoints ?? range?.points;
  if (configuredPoints !== undefined && configuredPoints !== null && configuredPoints !== "") {
    const points = Number(configuredPoints);
    return Number.isFinite(points) ? points : null;
  }
  const standardPoints = { A: 6, B: 5, C: 4, D: 3, E: 2, O: 1, F: 0 };
  return Object.prototype.hasOwnProperty.call(standardPoints, String(grade).toUpperCase())
    ? standardPoints[String(grade).toUpperCase()]
    : null;
};
const linkedStudentIds = (user) =>
  [
    user?.studentId,
    user?.childId,
    ...(Array.isArray(user?.studentIds) ? user.studentIds : []),
    ...(Array.isArray(user?.childIds) ? user.childIds : []),
    ...(Array.isArray(user?.children)
      ? user.children.map((child) =>
          typeof child === "object" ? child._id || child.id : child,
        )
      : []),
    user?.id,
    user?._id,
    user?.userId,
  ]
    .filter(Boolean)
    .map(normalize);

const StudentReport = () => {
  const { user } = useContext(AuthContext);
  const {
    academicConfig,
    subjects,
    schoolProfile,
    schoolType,
  } = useSchool();
  const [schoolStudents, setSchoolStudents] = useState([]);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedReportType, setSelectedReportType] = useState("");

  useEffect(() => {
    if (!user?.school_name || !user?.school_id) {
      setError("School information is unavailable; your report could not be loaded.");
      setLoading(false);
      return undefined;
    }
    let active = true;
    setLoading(true);
    Promise.all([
      apiRequest.get(
        `/api/admin/students/${encodeURIComponent(user.school_name)}?page=1&limit=1000`,
      ),
      apiRequest.get(`/api/admin/results/${user.school_id}`),
    ])
      .then(([studentResponse, resultResponse]) => {
        if (!active) return;
        setSchoolStudents(
          Array.isArray(studentResponse.data?.students)
            ? studentResponse.data.students
            : [],
        );
        setResults(
          Array.isArray(resultResponse.data?.results)
            ? resultResponse.data.results
            : [],
        );
      })
      .catch((requestError) => {
        if (!active) return;
        setError(
          requestError.response?.data?.error ||
            requestError.response?.data?.message ||
            "Your academic report could not be loaded.",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user?.school_id, user?.school_name]);

  const ownStudent = useMemo(() => {
    const identifiers = new Set(linkedStudentIds(user));
    return schoolStudents.find((student) => {
      const studentId = normalize(student._id || student.id);
      const ownerId = normalize(student.userId?._id || student.userId);
      const familyIds = [
        student.parentId,
        student.guardianId,
        student.parent?._id,
        student.parent?.id,
        student.guardian?._id,
        student.guardian?.id,
      ]
        .map(normalize)
        .filter(Boolean);
      return (
        identifiers.has(studentId) ||
        identifiers.has(ownerId) ||
        familyIds.some((id) => identifiers.has(id))
      );
    });
  }, [schoolStudents, user]);

  const issuedReport = useMemo(
    () =>
      ownStudent?.reports?.find(
        (report) =>
          String(report.academicYear) === String(academicConfig.academicYear) &&
          termName(report.term) === termName(academicConfig.currentTerm),
      ),
    [ownStudent, academicConfig.academicYear, academicConfig.currentTerm],
  );
  const reportResults = useMemo(() => {
    if (!ownStudent || issuedReport?.status !== "Issued") return [];
    const ownId = normalize(ownStudent._id || ownStudent.id);
    return results
      .filter(
        (result) =>
          normalize(result.student?._id || result.student?.id || result.student) ===
            ownId &&
          String(result.year) === String(academicConfig.academicYear) &&
          termName(result.term) === termName(academicConfig.currentTerm),
      );
  }, [
    ownStudent,
    issuedReport,
    results,
    academicConfig.academicYear,
    academicConfig.currentTerm,
  ]);
  const className = studentClassName(ownStudent);
  const reportType =
    selectedReportType || (isALevelStudent(ownStudent) ? "A-Level" : "O-Level");
  const currentYear = String(academicConfig.academicYear);
  const currentTerm = termName(academicConfig.currentTerm);
  const priorPeriod = previousPeriod(currentYear, currentTerm);
  const ownId = normalize(ownStudent?._id || ownStudent?.id);
  const studentIdForResult = (result) =>
    normalize(result?.student?._id || result?.student?.id || result?.student);
  const previousResults = ownStudent
    ? results.filter(
        (result) =>
          studentIdForResult(result) === ownId &&
          String(result.year) === priorPeriod.year &&
          termName(result.term) === priorPeriod.term,
      )
    : [];
  const gradedResults = reportResults.map((result) => ({
    ...result,
    ...gradeForResult(subjects, result),
  }));
  const average = reportResults.length
    ? reportResults.reduce((sum, result) => sum + Number(result.score || 0), 0) /
      reportResults.length
    : null;
  const principalResults = reportResults.filter(
    (result) => !isSubsidiaryResult(subjects, result),
  );
  const priorPrincipalResults = previousResults.filter(
    (result) => !isSubsidiaryResult(subjects, result),
  );
  const principalAverage = principalResults.length
    ? principalResults.reduce((sum, result) => sum + Number(result.score || 0), 0) /
      principalResults.length
    : null;
  const priorPrincipalAverage = priorPrincipalResults.length
    ? priorPrincipalResults.reduce(
        (sum, result) => sum + Number(result.score || 0),
        0,
      ) / priorPrincipalResults.length
    : null;
  const subsidiaryResults = reportResults.filter((result) =>
    isSubsidiaryResult(subjects, result),
  );
  const priorSubsidiaryResults = previousResults.filter((result) =>
    isSubsidiaryResult(subjects, result),
  );
  const subsidiaryPasses = subsidiaryResults.filter((result) =>
    passedSubject(subjects, result),
  ).length;
  const priorSubsidiaryPasses = priorSubsidiaryResults.filter((result) =>
    passedSubject(subjects, result),
  ).length;
  const subsidiarySubjectsConfigured =
    subsidiaryResults.length > 0 || priorSubsidiaryResults.length > 0;
  const pointValues = gradedResults.map((result) =>
    pointsForResult(subjects, result),
  );
  const totalPoints =
    pointValues.length && pointValues.every((points) => points !== null)
      ? pointValues.reduce((sum, points) => sum + points, 0)
      : null;

  const classRoster = schoolStudents.filter(
    (student) => normalize(studentClassName(student)) === normalize(className),
  );
  const rosterById = new Map(
    schoolStudents.map((student) => [
      normalize(student._id || student.id),
      student,
    ]),
  );
  const classScores = new Map();
  results.forEach((result) => {
    if (
      String(result.year) !== currentYear ||
      termName(result.term) !== currentTerm
    ) {
      return;
    }
    const id = studentIdForResult(result);
    const student = rosterById.get(id);
    const score = Number(result.score);
    if (
      !student ||
      normalize(studentClassName(student)) !== normalize(className) ||
      !Number.isFinite(score)
    ) {
      return;
    }
    const scores = classScores.get(id) || [];
    scores.push(score);
    classScores.set(id, scores);
  });
  const ownClassAverage = classScores.has(ownId)
    ? classScores.get(ownId).reduce((sum, score) => sum + score, 0) /
      classScores.get(ownId).length
    : null;
  const classPosition =
    ownClassAverage === null
      ? null
      : 1 +
        [...classScores.values()].filter(
          (scores) =>
            scores.reduce((sum, score) => sum + score, 0) / scores.length >
            ownClassAverage,
        ).length;

  const renderTrend = (delta, unit) => {
    if (delta === null || !Number.isFinite(delta)) {
      return <Typography variant="caption" color="text.secondary">No previous-term comparison</Typography>;
    }
    const increased = delta >= 0;
    const TrendIcon = increased ? TrendingUpIcon : TrendingDownIcon;
    return (
      <Stack direction="row" spacing={0.5} alignItems="center">
        <TrendIcon color={increased ? "success" : "error"} fontSize="small" />
        <Typography
          variant="caption"
          color={increased ? "success.main" : "error.main"}
          fontWeight={700}
        >
          {increased ? "+" : ""}
          {delta.toFixed(unit === "points" ? 0 : 1)} {unit} vs previous term
        </Typography>
      </Stack>
    );
  };

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Header
        title="My Academic Report"
        subtitle="Review your issued grades and academic progress."
      />
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {loading && <LinearProgress sx={{ mb: 2, borderRadius: 99 }} />}
      {!loading && !error && !ownStudent && (
        <Alert severity="info" sx={{ mb: 2 }}>
          No student record is linked to this account. Contact the school office for assistance.
        </Alert>
      )}
      {!loading && ownStudent && issuedReport?.status !== "Issued" && (
        <Alert severity="info" sx={{ mb: 2 }}>
          Your report for {academicConfig.academicYear} · {academicConfig.currentTerm} has not been issued yet.
        </Alert>
      )}

      {ownStudent && issuedReport?.status === "Issued" && (
        <Card sx={{ borderRadius: 3, p: { xs: 2, md: 3 } }}>
          <Stack
            direction={{ xs: "column", sm: "row" }}
            justifyContent="space-between"
            alignItems={{ xs: "stretch", sm: "center" }}
            spacing={2}
            sx={{ mb: 2 }}
          >
            <Box>
              <Typography variant="h5" fontWeight={800}>Academic Report Card</Typography>
              <Typography variant="body2" color="text.secondary">
                {currentYear} · {currentTerm}
              </Typography>
            </Box>
            <Stack direction="row" spacing={1} alignItems="center">
              <Chip label="Issued" color="success" />
              <FormControl size="small" sx={{ minWidth: 150 }}>
                <InputLabel id="report-type-label">Report type</InputLabel>
                <Select
                  labelId="report-type-label"
                  label="Report type"
                  value={reportType}
                  onChange={(event) => setSelectedReportType(event.target.value)}
                >
                  <MenuItem value="O-Level">O-Level / Standard</MenuItem>
                  <MenuItem value="A-Level">A-Level</MenuItem>
                </Select>
              </FormControl>
            </Stack>
          </Stack>

          <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 }, mb: 2 }}>
            <Grid container spacing={2} alignItems="center">
              <Grid item xs={12} md={2} sx={{ textAlign: { xs: "center", md: "left" } }}>
                <Avatar
                  variant="rounded"
                  src={schoolProfile.logo || undefined}
                  alt={schoolProfile.name || "School logo"}
                  sx={{ width: 76, height: 76, mx: { xs: "auto", md: 0 }, bgcolor: "primary.main" }}
                >
                  {String(schoolProfile.name || "S").charAt(0).toUpperCase()}
                </Avatar>
              </Grid>
              <Grid item xs={12} md={7} sx={{ textAlign: { xs: "center", md: "left" } }}>
                <Typography variant="h5" fontWeight={800}>
                  {schoolProfile.name || "School"}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {schoolProfile.address || "School address"}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Email: {schoolProfile.email || "—"} · Tel: {schoolProfile.tel || schoolProfile.phone || "—"}
                </Typography>
              </Grid>
              <Grid item xs={12} md={3}>
                <Stack direction="row" spacing={1.5} alignItems="center" justifyContent={{ xs: "center", md: "flex-end" }}>
                  <Avatar
                    src={ownStudent.photo || undefined}
                    alt={ownStudent.name || "Student photo"}
                    sx={{ width: 68, height: 68 }}
                  />
                  <Box>
                    <Typography fontWeight={800}>{ownStudent.name || "—"}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      Adm. No: {ownStudent.admissionNumber || "—"}
                    </Typography>
                  </Box>
                </Stack>
              </Grid>
              <Grid item xs={12}>
                <Divider />
              </Grid>
              <Grid item xs={6} sm={4}>
                <Typography variant="caption" color="text.secondary">Class / Stream</Typography>
                <Typography fontWeight={700}>
                  {className || "—"} / {ownStudent.stream || "—"}
                </Typography>
              </Grid>
              {schoolType === "secondary" && (
                <Grid item xs={6} sm={4}>
                  <Typography variant="caption" color="text.secondary">Subject Combination</Typography>
                  <Typography fontWeight={700}>{ownStudent.combination || "—"}</Typography>
                </Grid>
              )}
              <Grid item xs={6} sm={4}>
                <Typography variant="caption" color="text.secondary">Reporting Period</Typography>
                <Typography fontWeight={700}>{currentTerm} · {currentYear}</Typography>
              </Grid>
            </Grid>
          </Paper>

          {reportType === "A-Level" ? (
            <Grid container spacing={2} sx={{ mb: 2 }}>
              <Grid item xs={12} md={4}>
                <Paper variant="outlined" sx={{ p: 2, height: "100%" }}>
                  <Typography variant="body2" color="text.secondary">
                    Principal Subjects Progress
                  </Typography>
                  <Typography variant="h5" fontWeight={800} sx={{ my: 1 }}>
                    {principalAverage === null ? "—" : `${principalAverage.toFixed(1)}%`}
                  </Typography>
                  {renderTrend(
                    principalAverage === null || priorPrincipalAverage === null
                      ? null
                      : principalAverage - priorPrincipalAverage,
                    "pts",
                  )}
                </Paper>
              </Grid>
              <Grid item xs={12} md={4}>
                <Paper variant="outlined" sx={{ p: 2, height: "100%" }}>
                  <Typography variant="body2" color="text.secondary">
                    Subsidiary Passes Progress
                  </Typography>
                  <Typography variant="h5" fontWeight={800} sx={{ my: 1 }}>
                    {!subsidiarySubjectsConfigured
                      ? "—"
                      : `${subsidiaryPasses} ${subsidiaryPasses === 1 ? "pass" : "passes"}`}
                  </Typography>
                  {subsidiarySubjectsConfigured
                    ? renderTrend(
                        priorSubsidiaryResults.length
                          ? subsidiaryPasses - priorSubsidiaryPasses
                          : null,
                        "passes",
                      )
                    : <Typography variant="caption" color="text.secondary">No subsidiary subject results configured</Typography>}
                </Paper>
              </Grid>
              <Grid item xs={12} md={4}>
                <Paper variant="outlined" sx={{ p: 2, height: "100%" }}>
                  <Typography variant="body2" color="text.secondary">Total Points Scored</Typography>
                  <Typography variant="h4" fontWeight={900} sx={{ my: 1 }}>
                    {totalPoints === null ? "—" : totalPoints}
                  </Typography>
                  {totalPoints === null && (
                    <Typography variant="caption" color="text.secondary">
                      Add grade points to the subject grading scale.
                    </Typography>
                  )}
                </Paper>
              </Grid>
            </Grid>
          ) : (
            <Paper variant="outlined" sx={{ display: "inline-flex", p: 1.5, mb: 2 }}>
              <Chip
                color="primary"
                label={
                  classPosition === null
                    ? "Class position unavailable"
                    : `Position: ${classPosition} out of ${classRoster.length}`
                }
              />
            </Paper>
          )}

          <TableContainer component={Paper} variant="outlined">
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Subject Name</TableCell>
                  <TableCell>{reportType === "A-Level" ? "Score" : "Marks / Score"}</TableCell>
                  <TableCell>Grade</TableCell>
                  <TableCell>
                    Subject Teacher Remark
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {gradedResults.map((result) => (
                  <TableRow key={result._id || `${result.subject}-${result.score}`}>
                    <TableCell>
                      {subjectRecordFor(subjects, result)?.name ||
                        (typeof result.subject === "string" ? result.subject : "—")}
                    </TableCell>
                    <TableCell>{result.score}%</TableCell>
                    <TableCell>
                      <Chip size="small" label={result.grade} color="primary" variant="outlined" />
                    </TableCell>
                    <TableCell>{result.remark}</TableCell>
                  </TableRow>
                ))}
                {!gradedResults.length && (
                  <TableRow>
                    <TableCell colSpan={4} align="center" sx={{ py: 4, color: "text.secondary" }}>
                      No results were recorded for this reporting period.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>

          <Paper variant="outlined" sx={{ mt: 3, p: { xs: 2, md: 3 } }}>
            <Grid container spacing={2} alignItems="flex-end">
              <Grid item xs={12} sm={4}>
                <Typography variant="caption" color="text.secondary">Active Academic Year</Typography>
                <Typography fontWeight={700}>{academicConfig.academicYear}</Typography>
              </Grid>
              <Grid item xs={12} sm={4}>
                <Typography variant="caption" color="text.secondary">Headteacher</Typography>
                <Typography fontWeight={700}>
                  {schoolProfile.headteacherName || schoolProfile.headteacher?.name || "Headteacher"}
                </Typography>
              </Grid>
              <Grid item xs={12} sm={4}>
                {schoolProfile.headteacherSignature ? (
                  <Box
                    component="img"
                    src={schoolProfile.headteacherSignature}
                    alt="Headteacher signature"
                    sx={{ maxWidth: "100%", height: 48, objectFit: "contain" }}
                  />
                ) : (
                  <Box sx={{ borderBottom: "1px solid", borderColor: "text.primary", height: 40 }} />
                )}
                <Typography variant="caption" color="text.secondary">Headteacher&apos;s Signature</Typography>
              </Grid>
            </Grid>
          </Paper>
          {average !== null && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 2, textAlign: "right" }}>
              Overall average: {average.toFixed(1)}%
            </Typography>
          )}
        </Card>
      )}
    </Box>
  );
};

export default StudentReport;
