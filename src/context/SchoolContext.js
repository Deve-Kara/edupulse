import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { apiRequest } from "../api";
import { AuthContext } from "./AuthContext";

const STORAGE_PREFIX = "edupulse_school_data:";
const DEFAULT_GRADING_SCALE = [
  { min: 80, max: 100, grade: "D1", remark: "Distinction" },
  { min: 70, max: 79, grade: "D2", remark: "Very Good" },
  { min: 60, max: 69, grade: "C3", remark: "Good" },
  { min: 50, max: 59, grade: "C4", remark: "Credit" },
  { min: 0, max: 49, grade: "F", remark: "Needs Improvement" },
];

const normalizeRole = (role) => {
  if (role === "super-admin" || role === "admin" || role === "headteacher") {
    return "headteacher";
  }
  if (role === "student" || role === "parent") return "parent";
  return role;
};

const normalizeReference = (value) => {
  const rawValue =
    value && typeof value === "object"
      ? value._id || value.id || value.code || value.name
      : value;
  return String(rawValue || "")
    .trim()
    .toLowerCase()
    .replace(/::(primary|secondary)$/, "");
};

const referenceMatches = (reference, record) => {
  const normalizedReference = normalizeReference(reference);
  if (!normalizedReference) return false;
  return [record?.id, record?._id, record?.code, record?.name].some(
    (value) => normalizeReference(value) === normalizedReference,
  );
};

const inferLevel = (className) =>
  /^p/i.test(String(className || "")) ? "Primary" : "Secondary";

const normalizeSchoolType = (schoolType) =>
  String(schoolType || "").toLowerCase() === "secondary"
    ? "secondary"
    : "primary";

const getClassLevel = (schoolClass) => {
  const level = String(schoolClass?.level || "").toLowerCase();
  if (level === "primary" || level === "secondary") {
    return level;
  }
  return inferLevel(schoolClass?.name).toLowerCase();
};

const filterClassesBySchoolType = (classes, schoolType) => {
  const requiredLevel = normalizeSchoolType(schoolType);
  return (Array.isArray(classes) ? classes : []).filter(
    (schoolClass) => getClassLevel(schoolClass) === requiredLevel,
  );
};

const createDefaultClasses = (schoolType) => {
  if (normalizeSchoolType(schoolType) === "secondary") {
    return [
      ...["S1", "S2", "S3", "S4"].map((name) => ({
        id: `default-secondary-${name.toLowerCase()}`,
        name,
        level: "Secondary",
        section: "O'Level",
        streams: ["NORTH", "EAST"],
        passMark: 50,
      })),
      ...["S5", "S6"].map((name) => ({
        id: `default-secondary-${name.toLowerCase()}`,
        name,
        level: "Secondary",
        section: "A'Level",
        streams: ["ARTS", "SCI"],
        passMark: 50,
      })),
    ];
  }
  return ["Baby", "Middle", "Top", "P1", "P2", "P3", "P4", "P5", "P6", "P7"].map(
    (name) => ({
      id: `default-primary-${name.toLowerCase()}`,
      name,
      level: "Primary",
      section: "Primary",
      streams: ["NORTH", "EAST"],
      passMark: 50,
    }),
  );
};

const normalizeApiClass = (schoolClass) => ({
  ...schoolClass,
  id: String(schoolClass._id || schoolClass.id),
  streams: Array.isArray(schoolClass.streams) ? schoolClass.streams : [],
  passMark: Number.isFinite(Number(schoolClass.passMark))
    ? Number(schoolClass.passMark)
    : 50,
});

const isSchoolConfiguredSubject = (subject, schoolId) => {
  const owner =
    subject?.schoolId ||
    subject?.school_id ||
    (typeof subject?.school === "object"
      ? subject.school._id || subject.school.id
      : subject?.school);
  if (owner) return String(owner) === String(schoolId || "");
  return /^subject-.+-\d+$/i.test(String(subject?.id || subject?._id || ""));
};

const getSchoolInitials = (name) =>
  String(name || "Edupulse School")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 3)
    .map((word) => word.charAt(0))
    .join("")
    .toUpperCase() || "EDU";

