import { useCallback, useEffect, useMemo, useState } from "react";
import { apiRequest } from "../api";
import { useSchool } from "../context/SchoolContext";

const EMPTY_ARRAY = [];

const getLocalDate = () => {
  const date = new Date();
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60 * 1000)
    .toISOString()
    .slice(0, 10);
};

const normalizeId = (value) => {
  const id =
    value && typeof value === "object"
      ? value._id || value.id || value.userId
      : value;
  return String(id || "").trim();
};

const getStudentClass = (student) => student?.classLevel || student?.class || "";

const useAttendance = (user) => {
  const {
    classes: schoolClasses,
    students: schoolStudents,
    academicConfig,
  } = useSchool();
  const safeSchoolClasses = Array.isArray(schoolClasses)
    ? schoolClasses
    : EMPTY_ARRAY;
  const safeSchoolStudents = Array.isArray(schoolStudents)
    ? schoolStudents
    : EMPTY_ARRAY;
  const safeAcademicConfig =
    academicConfig && typeof academicConfig === "object"
      ? academicConfig
      : { academicYear: "", currentTerm: "" };
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [students, setStudents] = useState([]);
  const [selectedDate, setSelectedDate] = useState(getLocalDate);
  const [selectedClass, setSelectedClass] = useState("");
  const [selectedStream, setSelectedStream] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [attendanceData, setAttendanceData] = useState({});
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [saving, setSaving] = useState(false);

  const classes = useMemo(() => {
    if (safeSchoolClasses.length) return safeSchoolClasses;
    const names = new Set(
      safeSchoolStudents.map(getStudentClass).filter(Boolean),
    );
    return [...names].map((name) => ({
      id: `class-${String(name).toLowerCase()}`,
      name,
      streams: [],
    }));
  }, [safeSchoolClasses, safeSchoolStudents]);

  useEffect(() => {
    if (!user?.school_name || !selectedClass) {
      setStudents([]);
      setAttendanceData({});
      return undefined;
    }

    let active = true;
    const params = new URLSearchParams({
      class: selectedClass,
      page: "1",
      limit: "1000",
    });
    apiRequest
      .get(
        `/api/admin/students/${encodeURIComponent(user.school_name)}?${params}`,
      )
      .then((response) => {
        if (!active) return;
        const responseStudents = response.data?.students;
        setStudents(Array.isArray(responseStudents) ? responseStudents : []);
      })
      .catch((requestError) => {
        if (!active) return;
        setStudents([]);
        setError(
          requestError.response?.data?.message ||
            requestError.response?.data?.error ||
            "Failed to fetch students.",
        );
      });

    return () => {
      active = false;
    };
  }, [user?.school_name, selectedClass, refreshVersion]);

  useEffect(() => {
    if (!user?.school_name || !selectedDate) {
      setAttendanceRecords([]);
      return undefined;
    }

    let active = true;
    const params = new URLSearchParams({ date: selectedDate });
    apiRequest
      .get(
        `/api/admin/attendance/${encodeURIComponent(user.school_name)}?${params}`,
      )
      .then((response) => {
        if (!active) return;
        const records = response.data?.attendance;
        const safeRecords = Array.isArray(records) ? records : [];
        const isAdministrator = ["admin", "headteacher", "super-admin"].includes(
          user?.role,
        );
        if (isAdministrator) {
          setAttendanceRecords(safeRecords);
          return;
        }
        const allowedIds = new Set(
          safeSchoolStudents.map((student) => normalizeId(student._id || student.id)),
        );
        setAttendanceRecords(
          allowedIds.size
            ? safeRecords.filter((record) =>
                allowedIds.has(normalizeId(record.studentId || record.student)),
              )
            : [],
        );
      })
      .catch((requestError) => {
        if (!active) return;
        setAttendanceRecords([]);
        setError(
          requestError.response?.data?.message ||
            requestError.response?.data?.error ||
            "Failed to fetch attendance records.",
        );
      });

    return () => {
      active = false;
    };
  }, [user?.school_name, user?.role, selectedDate, safeSchoolStudents, refreshVersion]);

  const filteredStudents = useMemo(
    () =>
      students.filter(
        (student) =>
          !selectedStream ||
          String(student.stream || "").toLowerCase() ===
            selectedStream.toLowerCase(),
      ),
    [students, selectedStream],
  );

  useEffect(() => {
    const recordByStudentId = new Map(
      attendanceRecords.map((record) => [
        normalizeId(record.studentId || record.student),
        String(record.status || "present").toLowerCase(),
      ]),
    );
    const initialAttendance = {};
    filteredStudents.forEach((student) => {
      const studentId = normalizeId(student._id || student.id);
      if (studentId) {
        initialAttendance[studentId] =
          recordByStudentId.get(studentId) || "present";
      }
    });
    setAttendanceData(initialAttendance);
  }, [filteredStudents, attendanceRecords]);

  const handleAttendanceChange = useCallback((studentId, status) => {
    setAttendanceData((current) => ({
      ...current,
      [studentId]: status,
    }));
  }, []);

  const handleSaveAttendance = useCallback(async () => {
    if (!selectedClass || !filteredStudents.length) {
      setError("Select a class with students before saving attendance.");
      return;
    }

    setError("");
    setSuccess("");
    setSaving(true);
    const attendance = filteredStudents.map((student) => ({
      studentId: student._id || student.id,
      status: attendanceData[normalizeId(student._id || student.id)] || "present",
      date: selectedDate,
      classLevel: selectedClass,
      stream: student.stream || "",
      term: safeAcademicConfig.currentTerm,
      year: safeAcademicConfig.academicYear,
      school_name: user?.school_name,
    }));

    try {
      await apiRequest.post("/api/admin/attendance", { attendance });
      setSuccess("Attendance saved successfully.");
      setRefreshVersion((version) => version + 1);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.response?.data?.error ||
          "Failed to save attendance.",
      );
    } finally {
      setSaving(false);
    }
  }, [
    selectedClass,
    filteredStudents,
    attendanceData,
    selectedDate,
    safeAcademicConfig.currentTerm,
    safeAcademicConfig.academicYear,
    user?.school_name,
  ]);

  const selectedSchoolClass = classes.find(
    (schoolClass) => schoolClass.name === selectedClass,
  );
  const streamOptions = useMemo(() => {
    const configuredStreams = Array.isArray(selectedSchoolClass?.streams)
      ? selectedSchoolClass.streams
      : [];
    if (configuredStreams.length) return configuredStreams;
    return [
      ...new Set(
        safeSchoolStudents
          .filter((student) => getStudentClass(student) === selectedClass)
          .map((student) => student.stream)
          .filter(Boolean),
      ),
    ];
  }, [selectedSchoolClass, safeSchoolStudents, selectedClass]);

  const handleSelectedClassChange = useCallback((value) => {
    setSelectedClass(value);
    setSelectedStream("");
    setAttendanceData({});
  }, []);

  return {
    attendanceRecords: Array.isArray(attendanceRecords) ? attendanceRecords : [],
    students: Array.isArray(filteredStudents) ? filteredStudents : [],
    schoolStudents: safeSchoolStudents,
    classes,
    streamOptions,
    selectedDate,
    setSelectedDate,
    selectedClass,
    setSelectedClass: handleSelectedClassChange,
    selectedStream,
    setSelectedStream,
    academicYear: safeAcademicConfig.academicYear,
    currentTerm: safeAcademicConfig.currentTerm,
    error,
    setError,
    success,
    setSuccess,
    attendanceData:
      attendanceData && typeof attendanceData === "object"
        ? attendanceData
        : {},
    saving,
    handleAttendanceChange,
    handleSaveAttendance,
  };
};

export default useAttendance;
