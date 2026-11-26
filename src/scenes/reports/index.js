import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  Grid,
  InputLabel,
  LinearProgress,
  MenuItem,
  Paper,
  Select,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import AssessmentOutlinedIcon from "@mui/icons-material/AssessmentOutlined";
import CancelOutlinedIcon from "@mui/icons-material/CancelOutlined";
import CheckCircleOutlineOutlinedIcon from "@mui/icons-material/CheckCircleOutlineOutlined";
import PrintOutlinedIcon from "@mui/icons-material/PrintOutlined";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import Header from "../../components/Header";
import { AuthContext } from "../../context/AuthContext";
import { apiRequest } from "../../api";
import { useSchool } from "../../context/SchoolContext";

const isHeadteacherRole = (role) =>
  ["headteacher", "admin", "super-admin"].includes(role);
const normalized = (value) => {
  const raw = value && typeof value === "object"
    ? value._id || value.id || value.code || value.name
    : value;
  return String(raw || "").trim().toLowerCase().replace(/::(primary|secondary)$/, "");
};
const sameReference = (reference, record) => {
  const value = normalized(reference);
  return Boolean(
    value &&
      [record?.id, record?._id, record?.code, record?.name].some(
        (candidate) => normalized(candidate) === value,
      ),
  );
};
const studentIdOf = (student) =>
  normalized(student?._id || student?.id || student?.userId);
const resultStudentId = (result) =>
  normalized(result?.student?._id || result?.student?.id || result?.student);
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
        (value) => normalized(value) === normalized(result?.subject),
      ) ||
      normalized(result?.subject?._id || result?.subject?.id) ===
        normalized(subject.id || subject._id),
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
    ].some((value) => /subsidiary|general paper/i.test(normalized(value)))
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
const familyStudentIds = (user) =>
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
  ]
    .filter(Boolean)
    .map(normalized);