const createDefaultData = (user) => {
  const schoolName = user?.school_name || "Edupulse School";
  const schoolType = normalizeSchoolType(
    user?.schoolType || user?.school_type || "primary",
  );
  return {
    schoolProfile: {
      name: schoolName,
      schoolId: user?.school_id || "",
      schoolType,
      address: "",
      logo: "",
      email: user?.school_email || "",
      tel: user?.school_phone || "",
      headteacherName: "",
      headteacherSignature: "",
      admissionPrefix: getSchoolInitials(schoolName),
    },
    academicConfig: {
      academicYear: "2026",
      currentTerm: "Term 1",
    },
    schoolType,
    classes: createDefaultClasses(schoolType),
    subjects: [],
    removedSubjectKeys: [],
    feeStructures: {},
    feeLedger: [],
    subscriptionDemo: {
      expiresAt: new Date(Date.now() + 18 * 24 * 60 * 60 * 1000).toISOString(),
      transactions: [],
    },
    teacherAssignments: Array.isArray(user?.teacherAssignments)
      ? user.teacherAssignments
      : Array.isArray(user?.assignments)
        ? user.assignments
        : [],
  };
};

const getSubjectKey = (subject) =>
  normalizeReference(subject?.code || subject?.name);

const normalizeApiSubjects = (apiSubjects, currentSubjects, removedSubjectKeys = []) => {
  const removedKeys = new Set(removedSubjectKeys);
  const mergedSubjects = new Map();
  const idMap = {};

  const addSubject = (subject, fromApi = false) => {
    const key = getSubjectKey(subject);
    if (!key || (fromApi && removedKeys.has(key) && !mergedSubjects.has(key))) {
      return;
    }

    const existing = mergedSubjects.get(key);
    const id = existing?.id || String(subject.id || subject._id || subject.code || subject.name);
    const normalized = {
      ...existing,
      ...subject,
      id,
      code: subject.code || existing?.code || "",
      gradingScale:
        subject.gradingScale || existing?.gradingScale || DEFAULT_GRADING_SCALE,
    };
    delete normalized.level;
    mergedSubjects.set(key, normalized);

    [existing?.id, existing?._id, subject.id, subject._id]
      .filter(Boolean)
      .forEach((reference) => {
        idMap[normalizeReference(reference)] = id;
      });
  };

  (Array.isArray(apiSubjects) ? apiSubjects : []).forEach((subject) =>
    addSubject(subject, true),
  );
  (Array.isArray(currentSubjects) ? currentSubjects : []).forEach((subject) =>
    addSubject(subject),
  );

  return { subjects: [...mergedSubjects.values()], idMap };
};

const getUserIds = (user) =>
  [user?.id, user?._id, user?.userId, user?.teacherId]
    .filter(Boolean)
    .map(normalizeReference);

const normalizeActivityLogs = (logs, actor) =>
  (Array.isArray(logs) ? logs : []).map((entry) => ({
    ...entry,
    actor: entry.actor || actor || "Account user",
  }));

export const selectSchoolDataForUser = ({
  user,
  classes = [],
  subjects = [],
  teacherAssignments = [],
  students = [],
}) => {
  const role = normalizeRole(user?.role);

  if (role === "headteacher") {
    return { classes, subjects, teacherAssignments, students };
  }

  if (role === "teacher") {
    const userIds = new Set(getUserIds(user));
    const assigned = teacherAssignments.filter((assignment) =>
      userIds.has(normalizeReference(assignment.teacherId)) ||
      userIds.has(normalizeReference(assignment.teacherUserId)),
    );
    const assignedClasses = classes.filter((schoolClass) =>
      assigned.some((assignment) =>
        referenceMatches(assignment.classId, schoolClass),
      ),
    );
    const assignedSubjects = subjects.filter((schoolSubject) =>
      assigned.some((assignment) =>
        referenceMatches(assignment.subjectId, schoolSubject),
      ),
    );
    const allowedStudents = students.filter((student) =>
      assigned.some((assignment) => {
        const schoolClass = classes.find((item) =>
          referenceMatches(assignment.classId, item),
        );
        const classMatches =
          normalizeReference(student.classLevel || student.class) ===
            normalizeReference(schoolClass?.name) ||
          normalizeReference(student.classLevel || student.class) ===
            normalizeReference(assignment.classId);
        const streamMatches =
          !assignment.stream ||
          normalizeReference(student.stream) === normalizeReference(assignment.stream);
        const offeringSubjects = student.subjects || [];
        const subjectMatches = offeringSubjects.some((studentSubject) =>
          referenceMatches(
            studentSubject,
            subjects.find((item) =>
              referenceMatches(assignment.subjectId, item),
            ) || { id: assignment.subjectId },
          ),
        );
        return classMatches && streamMatches && subjectMatches;
      }),
    );

    return {
      classes: assignedClasses,
      subjects: assignedSubjects,
      teacherAssignments: assigned,
      students: allowedStudents,
    };
  }

  if (role === "parent") {
    const userIds = new Set(getUserIds(user));
    const ownStudents = students.filter((student) =>
      userIds.has(normalizeReference(student.userId)),
    );
    const ownClasses = classes.filter((schoolClass) =>
      ownStudents.some((student) =>
        referenceMatches(student.classLevel || student.class, schoolClass),
      ),
    );
    const ownSubjects = subjects.filter((schoolSubject) =>
      ownStudents.some((student) =>
        (student.subjects || []).some((studentSubject) =>
          referenceMatches(studentSubject, schoolSubject),
        ),
      ),
    );
    return {
      classes: ownClasses,
      subjects: ownSubjects,
      teacherAssignments: [],
      students: ownStudents,
    };
  }

  return { classes: [], subjects: [], teacherAssignments: [], students: [] };
};

const SchoolContext = createContext(null);

export const SchoolProvider = ({ children }) => {
  const { user } = useContext(AuthContext);
  const schoolKey = user?.school_id || user?.school_name || "demo";
  const storageKey = `${STORAGE_PREFIX}${schoolKey}`;
  const [data, setData] = useState(() => createDefaultData(user));
  const [students, setStudents] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [loadedClassesSchoolId, setLoadedClassesSchoolId] = useState("");
  const [messages, setMessages] = useState([]);
  const [hydratedStorageKey, setHydratedStorageKey] = useState("");
  const [error, setError] = useState("");
  const [messageError, setMessageError] = useState("");
  const [dataLoading, setDataLoading] = useState(false);
  const [activityLogs, setActivityLogs] = useState([]);
  const activeSchoolId = useRef(user?.school_id);
  activeSchoolId.current = user?.school_id;
  const role = normalizeRole(user?.role);
  const isHeadteacher = role === "headteacher";
  const classesLoading =
    Boolean(user?.school_id) &&
    loadedClassesSchoolId !== String(user.school_id);

  useEffect(() => {
    let restoredData = createDefaultData(user);
    let storageError = "";
    try {
      const serialized = window.localStorage.getItem(storageKey);
      if (serialized) {
        const savedData = JSON.parse(serialized);
        const academicConfig = {
          ...restoredData.academicConfig,
          ...savedData.academicConfig,
        };
        delete academicConfig.promotionCutoff;
        const restoredSchoolType = normalizeSchoolType(
          savedData.schoolProfile?.schoolType ||
            savedData.schoolType ||
            restoredData.schoolType,
        );
        const removedSubjectKeys = Array.isArray(savedData.removedSubjectKeys)
          ? savedData.removedSubjectKeys
          : [];
        const normalizedSubjects = normalizeApiSubjects(
          [],
          Array.isArray(savedData.subjects)
            ? savedData.subjects.filter((subject) =>
                isSchoolConfiguredSubject(
                  subject,
                  user?.school_id || user?.school_name,
                ),
              )
            : restoredData.subjects,
          removedSubjectKeys,
        );
        const savedAssignments = Array.isArray(savedData.teacherAssignments)
          ? savedData.teacherAssignments
          : restoredData.teacherAssignments;
        restoredData = {
          ...restoredData,
          ...savedData,
          schoolProfile: {
            ...restoredData.schoolProfile,
            ...savedData.schoolProfile,
            name: savedData.schoolProfile?.name || user?.school_name || restoredData.schoolProfile.name,
            schoolId: savedData.schoolProfile?.schoolId || user?.school_id || "",
            schoolType: restoredSchoolType,
          },
          academicConfig,
          schoolType: restoredSchoolType,
          classes: filterClassesBySchoolType(
            (Array.isArray(savedData.classes) ? savedData.classes : [])
              .map((schoolClass) => ({
                ...schoolClass,
                passMark: Number.isFinite(Number(schoolClass.passMark))
                  ? Number(schoolClass.passMark)
                  : 50,
              })),
            restoredSchoolType,
          ),
          subjects: normalizedSubjects.subjects,
          removedSubjectKeys,
          feeStructures:
            savedData.feeStructures &&
            typeof savedData.feeStructures === "object" &&
            !Array.isArray(savedData.feeStructures)
              ? savedData.feeStructures
              : restoredData.feeStructures,
          feeLedger: Array.isArray(savedData.feeLedger)
            ? savedData.feeLedger
            : [],
          subscriptionDemo: {
            ...restoredData.subscriptionDemo,
            ...(savedData.subscriptionDemo &&
            typeof savedData.subscriptionDemo === "object"
              ? savedData.subscriptionDemo
              : {}),
            transactions: Array.isArray(
              savedData.subscriptionDemo?.transactions,
            )
              ? savedData.subscriptionDemo.transactions
              : [],
          },
          teacherAssignments: savedAssignments.map((assignment) => ({
            ...assignment,
            subjectId:
              normalizedSubjects.idMap[normalizeReference(assignment.subjectId)] ||
              assignment.subjectId,
          })),
        };
      }
    } catch (storageReadError) {
      storageError = "Saved school settings could not be read; using the default school setup.";
    }

    setData(restoredData);
    setStudents([]);
    setTeachers([]);
    setError(storageError);
    setHydratedStorageKey(storageKey);
  }, [storageKey, user]);

  useEffect(() => {
    if (!user?.school_id) {
      setLoadedClassesSchoolId("");
      return undefined;
    }

    let active = true;
    Promise.allSettled([
      apiRequest.get("/api/classes"),
      apiRequest.get("/api/teachers/allocations"),
    ]).then(([classResult, allocationResult]) => {
      if (!active) return;
      const failures = [];
      if (classResult.status === "fulfilled") {
        const remoteClasses = Array.isArray(classResult.value.data?.classes)
          ? classResult.value.data.classes.map(normalizeApiClass)
          : [];
        setData((current) => ({ ...current, classes: remoteClasses }));
      } else {
        failures.push("Classes could not be loaded from the school service.");
      }
      if (allocationResult.status === "fulfilled") {
        const remoteAssignments = Array.isArray(
          allocationResult.value.data?.assignments,
        )
          ? allocationResult.value.data.assignments
          : [];
        setData((current) => ({
          ...current,
          teacherAssignments: remoteAssignments,
        }));
      } else {
        failures.push("Teacher allocations could not be loaded from the school service.");
      }
      setError(failures.join(" "));
      setLoadedClassesSchoolId(String(user.school_id));
    });

    return () => {
      active = false;
    };
  }, [user?.school_id]);

  useEffect(() => {
    if (!user?.id && !user?._id) return undefined;
    let active = true;
    setActivityLogs([]);
    apiRequest
      .get("/api/admin/account-settings")
      .then((response) => {
        if (!active || !response.data?.schoolProfile) return;
        setActivityLogs(
          normalizeActivityLogs(response.data.activity, user?.name || user?.email),
        );
        setData((current) => {
          const schoolType = normalizeSchoolType(
            response.data.schoolProfile.schoolType ||
              current.schoolProfile.schoolType ||
              current.schoolType,
          );
          const compatibleClasses = filterClassesBySchoolType(
            current.classes,
            schoolType,
          );
          return {
            ...current,
            schoolType,
            classes: compatibleClasses,
            schoolProfile: {
              ...current.schoolProfile,
              ...response.data.schoolProfile,
              schoolType,
            },
          };
        });
        setError("");
      })
      .catch(() => {
        if (active) {
          setError("Saved server school details could not be loaded; using local school settings.");
        }
      });

    return () => {
      active = false;
    };
  }, [user?.id, user?._id, user?.school_id, user?.email, user?.name]);

  useEffect(() => {
    if (hydratedStorageKey !== storageKey) return;
    try {
      window.localStorage.setItem(
        storageKey,
        JSON.stringify({
          schoolProfile: data.schoolProfile,
          academicConfig: data.academicConfig,
          classes: data.classes,
          subjects: data.subjects,
          removedSubjectKeys: data.removedSubjectKeys,
          schoolType: data.schoolType,
          teacherAssignments: data.teacherAssignments,
          feeStructures: data.feeStructures,
          feeLedger: data.feeLedger,
          subscriptionDemo: data.subscriptionDemo,
        }),
      );
    } catch (storageWriteError) {
      setError("School settings could not be saved to this browser.");
    }
  }, [data, hydratedStorageKey, storageKey]);

  const teacherIds = useMemo(() => new Set(getUserIds(user)), [user]);
  const currentTeacherAssignments = useMemo(
    () =>
      data.teacherAssignments.filter((assignment) =>
        teacherIds.has(normalizeReference(assignment.teacherId)),
      ),
    [data.teacherAssignments, teacherIds],
  );
  const teacherClassNames = useMemo(
    () =>
      [...new Set(
        currentTeacherAssignments.map((assignment) => {
          const assignedClass = data.classes.find((item) =>
            referenceMatches(assignment.classId, item),
          );
          return assignedClass?.name || assignment.classId;
        }),
      )].filter(Boolean),
    [currentTeacherAssignments, data.classes],
  );
  const teacherClassNamesKey =
    role === "teacher" ? JSON.stringify(teacherClassNames) : "[]";

  useEffect(() => {
    if (!user?.school_name) {
      setStudents([]);
      setTeachers([]);
      setDataLoading(false);
      return undefined;
    }

    let isCurrent = true;
    setDataLoading(true);
    const requests = [];

    if (role === "headteacher") {
      if (user.school_name) {
        requests.push({
          key: "teachers",
          promise: apiRequest.get(
            `/api/teachers/${encodeURIComponent(user.school_name)}`,
          ),
        });
      }
      requests.push({
        key: "students",
        promise: apiRequest.get(
          `/api/admin/students/${encodeURIComponent(user.school_name)}?page=1&limit=1000`,
        ),
      });
    } else if (role === "teacher") {
      JSON.parse(teacherClassNamesKey).forEach((className) => {
        requests.push({
          key: `students:${className}`,
          promise: apiRequest.get(
            `/api/admin/students/${encodeURIComponent(user.school_name)}?class=${encodeURIComponent(className)}&page=1&limit=1000`,
          ),
        });
      });
    } else if (role === "parent" && user.name) {
      requests.push({
        key: "students",
        promise: apiRequest.get(
          `/api/admin/students/${encodeURIComponent(user.school_name)}?search=${encodeURIComponent(user.name)}&page=1&limit=1000`,
        ),
      });
    }

    Promise.allSettled(requests.map((request) => request.promise)).then(
      (results) => {
        if (!isCurrent) return;
        const failures = [];
        const remoteStudents = [];

        results.forEach((result, index) => {
          const requestKey = requests[index].key;
          if (result.status === "rejected") {
            failures.push(
              `${requestKey} could not be loaded from the school service.`,
            );
            return;
          }

          if (requestKey === "teachers") {
            setTeachers(
              Array.isArray(result.value.data?.teachers)
                ? result.value.data.teachers
                : [],
            );
          } else {
            remoteStudents.push(...(result.value.data?.students || []));
          }
        });

        if (role !== "headteacher") setTeachers([]);
        setStudents(remoteStudents);
        setData((current) => ({
          ...current,
          classes: filterClassesBySchoolType(
            current.classes,
            current.schoolProfile.schoolType || current.schoolType,
          ),
        }));
        setError(failures.join(" "));
        setDataLoading(false);
      },
    );

    return () => {
      isCurrent = false;
    };
  }, [
    role,
    teacherClassNamesKey,
    user?.name,
    user?.school_name,
  ]);

  const schoolType = useMemo(() => {
    return normalizeSchoolType(
      data.schoolProfile.schoolType || data.schoolType,
    );
  }, [data.schoolProfile.schoolType, data.schoolType]);
  const schoolClasses = useMemo(
    () => filterClassesBySchoolType(data.classes, schoolType),
    [data.classes, schoolType],
  );
  const scopedData = useMemo(
    () =>
      selectSchoolDataForUser({
        user,
        classes: schoolClasses,
        subjects: data.subjects,
        teacherAssignments: data.teacherAssignments,
        students,
      }),
    [user, schoolClasses, data.subjects, data.teacherAssignments, students],
  );

  const refreshMessages = useCallback(async () => {
    if (!user?.school_id) {
      setMessages([]);
      return [];
    }
    const requestSchoolId = String(user.school_id);
    const response = await apiRequest.get(
      `/api/messages/get/${encodeURIComponent(requestSchoolId)}`,
    );
    const records = Array.isArray(response.data) ? response.data : [];
    if (String(activeSchoolId.current || "") === requestSchoolId) {
      setMessages(records);
      setMessageError("");
    }
    return records;
  }, [user?.school_id]);

  useEffect(() => {
    if (!user?.school_id) {
      setMessages([]);
      setMessageError("");
      return undefined;
    }

    let active = true;
    const loadMessages = () => {
      refreshMessages().catch((requestError) => {
        if (!active) return;
        setMessageError(
          requestError.response?.data?.message ||
            requestError.response?.data?.error ||
            "School messages could not be loaded.",
        );
      });
    };
    const handleFocus = () => loadMessages();

    loadMessages();
    const intervalId = window.setInterval(loadMessages, 60000);
    window.addEventListener("focus", handleFocus);
    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener("focus", handleFocus);
    };
  }, [refreshMessages, user?.school_id]);

  const requireHeadteacher = useCallback(() => {
    if (!isHeadteacher) {
      throw new Error("Only a headteacher or admin can update school-wide settings.");
    }
  }, [isHeadteacher]);

  const updateSchoolProfile = useCallback(
    (updates) => {
      requireHeadteacher();
      setData((current) => {
        const schoolType = updates.schoolType
          ? normalizeSchoolType(updates.schoolType)
          : current.schoolType;
        return {
          ...current,
          schoolType,
          classes: filterClassesBySchoolType(current.classes, schoolType),
          schoolProfile: {
            ...current.schoolProfile,
            ...updates,
            schoolType,
          },
        };
      });
    },
    [requireHeadteacher],
  );

  const refreshActivityLogs = useCallback(async () => {
    const response = await apiRequest.get("/api/admin/account-settings");
    const logs = normalizeActivityLogs(
      response.data?.activity,
      user?.name || user?.email,
    );
    setActivityLogs(logs);
    return logs;
  }, [user?.email, user?.name]);

  const updateSchoolType = useCallback(
    async (schoolTypeValue) => {
      requireHeadteacher();
      const schoolType = String(schoolTypeValue || "").toLowerCase();
      if (!["primary", "secondary"].includes(schoolType)) {
        throw new Error("School type must be primary or secondary.");
      }
      setData((current) => {
        const compatibleClasses = filterClassesBySchoolType(
          current.classes,
          schoolType,
        );
        return {
          ...current,
          schoolType,
          classes: compatibleClasses,
          schoolProfile: { ...current.schoolProfile, schoolType },
        };
      });
      try {
        await apiRequest.put("/api/admin/account-settings", {
          schoolProfile: { schoolType },
        });
      } catch (requestError) {
        setError(
          requestError.response?.data?.error ||
            "School type was saved locally but could not be saved to the school service.",
        );
        throw requestError;
      }
    },
    [requireHeadteacher],
  );

  const updateAcademicConfig = useCallback(
    (updates) => {
      requireHeadteacher();
      setData((current) => ({
        ...current,
        academicConfig: { ...current.academicConfig, ...updates },
      }));
    },
    [requireHeadteacher],
  );

  const updateCollection = useCallback(
    (collection, nextValue) => {
      requireHeadteacher();
      setData((current) => ({
        ...current,
        [collection]:
          typeof nextValue === "function"
            ? nextValue(current[collection])
            : nextValue,
      }));
    },
    [requireHeadteacher],
  );

  const updateClasses = useCallback(
    (nextValue) => {
      requireHeadteacher();
      setData((current) => {
        const nextClasses =
          typeof nextValue === "function"
            ? nextValue(current.classes)
            : nextValue;
        if (!Array.isArray(nextClasses)) {
          throw new Error("Classes must be provided as an array.");
        }
        const schoolType = normalizeSchoolType(
          current.schoolProfile.schoolType || current.schoolType,
        );
        return {
          ...current,
          classes: filterClassesBySchoolType(
            nextClasses.map((schoolClass) => {
              const passMark = Number(schoolClass.passMark);
              return {
                ...schoolClass,
                passMark:
                  Number.isFinite(passMark) && passMark >= 0 && passMark <= 100
                    ? passMark
                    : 50,
              };
            }),
            schoolType,
          ),
        };
      });
    },
    [requireHeadteacher],
  );

  const createClass = useCallback(
    async (classDetails) => {
      requireHeadteacher();
      const response = await apiRequest.post("/api/classes", classDetails);
      const createdClass = normalizeApiClass(response.data.class);
      setData((current) => ({
        ...current,
        classes: [...current.classes, createdClass],
      }));
      return createdClass;
    },
    [requireHeadteacher],
  );

  const updateClass = useCallback(
    async (classId, updates) => {
      requireHeadteacher();
      const response = await apiRequest.patch(
        `/api/classes/${encodeURIComponent(classId)}`,
        updates,
      );
      const updatedClass = normalizeApiClass(response.data.class);
      setData((current) => ({
        ...current,
        classes: current.classes.map((schoolClass) =>
          String(schoolClass.id) === String(classId) ? updatedClass : schoolClass,
        ),
      }));
      return updatedClass;
    },
    [requireHeadteacher],
  );

  const deleteClass = useCallback(
    async (classId) => {
      requireHeadteacher();
      await apiRequest.delete(`/api/classes/${encodeURIComponent(classId)}`);
      setData((current) => ({
        ...current,
        classes: current.classes.filter(
          (schoolClass) => String(schoolClass.id) !== String(classId),
        ),
      }));
    },
    [requireHeadteacher],
  );

  const addTeacherAssignment = useCallback(
    async (assignment) => {
      requireHeadteacher();
      const response = await apiRequest.post(
        "/api/teachers/allocations",
        assignment,
      );
      const savedAssignment = response.data.assignment;
      setData((current) => ({
        ...current,
        teacherAssignments: [...current.teacherAssignments, savedAssignment],
      }));
      return savedAssignment;
    },
    [requireHeadteacher],
  );

  const removeTeacherAssignment = useCallback(
    async (assignment) => {
      requireHeadteacher();
      const assignmentId = assignment.id || assignment._id;
      await apiRequest.delete(
        `/api/teachers/allocations/${encodeURIComponent(assignmentId)}`,
      );
      setData((current) => ({
        ...current,
        teacherAssignments: current.teacherAssignments.filter(
          (item) => String(item.id || item._id) !== String(assignmentId),
        ),
      }));
    },
    [requireHeadteacher],
  );

  const updateSubjects = useCallback(
    (nextValue) => {
      requireHeadteacher();
      setData((current) => {
        const nextSubjects =
          typeof nextValue === "function"
            ? nextValue(current.subjects)
            : nextValue;
        if (!Array.isArray(nextSubjects)) {
          throw new Error("Subjects must be provided as an array.");
        }

        const nextKeys = new Set(nextSubjects.map(getSubjectKey).filter(Boolean));
        const removedKeys = new Set(current.removedSubjectKeys || []);
        current.subjects.forEach((subject) => {
          const key = getSubjectKey(subject);
          if (key && !nextKeys.has(key)) removedKeys.add(key);
        });
        nextSubjects.forEach((subject) => {
          const key = getSubjectKey(subject);
          if (key) removedKeys.delete(key);
        });

        const normalized = normalizeApiSubjects(
          [],
          nextSubjects.map((subject) => ({
            ...subject,
            schoolId: subject.schoolId || user?.school_id || user?.school_name,
          })),
        );
        return {
          ...current,
          subjects: normalized.subjects,
          removedSubjectKeys: [...removedKeys],
          teacherAssignments: current.teacherAssignments.map((assignment) => ({
            ...assignment,
            subjectId:
              normalized.idMap[normalizeReference(assignment.subjectId)] ||
              assignment.subjectId,
          })),
        };
      });
    },
    [requireHeadteacher, user?.school_id, user?.school_name],
  );

  const updateFeeStructures = useCallback(
    (feeStructures) => {
      requireHeadteacher();
      if (
        !feeStructures ||
        typeof feeStructures !== "object" ||
        Array.isArray(feeStructures)
      ) {
        throw new Error("Fee structures must be provided as a class-to-amount map.");
      }
      setData((current) => ({ ...current, feeStructures }));
    },
    [requireHeadteacher],
  );

  const updateFeeLedger = useCallback(
    (feeLedger) => {
      requireHeadteacher();
      if (!Array.isArray(feeLedger)) {
        throw new Error("The student fee ledger must be provided as an array.");
      }
      setData((current) => ({ ...current, feeLedger }));
    },
    [requireHeadteacher],
  );

  const addSubscriptionDemoDays = useCallback(
    (days, transaction) => {
      requireHeadteacher();
      const purchasedDays = Number(days);
      if (![30, 90, 365].includes(purchasedDays)) {
        throw new Error("Choose a 30, 90, or 365 day subscription top-up.");
      }
      if (!transaction || typeof transaction !== "object") {
        throw new Error("A transaction receipt is required.");
      }
      setData((current) => {
        const now = Date.now();
        const currentExpiry = Date.parse(current.subscriptionDemo?.expiresAt);
        const baseTime =
          Number.isFinite(currentExpiry) && currentExpiry > now
            ? currentExpiry
            : now;
        return {
          ...current,
          subscriptionDemo: {
            ...current.subscriptionDemo,
            expiresAt: new Date(
              baseTime + purchasedDays * 24 * 60 * 60 * 1000,
            ).toISOString(),
            transactions: [
              transaction,
              ...(current.subscriptionDemo?.transactions || []),
            ],
          },
        };
      });
    },
    [requireHeadteacher],
  );

  const setSubscriptionExpiry = useCallback(
    (expiresAt) => {
      requireHeadteacher();
      const expiryTime = Date.parse(expiresAt);
      if (!Number.isFinite(expiryTime)) {
        throw new Error("A valid subscription expiry date is required.");
      }
      setData((current) => ({
        ...current,
        subscriptionDemo: {
          ...current.subscriptionDemo,
          expiresAt: new Date(expiryTime).toISOString(),
        },
      }));
    },
    [requireHeadteacher],
  );

  const logActivity = useCallback(
    async (action) => {
      requireHeadteacher();
      const normalizedAction = String(action || "").trim();
      if (!normalizedAction) {
        throw new Error("An activity description is required.");
      }
      const response = await apiRequest.post("/api/admin/account-activity", {
        action: normalizedAction,
      });
      const loggedActivity = {
        ...response.data?.activity,
        actor: user?.name || user?.email || "Account user",
      };
      setActivityLogs((current) => [loggedActivity, ...current].slice(0, 100));
      return loggedActivity;
    },
    [requireHeadteacher, user?.email, user?.name],
  );

  const generateAdmissionNumber = useCallback(
    (sequence = students.length + 1) => {
      const prefix = data.schoolProfile.admissionPrefix || "EDU";
      return `${prefix}-${String(sequence).padStart(4, "0")}`;
    },
    [data.schoolProfile.admissionPrefix, students.length],
  );

  const value = useMemo(
    () => ({
      schoolProfile: data.schoolProfile,
      academicConfig: data.academicConfig,
      schoolType,
      classes: scopedData.classes,
      subjects: scopedData.subjects,
      teacherAssignments: scopedData.teacherAssignments,
      students: scopedData.students,
      teachers,
      messages,
      feeStructures: data.feeStructures,
      feeLedger: data.feeLedger,
      subscriptionDemo: data.subscriptionDemo,
      activityLogs,
      error,
      messageError,
      dataLoading,
      classesLoading,
      refreshMessages,
      updateSchoolProfile,
      updateSchoolType,
      updateAcademicConfig,
      updateClasses,
      createClass,
      updateClass,
      deleteClass,
      updateSubjects,
      updateFeeStructures,
      updateFeeLedger,
      addSubscriptionDemoDays,
      setSubscriptionExpiry,
      refreshActivityLogs,
      updateTeacherAssignments: (nextValue) =>
        updateCollection("teacherAssignments", nextValue),
      addTeacherAssignment,
      removeTeacherAssignment,
      logActivity,
      generateAdmissionNumber,
      selectAcademicData: () => scopedData,
    }),
    [
      data.schoolProfile,
      data.academicConfig,
      data.feeStructures,
      data.feeLedger,
      data.subscriptionDemo,
      activityLogs,
      teachers,
      messages,
      schoolType,
      scopedData,
      error,
      messageError,
      dataLoading,
      classesLoading,
      refreshMessages,
      updateSchoolProfile,
      updateSchoolType,
      updateAcademicConfig,
      updateCollection,
      updateClasses,
      createClass,
      updateClass,
      deleteClass,
      addTeacherAssignment,
      removeTeacherAssignment,
      updateSubjects,
      updateFeeStructures,
      updateFeeLedger,
      addSubscriptionDemoDays,
      setSubscriptionExpiry,
      refreshActivityLogs,
      logActivity,
      generateAdmissionNumber,
    ],
  );

  return (
    <SchoolContext.Provider value={value}>{children}</SchoolContext.Provider>
  );
};

export const useSchool = () => {
  const context = useContext(SchoolContext);
  if (!context) {
    throw new Error("useSchool must be used within a SchoolProvider.");
  }
  return context;
};

export default SchoolContext;