const Reports = ({ user: userProp }) => {
  const auth = useContext(AuthContext);
  const user = userProp || auth?.user;
  const {
    academicConfig,
    classes,
    subjects,
    schoolProfile,
    schoolType,
    teacherAssignments,
    students: scopedStudents,
  } = useSchool();
  const isHeadteacher = isHeadteacherRole(user?.role);
  const isTeacher = user?.role === "teacher";
  const isFamily = user?.role === "student" || user?.role === "parent";
  const [allStudents, setAllStudents] = useState([]);
  const [results, setResults] = useState([]);
  const [classFilter, setClassFilter] = useState("");
  const [streamFilter, setStreamFilter] = useState("");
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState(0);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [selectedReportType, setSelectedReportType] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const fetchReportData = useCallback(async () => {
    if (!user?.school_name || !user?.school_id) {
      setError("School information is unavailable; reports could not be loaded.");
      return;
    }
    setError("");
    try {
      const [studentResponse, resultResponse] = await Promise.all([
        apiRequest.get(
          `/api/admin/students/${encodeURIComponent(user.school_name)}?page=1&limit=1000`,
        ),
        apiRequest.get(`/api/admin/results/${user.school_id}`),
      ]);
      setAllStudents(
        Array.isArray(studentResponse.data?.students)
          ? studentResponse.data.students
          : [],
      );
      setResults(
        Array.isArray(resultResponse.data?.results)
          ? resultResponse.data.results
          : [],
      );
    } catch (requestError) {
      setError(
        requestError.response?.data?.error ||
          requestError.response?.data?.message ||
          "Failed to load reports.",
      );
    }
  }, [user?.school_id, user?.school_name]);

  useEffect(() => {
    fetchReportData();
  }, [fetchReportData]);

  const scopedStudentIds = useMemo(
    () => new Set(scopedStudents.map(studentIdOf).filter(Boolean)),
    [scopedStudents],
  );
  const allowedStudents = useMemo(() => {
    if (isHeadteacher) return allStudents;
    if (isTeacher) {
      return allStudents.filter((student) =>
        scopedStudentIds.has(studentIdOf(student)),
      );
    }
    if (isFamily) {
      const linkedIds = new Set([
        ...familyStudentIds(user),
        ...[user?.id, user?._id, user?.userId].filter(Boolean).map(normalized),
      ]);
      return allStudents.filter((student) => {
        const ownerIds = [
          student.userId?._id || student.userId?.id || student.userId,
          student.parentId,
          student.guardianId,
          student.parent?._id || student.parent?.id,
          student.guardian?._id || student.guardian?.id,
        ]
          .filter(Boolean)
          .map(normalized);
        return (
          linkedIds.has(studentIdOf(student)) ||
          ownerIds.some((id) => linkedIds.has(id))
        );
      });
    }
    return [];
  }, [allStudents, isHeadteacher, isTeacher, isFamily, scopedStudentIds, user]);

  const classOptions = useMemo(
    () =>
      classes.filter(
        (schoolClass) =>
          !isTeacher ||
          teacherAssignments.some((assignment) =>
            sameReference(assignment.classId, schoolClass),
          ),
      ),
    [classes, isTeacher, teacherAssignments],
  );
  const selectedClass = classOptions.find((item) => item.id === classFilter);
  const streamOptions = useMemo(() => {
    const relevantClasses = selectedClass ? [selectedClass] : classOptions;
    const streams = new Set();
    relevantClasses.forEach((schoolClass) => {
      const classAssignments = teacherAssignments.filter((assignment) =>
        sameReference(assignment.classId, schoolClass),
      );
      if (
        !isTeacher ||
        classAssignments.some((assignment) => !assignment.stream)
      ) {
        (schoolClass.streams || []).forEach((stream) => streams.add(stream));
      } else {
        classAssignments.forEach((assignment) => {
          if (assignment.stream) streams.add(assignment.stream);
        });
      }
    });
    return [...streams];
  }, [selectedClass, classOptions, isTeacher, teacherAssignments]);

  const getCurrentReport = useCallback(
    (student) =>
      (Array.isArray(student.reports) ? student.reports : []).find(
        (report) =>
          String(report.academicYear) === String(academicConfig.academicYear) &&
          termName(report.term) === termName(academicConfig.currentTerm),
      ),
    [academicConfig.academicYear, academicConfig.currentTerm],
  );

  const filteredStudents = useMemo(() => {
    const query = search.trim().toLowerCase();
    return allowedStudents.filter((student) => {
      if (isFamily && getCurrentReport(student)?.status !== "Issued") {
        return false;
      }
      const studentClass = student.classLevel || student.class || "";
      if (
        classFilter &&
        normalized(studentClass) !== normalized(selectedClass?.name)
      ) {
        return false;
      }
      if (
        streamFilter &&
        normalized(student.stream) !== normalized(streamFilter)
      ) {
        return false;
      }
      if (!query) return true;
      return [
        student.name,
        student.admissionNumber,
        studentClass,
        student.stream,
      ].some((value) => String(value || "").toLowerCase().includes(query));
    });
  }, [
    allowedStudents,
    classFilter,
    selectedClass,
    streamFilter,
    search,
    isFamily,
    getCurrentReport,
  ]);

  const visibleResults = useMemo(() => {
    const visibleStudentsById = new Map(
      allowedStudents.map((student) => [studentIdOf(student), student]),
    );
    return results.filter((result) => {
      const student = visibleStudentsById.get(resultStudentId(result));
      if (!student) return false;
      if (!isTeacher) return true;
      const studentClass = classes.find(
        (schoolClass) =>
          normalized(schoolClass.name) ===
          normalized(student.classLevel || student.class),
      );
      return teacherAssignments.some((assignment) => {
        if (!sameReference(assignment.classId, studentClass)) return false;
        if (
          assignment.stream &&
          normalized(assignment.stream) !== normalized(student.stream)
        ) {
          return false;
        }
        const assignedSubject = subjects.find((subject) =>
          sameReference(assignment.subjectId, subject),
        );
        return Boolean(
          assignedSubject &&
            (normalized(result.subject) === normalized(assignedSubject.name) ||
              normalized(result.subject) === normalized(assignedSubject.code) ||
              sameReference(result.subject, assignedSubject)),
        );
      });
    });
  }, [results, allowedStudents, isTeacher, classes, teacherAssignments, subjects]);

  const getStudentResults = useCallback(
    (student) => {
      const id = studentIdOf(student);
      const currentResults = visibleResults.filter(
        (result) =>
          resultStudentId(result) === id &&
          String(result.year) === String(academicConfig.academicYear) &&
          termName(result.term) === termName(academicConfig.currentTerm),
      );
      if (!isTeacher) return currentResults;
      const assignments = teacherAssignments.filter((assignment) =>
        sameReference(
          assignment.classId,
          classes.find((item) =>
            normalized(item.name) ===
            normalized(student.classLevel || student.class),
          ),
        ),
      );
      const allowedSubjects = assignments
        .map((assignment) =>
          subjects.find((item) => sameReference(assignment.subjectId, item)),
        )
        .filter(Boolean);
      return currentResults.filter((result) =>
        allowedSubjects.some(
          (subject) =>
            normalized(result.subject) === normalized(subject.name) ||
            normalized(result.subject) === normalized(subject.code) ||
            sameReference(result.subject, subject),
        ),
      );
    },
    [
      visibleResults,
      academicConfig.academicYear,
      academicConfig.currentTerm,
      isTeacher,
      teacherAssignments,
      classes,
      subjects,
    ],
  );

  const persistReportStatus = async (student, status) => {
    const now = new Date().toISOString();
    const existing = student.reports || [];
    const currentIndex = existing.findIndex(
      (report) =>
        String(report.academicYear) === String(academicConfig.academicYear) &&
        termName(report.term) === termName(academicConfig.currentTerm),
    );
    const currentReport = {
      ...(currentIndex >= 0 ? existing[currentIndex] : {}),
      academicYear: String(academicConfig.academicYear),
      term: termName(academicConfig.currentTerm),
      status,
      ...(status === "Issued"
        ? { issuedAt: now, cancelledAt: undefined }
        : { cancelledAt: now }),
    };
    const nextReports =
      currentIndex >= 0
        ? existing.map((report, index) =>
            index === currentIndex ? currentReport : report,
          )
        : [...existing, currentReport];
    const response = await apiRequest.put(
      `/api/admin/update-student/${student._id || student.id}`,
      { reports: nextReports },
    );
    if (!response.data?.student) {
      throw new Error(response.data?.message || "Report status was not saved.");
    }
    return response.data.student;
  };

  const runStatusUpdates = async (targetStudents, status, actionKey) => {
    if (!targetStudents.length) {
      setError("No students match the selected report scope.");
      return;
    }
    setBusy(actionKey);
    setError("");
    setNotice("");
    const settled = await Promise.allSettled(
      targetStudents.map((student) => persistReportStatus(student, status)),
    );
    const updatedById = new Map();
    let failed = 0;
    settled.forEach((result, index) => {
      if (result.status === "fulfilled") {
        updatedById.set(studentIdOf(result.value), result.value);
      } else {
        failed += 1;
      }
      if (result.status === "rejected") {
        console.error(
          `Failed to ${status.toLowerCase()} report for ${targetStudents[index].name}:`,
          result.reason,
        );
      }
    });
    if (updatedById.size) {
      setAllStudents((current) =>
        current.map(
          (student) =>
            updatedById.get(studentIdOf(student)) || student,
        ),
      );
    }
    setNotice(
      `${updatedById.size} report${updatedById.size === 1 ? "" : "s"} ${status.toLowerCase()}${failed ? `; ${failed} could not be updated` : ""}.`,
    );
    if (failed) {
      setError(
        "Some report statuses could not be saved. Check the affected students and retry.",
      );
    }
    setBusy("");
  };

  const issueAllReports = () => {
    if (!isHeadteacher) return;
    runStatusUpdates(allStudents, "Issued", "issue-all");
  };

  const cancelFilteredReports = () => {
    if (!isHeadteacher) return;
    if (!classFilter && !streamFilter) {
      setError("Select a class or stream before cancelling reports.");
      return;
    }
    const targetStudents = allStudents.filter((student) => {
      const studentClass = student.classLevel || student.class || "";
      return (
        getCurrentReport(student)?.status === "Issued" &&
        (!classFilter ||
          normalized(studentClass) === normalized(selectedClass?.name)) &&
        (!streamFilter ||
          normalized(student.stream) === normalized(streamFilter))
      );
    });
    if (!targetStudents.length) {
      setError("There are no issued reports in the selected class or stream.");
      return;
    }
    runStatusUpdates(targetStudents, "Cancelled", "cancel-filter");
  };

  const handleStudentReportToggle = (student) => {
    const current = getCurrentReport(student);
    runStatusUpdates(
      [student],
      current?.status === "Issued" ? "Cancelled" : "Issued",
      studentIdOf(student),
    );
  };

  const analytics = useMemo(() => {
    const studentsById = new Map(
      allowedStudents.map((student) => [studentIdOf(student), student]),
    );
    const activeYearResults = visibleResults.filter(
      (result) => String(result.year) === String(academicConfig.academicYear),
    );
    const termResults = activeYearResults.filter(
      (result) => termName(result.term) === termName(academicConfig.currentTerm),
    );
    const classStats = classOptions.map((schoolClass) => {
      const classResults = termResults.filter(
        (result) => {
          const student =
            studentsById.get(resultStudentId(result)) || result.student;
          return (
            normalized(studentClassName(student)) ===
            normalized(schoolClass.name)
          );
        },
      );
      const studentScores = new Map();
      classResults.forEach((result) => {
        const id = resultStudentId(result);
        if (!id) return;
        const score = Number(result.score);
        if (!Number.isFinite(score)) return;
        const scores = studentScores.get(id) || [];
        scores.push(score);
        studentScores.set(id, scores);
      });
      const averages = [...studentScores.values()].map(
        (scores) =>
          scores.reduce((sum, score) => sum + score, 0) / scores.length,
      );
      const average = averages.length
        ? averages.reduce((sum, value) => sum + value, 0) / averages.length
        : null;
      const passed = averages.filter(
        (value) => value >= Number(schoolClass.passMark ?? 50),
      ).length;
      return {
        name: schoolClass.name,
        passMark: Number(schoolClass.passMark ?? 50),
        average,
        students: averages.length,
        passRate: averages.length ? (passed / averages.length) * 100 : null,
      };
    });
    const overallStudents = new Map();
    termResults.forEach((result) => {
      const id = resultStudentId(result);
      if (!id) return;
      const score = Number(result.score);
      if (!Number.isFinite(score)) return;
      const studentEntry = overallStudents.get(id) || {
        scores: [],
        className: studentClassName(
          studentsById.get(id) || result.student,
        ),
      };
      studentEntry.scores.push(score);
      overallStudents.set(id, studentEntry);
    });
    const overallAverages = [...overallStudents.values()].map(
      ({ scores, className }) => ({
        average: scores.reduce((sum, score) => sum + score, 0) / scores.length,
        className,
      }),
    );
    const passedStudents = overallAverages.filter(
      (student) => {
        const schoolClass = classOptions.find(
          (item) => normalized(item.name) === normalized(student.className),
        );
        return student.average >= Number(schoolClass?.passMark ?? 50);
      },
    ).length;
    const terms = ["Term 1", "Term 2", "Term 3"].map((label) => {
      const scores = activeYearResults
        .filter((result) => termName(result.term) === label)
        .map((result) => Number(result.score))
        .filter(Number.isFinite);
      return {
        label,
        average: scores.length
          ? scores.reduce((sum, score) => sum + score, 0) / scores.length
          : null,
      };
    });
    const topClass = classStats
      .filter((item) => item.average !== null)
      .sort((left, right) => right.average - left.average)[0];
    return {
      classStats,
      overallAverage: overallAverages.length
        ? overallAverages.reduce((sum, student) => sum + student.average, 0) /
          overallAverages.length
        : null,
      passRate: overallAverages.length
        ? (passedStudents / overallAverages.length) * 100
        : null,
      topClass: topClass || null,
      terms,
    };
  }, [
    visibleResults,
    allowedStudents,
    academicConfig.academicYear,
    academicConfig.currentTerm,
    classOptions,
  ]);

  const selectedReportStatus = selectedStudent
    ? getCurrentReport(selectedStudent)
    : null;
  const selectedStudentResults = selectedStudent
    ? getStudentResults(selectedStudent)
    : [];
  const reportAverage = selectedStudentResults.length
    ? selectedStudentResults.reduce(
        (sum, result) => sum + Number(result.score || 0),
        0,
      ) / selectedStudentResults.length
    : null;
  const activeReportType =
    selectedReportType ||
    (isALevelStudent(selectedStudent) ? "A-Level" : "O-Level");
  const selectedStudentId = studentIdOf(selectedStudent);
  const selectedPreviousPeriod = previousPeriod(
    academicConfig.academicYear,
    academicConfig.currentTerm,
  );
  const selectedPreviousResults = selectedStudent
    ? visibleResults.filter(
        (result) =>
          resultStudentId(result) === selectedStudentId &&
          String(result.year) === selectedPreviousPeriod.year &&
          termName(result.term) === selectedPreviousPeriod.term,
      )
    : [];
  const principalResults = selectedStudentResults.filter(
    (result) => !isSubsidiaryResult(subjects, result),
  );
  const priorPrincipalResults = selectedPreviousResults.filter(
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
  const subsidiaryResults = selectedStudentResults.filter((result) =>
    isSubsidiaryResult(subjects, result),
  );
  const priorSubsidiaryResults = selectedPreviousResults.filter((result) =>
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
  const pointValues = selectedStudentResults.map((result) =>
    pointsForResult(subjects, result),
  );
  const totalPoints =
    pointValues.length && pointValues.every((value) => value !== null)
      ? pointValues.reduce((sum, value) => sum + value, 0)
      : null;
  const selectedClassRoster = selectedStudent
    ? allStudents.filter(
        (student) =>
          normalized(studentClassName(student)) ===
          normalized(studentClassName(selectedStudent)),
      )
    : [];
  const selectedClassAverages = new Map();
  const selectedRosterIds = new Set(
    selectedClassRoster.map(studentIdOf).filter(Boolean),
  );
  const selectedScores = new Map();
  visibleResults.forEach((result) => {
    if (
      String(result.year) !== String(academicConfig.academicYear) ||
      termName(result.term) !== termName(academicConfig.currentTerm)
    ) {
      return;
    }
    const id = resultStudentId(result);
    if (!selectedRosterIds.has(id)) return;
    const score = Number(result.score);
    if (!Number.isFinite(score)) return;
    const scores = selectedScores.get(id) || [];
    scores.push(score);
    selectedScores.set(id, scores);
  });
  selectedScores.forEach((scores, id) => {
    selectedClassAverages.set(
      id,
      scores.reduce((sum, score) => sum + score, 0) / scores.length,
    );
  });
  const selectedStudentAverage = selectedClassAverages.get(selectedStudentId);
  const selectedClassPosition =
    selectedStudentAverage === undefined
      ? null
      : 1 +
        [...selectedClassAverages.values()].filter(
          (value) => value > selectedStudentAverage,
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
          {delta.toFixed(unit === "passes" ? 0 : 1)} {unit} vs previous term
        </Typography>
      </Stack>
    );
  };

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Header
        title={isFamily ? "My Reports" : "Reports & Analytics"}
        subtitle={
          isFamily
            ? "View your issued academic report."
            : "Issue student reports and review school performance."
        }
      />
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {notice && <Alert severity={error ? "warning" : "success"} sx={{ mb: 2 }}>{notice}</Alert>}

      {!isFamily && (
        <Paper sx={{ mb: 2, borderRadius: 3, overflow: "hidden" }}>
          <Tabs value={tab} onChange={(_, value) => setTab(value)}>
            <Tab label="Reports" />
            <Tab label="Analytics" />
          </Tabs>
        </Paper>
      )}

      {!isFamily && tab === 1 ? (
        <Stack spacing={3}>
          <Grid container spacing={3}>
            {[
              {
                label: "Whole-school average",
                value: analytics.overallAverage,
              },
              { label: "Pass rate", value: analytics.passRate },
              {
                label: "Top-performing class",
                value: analytics.topClass
                  ? `${analytics.topClass.name} · ${analytics.topClass.average.toFixed(1)}%`
                  : null,
              },
            ].map((item) => (
              <Grid item xs={12} sm={6} md={4} key={item.label}>
                <Card sx={{ borderRadius: 3, height: "100%" }}>
                  <CardContent>
                    <Typography variant="body2" color="text.secondary">
                      {item.label}
                    </Typography>
                    <Typography variant="h5" fontWeight={800} sx={{ mt: 1 }}>
                      {item.value === null
                        ? "No results yet"
                        : typeof item.value === "number"
                          ? `${item.value.toFixed(1)}%`
                          : item.value}
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>

          <Grid container spacing={3}>
            <Grid item xs={12} md={7}>
              <Paper sx={{ p: { xs: 2, md: 3 }, borderRadius: 3, height: "100%" }}>
                <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>
                  Class-by-Class Average Performance
                </Typography>
                <Stack spacing={2}>
                  {analytics.classStats.map((item) => (
                    <Tooltip
                      key={item.name}
                      title={
                        item.average === null
                          ? "No results for this class and active term"
                          : `${item.students} students · ${item.average.toFixed(1)}% average`
                      }
                    >
                      <Box>
                        <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.6 }}>
                          <Typography variant="body2" fontWeight={600}>{item.name}</Typography>
                          <Typography variant="body2" color="text.secondary">
                            {item.average === null ? "No results" : `${item.average.toFixed(1)}%`}
                          </Typography>
                        </Stack>
                        <LinearProgress
                          variant="determinate"
                          value={item.average || 0}
                          sx={{
                            height: 10,
                            borderRadius: 99,
                            "& .MuiLinearProgress-bar": {
                              borderRadius: 99,
                              bgcolor:
                                item.average !== null &&
                                item.average >= item.passMark
                                  ? "#16a34a"
                                  : "#4f46e5",
                            },
                          }}
                        />
                      </Box>
                    </Tooltip>
                  ))}
                  {!analytics.classStats.length && (
                    <Typography color="text.secondary">No classes are configured.</Typography>
                  )}
                </Stack>
              </Paper>
            </Grid>
            <Grid item xs={12} md={5}>
              <Paper sx={{ p: { xs: 2, md: 3 }, borderRadius: 3, height: "100%" }}>
                <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>
                  Whole-School Overall Performance
                </Typography>
                <Stack spacing={2.5}>
                  <Box>
                    <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.6 }}>
                      <Typography variant="body2">Pass rate</Typography>
                      <Typography variant="body2" fontWeight={700}>
                        {analytics.passRate === null ? "—" : `${analytics.passRate.toFixed(1)}%`}
                      </Typography>
                    </Stack>
                    <LinearProgress
                      variant="determinate"
                      value={analytics.passRate || 0}
                      sx={{ height: 10, borderRadius: 99 }}
                    />
                  </Box>
                  <Divider />
                  <Typography variant="subtitle2">Term-over-term average · {academicConfig.academicYear}</Typography>
                  {analytics.terms.map((item) => (
                    <Tooltip
                      key={item.label}
                      title={item.average === null ? "No recorded results" : `${item.average.toFixed(1)}% average`}
                    >
                      <Box>
                        <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.6 }}>
                          <Typography variant="body2">{item.label}</Typography>
                          <Typography variant="body2" fontWeight={700}>
                            {item.average === null ? "No results" : `${item.average.toFixed(1)}%`}
                          </Typography>
                        </Stack>
                        <LinearProgress
                          variant="determinate"
                          value={item.average || 0}
                          sx={{ height: 8, borderRadius: 99, "& .MuiLinearProgress-bar": { borderRadius: 99 } }}
                        />
                      </Box>
                    </Tooltip>
                  ))}
                </Stack>
              </Paper>
            </Grid>
          </Grid>
        </Stack>
      ) : (
        <>
          {isHeadteacher && (
            <Stack
              direction={{ xs: "column", sm: "row" }}
              spacing={1}
              sx={{ mb: 2 }}
            >
              <Button
                variant="contained"
                startIcon={<CheckCircleOutlineOutlinedIcon />}
                onClick={issueAllReports}
                disabled={Boolean(busy) || !allStudents.length}
              >
                {busy === "issue-all" ? "Issuing…" : "Issue All Reports"}
              </Button>
              <Button
                variant="outlined"
                color="error"
                startIcon={<CancelOutlinedIcon />}
                onClick={cancelFilteredReports}
                disabled={Boolean(busy)}
              >
                {busy === "cancel-filter" ? "Cancelling…" : "Cancel Class/Stream Reports"}
              </Button>
            </Stack>
          )}

          <Card sx={{ borderRadius: 3, p: { xs: 2, md: 3 }, mb: 2 }}>
            <Grid container spacing={2} alignItems="center">
              {!isFamily && (
                <Grid item xs={12} sm={4} md={3}>
                  <FormControl fullWidth>
                    <InputLabel id="reports-class-label">Class</InputLabel>
                    <Select
                      labelId="reports-class-label"
                      label="Class"
                      value={classFilter}
                      onChange={(event) => {
                        setClassFilter(event.target.value);
                        setStreamFilter("");
                      }}
                    >
                      <MenuItem value="">All classes</MenuItem>
                      {classOptions.map((schoolClass) => (
                        <MenuItem key={schoolClass.id} value={schoolClass.id}>
                          {schoolClass.name}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
              )}
              {!isFamily && (
                <Grid item xs={12} sm={4} md={3}>
                  <FormControl fullWidth>
                    <InputLabel id="reports-stream-label">Stream</InputLabel>
                    <Select
                      labelId="reports-stream-label"
                      label="Stream"
                      value={streamFilter}
                      onChange={(event) => setStreamFilter(event.target.value)}
                    >
                      <MenuItem value="">All streams</MenuItem>
                      {streamOptions.map((stream) => (
                        <MenuItem key={stream} value={stream}>{stream}</MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
              )}
              <Grid item xs={12} sm={isFamily ? 12 : 4} md={isFamily ? 12 : 6}>
                <TextField
                  fullWidth
                  label="Search students"
                  placeholder="Search name, admission number, class, or stream"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </Grid>
            </Grid>
          </Card>

          <Card sx={{ borderRadius: 3, p: { xs: 1, md: 2 } }}>
            <TableContainer sx={{ overflowX: "auto" }}>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Student</TableCell>
                    <TableCell>Class</TableCell>
                    <TableCell>Stream</TableCell>
                    <TableCell>Report Status</TableCell>
                    <TableCell align="right">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {filteredStudents.map((student) => {
                    const report = getCurrentReport(student);
                    const issued = report?.status === "Issued";
                    const canView = isHeadteacher || isTeacher || (isFamily && issued);
                    return (
                      <TableRow key={student._id || student.id} hover>
                        <TableCell>
                          <Typography fontWeight={600}>{student.name}</Typography>
                          <Typography variant="caption" color="text.secondary">
                            {student.admissionNumber || "No admission number"}
                          </Typography>
                        </TableCell>
                        <TableCell>{student.classLevel || student.class || "—"}</TableCell>
                        <TableCell>{student.stream || "—"}</TableCell>
                        <TableCell>
                          <Chip
                            size="small"
                            label={report?.status || "Draft"}
                            color={
                              issued
                                ? "success"
                                : report?.status === "Cancelled"
                                  ? "warning"
                                  : "default"
                            }
                          />
                        </TableCell>
                        <TableCell align="right">
                          <Stack
                            direction={{ xs: "column", sm: "row" }}
                            spacing={1}
                            justifyContent="flex-end"
                          >
                            <Button
                              size="small"
                              startIcon={<VisibilityOutlinedIcon />}
                              disabled={!canView}
                              onClick={() => {
                                setSelectedReportType(
                                  isALevelStudent(student) ? "A-Level" : "O-Level",
                                );
                                setSelectedStudent(student);
                              }}
                            >
                              View
                            </Button>
                            {isHeadteacher && (
                              <Button
                                size="small"
                                variant={issued ? "outlined" : "contained"}
                                color={issued ? "error" : "primary"}
                                onClick={() => handleStudentReportToggle(student)}
                                disabled={Boolean(busy)}
                              >
                                {busy === studentIdOf(student)
                                  ? "Saving…"
                                  : issued
                                    ? "Cancel"
                                    : "Issue"}
                              </Button>
                            )}
                          </Stack>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {!filteredStudents.length && (
                    <TableRow>
                      <TableCell colSpan={5} align="center" sx={{ py: 5, color: "text.secondary" }}>
                        {isFamily
                          ? "No issued report is available for this account yet."
                          : "No students match the current filters."}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Card>
        </>
      )}

      <Dialog
        open={Boolean(selectedStudent)}
        onClose={() => setSelectedStudent(null)}
        fullWidth
        maxWidth="md"
      >
        {selectedStudent && (
          <>
            <DialogTitle className="report-preview-toolbar">
              <Stack direction="row" justifyContent="space-between" alignItems="center">
                <Box>
                  <Typography variant="h6" fontWeight={800}>
                    {selectedStudent.name} · Academic Report
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Academic Report · {academicConfig.academicYear} · {academicConfig.currentTerm}
                  </Typography>
                </Box>
                <Stack direction="row" spacing={1} alignItems="center">
                  <Chip
                    size="small"
                    label={selectedReportStatus?.status || "Draft"}
                    color={selectedReportStatus?.status === "Issued" ? "success" : "default"}
                  />
                  <FormControl size="small" sx={{ minWidth: 150 }}>
                    <InputLabel id="preview-report-type-label">Report type</InputLabel>
                    <Select
                      labelId="preview-report-type-label"
                      label="Report type"
                      value={activeReportType}
                      onChange={(event) => setSelectedReportType(event.target.value)}
                    >
                      <MenuItem value="O-Level">O-Level / Standard</MenuItem>
                      <MenuItem value="A-Level">A-Level</MenuItem>
                    </Select>
                  </FormControl>
                </Stack>
              </Stack>
            </DialogTitle>
            <DialogContent dividers>
              <style>
                {`@media print {
                  body * { visibility: hidden !important; }
                  #printable-report-card, #printable-report-card * { visibility: visible !important; }
                  #printable-report-card { position: fixed; inset: 0; width: 100%; padding: 24px; }
                  .report-preview-toolbar, .MuiBackdrop-root { display: none !important; }
                  .MuiDialog-paper { box-shadow: none !important; overflow: visible !important; }
                }`}
              </style>
              <Box id="printable-report-card">
                <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, mb: 2 }}>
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
                          src={selectedStudent.photo || undefined}
                          alt={selectedStudent.name || "Student photo"}
                          sx={{ width: 68, height: 68 }}
                        />
                        <Box>
                          <Typography fontWeight={800}>{selectedStudent.name}</Typography>
                          <Typography variant="caption" color="text.secondary">
                            Adm. No: {selectedStudent.admissionNumber || "—"}
                          </Typography>
                        </Box>
                      </Stack>
                    </Grid>
                    <Grid item xs={12}><Divider /></Grid>
                    <Grid item xs={6} sm={4}>
                      <Typography variant="caption" color="text.secondary">Class / Stream</Typography>
                      <Typography fontWeight={700}>
                        {studentClassName(selectedStudent) || "—"} / {selectedStudent.stream || "—"}
                      </Typography>
                    </Grid>
                    {schoolType === "secondary" && (
                      <Grid item xs={6} sm={4}>
                        <Typography variant="caption" color="text.secondary">Subject Combination</Typography>
                        <Typography fontWeight={700}>{selectedStudent.combination || "—"}</Typography>
                      </Grid>
                    )}
                    <Grid item xs={6} sm={4}>
                      <Typography variant="caption" color="text.secondary">Reporting Period</Typography>
                      <Typography fontWeight={700}>
                        {academicConfig.currentTerm} · {academicConfig.academicYear}
                      </Typography>
                    </Grid>
                  </Grid>
                </Paper>
                {activeReportType === "A-Level" ? (
                  <Grid container spacing={2} sx={{ mb: 2 }}>
                    <Grid item xs={12} md={4}>
                      <Paper variant="outlined" sx={{ p: 2, height: "100%" }}>
                        <Typography variant="body2" color="text.secondary">Principal Subjects Progress</Typography>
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
                        <Typography variant="body2" color="text.secondary">Subsidiary Passes Progress</Typography>
                        <Typography variant="h5" fontWeight={800} sx={{ my: 1 }}>
                          {!subsidiarySubjectsConfigured
                            ? "—"
                            : `${subsidiaryPasses} ${subsidiaryPasses === 1 ? "pass" : "passes"}`}
                        </Typography>
                        {subsidiarySubjectsConfigured
                          ? renderTrend(
                              selectedPreviousResults.length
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
                        selectedClassPosition === null
                          ? "Class position unavailable"
                          : `Position: ${selectedClassPosition} out of ${selectedClassRoster.length}`
                      }
                    />
                  </Paper>
                )}
                <TableContainer component={Paper} variant="outlined">
                  <Table>
                    <TableHead>
                      <TableRow>
                        <TableCell>Subject Name</TableCell>
                        <TableCell>{activeReportType === "A-Level" ? "Score" : "Marks / Score"}</TableCell>
                        <TableCell>Grade</TableCell>
                        <TableCell>Subject Teacher Remark</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {selectedStudentResults.map((result) => {
                        const { grade, remark } = gradeForResult(subjects, result);
                        return (
                          <TableRow key={result._id || `${result.subject}-${result.score}`}>
                            <TableCell>
                              {subjectRecordFor(subjects, result)?.name ||
                                (typeof result.subject === "string" ? result.subject : "—")}
                            </TableCell>
                            <TableCell>{result.score}%</TableCell>
                            <TableCell>{grade}</TableCell>
                            <TableCell>{remark}</TableCell>
                          </TableRow>
                        );
                      })}
                      {!selectedStudentResults.length && (
                        <TableRow>
                          <TableCell colSpan={4} align="center" sx={{ py: 4, color: "text.secondary" }}>
                            No results are recorded for this reporting period.
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </TableContainer>
                <Stack
                  direction="row"
                  justifyContent="flex-end"
                  sx={{ mt: 2 }}
                >
                  <Chip
                    icon={<AssessmentOutlinedIcon />}
                    label={
                      reportAverage === null
                        ? "Average: —"
                        : `Average: ${reportAverage.toFixed(1)}%`
                    }
                    color="primary"
                    variant="outlined"
                  />
                </Stack>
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
              </Box>
            </DialogContent>
            <DialogActions className="report-preview-toolbar" sx={{ p: 2 }}>
              <Button onClick={() => setSelectedStudent(null)}>Close</Button>
              <Button
                variant="contained"
                startIcon={<PrintOutlinedIcon />}
                onClick={() => window.print()}
              >
                Print Report
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </Box>
  );
};

export default Reports;
