import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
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

const PRIMARY_CLASS_NAMES = ["P1", "P2", "P3", "P4", "P5", "P6", "P7"];
const SECONDARY_CLASS_NAMES = ["S1", "S2", "S3", "S4", "S5", "S6"];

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

const getSchoolInitials = (name) =>
  String(name || "Edupulse School")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 3)
    .map((word) => word.charAt(0))
    .join("")
    .toUpperCase() || "EDU";

const createDefaultClasses = () =>
  [...PRIMARY_CLASS_NAMES, ...SECONDARY_CLASS_NAMES].map((name) => ({
    id: `class-${name.toLowerCase()}`,
    name,
    level: inferLevel(name),
    streams: ["North", "South"],
    passMark: 50,
  }));

const createDefaultSubjects = () => {
  const subjectNames = [
    ["English", "ENG"],
    ["Mathematics", "MATH"],
    ["Science", "SCI"],
    ["Social Studies", "SST"],
    ["ICT", "ICT"],
    ["Creative Arts", "ART"],
    ["Physics", "PHY"],
    ["Chemistry", "CHEM"],
    ["Biology", "BIO"],
    ["History", "HIST"],
    ["Geography", "GEO"],
  ];

  return subjectNames.map(([name, code]) => ({
      id: `subject-${code.toLowerCase()}`,
      name,
      code,
      gradingScale: DEFAULT_GRADING_SCALE,
    }));
};

const createDefaultData = (user) => {
  const schoolName = user?.school_name || "Edupulse School";
  return {
    schoolProfile: {
      name: schoolName,
      schoolId: user?.school_id || "",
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
    schoolType: String(
      user?.schoolType || user?.school_type || "primary",
    ).toLowerCase(),
    classes: createDefaultClasses(),
    subjects: createDefaultSubjects(),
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

const mergeClassesWithStudents = (classes, students) => {
  const byName = new Map(classes.map((item) => [item.name, item]));
  (students || []).forEach((student) => {
    const name = student.classLevel || student.class;
    if (!name) return;
    const existing = byName.get(name);
    const streams = new Set(existing?.streams || []);
    if (student.stream) streams.add(student.stream);
    byName.set(name, {
      ...existing,
      id: existing?.id || `class-${String(name).toLowerCase()}`,
      name,
      level: existing?.level || inferLevel(name),
      streams: streams.size ? [...streams] : ["North", "South"],
      passMark: Number.isFinite(Number(existing?.passMark))
        ? Number(existing.passMark)
        : 50,
    });
  });
  return [...byName.values()];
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
      userIds.has(normalizeReference(assignment.teacherId)),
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
  const [hydratedStorageKey, setHydratedStorageKey] = useState("");
  const [error, setError] = useState("");
  const [activityLogs, setActivityLogs] = useState([]);
  const role = normalizeRole(user?.role);
  const isHeadteacher = role === "headteacher";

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
        const removedSubjectKeys = Array.isArray(savedData.removedSubjectKeys)
          ? savedData.removedSubjectKeys
          : [];
        const normalizedSubjects = normalizeApiSubjects(
          [],
          Array.isArray(savedData.subjects)
            ? savedData.subjects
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
          },
          academicConfig,
          schoolType: String(
            savedData.schoolType || restoredData.schoolType || "",
          ).toLowerCase(),
          classes: (Array.isArray(savedData.classes)
            ? savedData.classes
            : restoredData.classes
          ).map((schoolClass) => ({
            ...schoolClass,
            passMark: Number.isFinite(Number(schoolClass.passMark))
              ? Number(schoolClass.passMark)
              : 50,
          })),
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
    setError(storageError);
    setHydratedStorageKey(storageKey);
  }, [storageKey, user]);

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
        setData((current) => ({
          ...current,
          schoolType: String(
            response.data.schoolProfile.schoolType ||
              current.schoolType ||
              "primary",
          ).toLowerCase(),
          schoolProfile: {
            ...current.schoolProfile,
            ...response.data.schoolProfile,
          },
        }));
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
      return undefined;
    }

    let isCurrent = true;
    const requests = [
      {
        key: "subjects",
        promise: apiRequest.get("/api/subjects"),
      },
    ];

    if (role === "headteacher") {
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
        let remoteSubjects = null;
        const remoteStudents = [];

        results.forEach((result, index) => {
          const requestKey = requests[index].key;
          if (result.status === "rejected") {
            failures.push(
              `${requestKey} could not be loaded from the school service.`,
            );
            return;
          }

          if (requestKey === "subjects") {
            remoteSubjects = result.value.data?.subjects || [];
          } else {
            remoteStudents.push(...(result.value.data?.students || []));
          }
        });

        setStudents(remoteStudents);
        setData((current) => {
          if (remoteSubjects === null) {
            return {
              ...current,
              classes: mergeClassesWithStudents(current.classes, remoteStudents),
            };
          }
          const normalized = normalizeApiSubjects(
            remoteSubjects,
            current.subjects,
            current.removedSubjectKeys,
          );
          return {
            ...current,
            subjects: normalized.subjects,
            teacherAssignments: current.teacherAssignments.map((assignment) => ({
              ...assignment,
              subjectId:
                normalized.idMap[normalizeReference(assignment.subjectId)] ||
                assignment.subjectId,
            })),
            classes: mergeClassesWithStudents(current.classes, remoteStudents),
          };
        });
        setError(failures.join(" "));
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

  const scopedData = useMemo(
    () =>
      selectSchoolDataForUser({
        user,
        classes: data.classes,
        subjects: data.subjects,
        teacherAssignments: data.teacherAssignments,
        students,
      }),
    [user, data.classes, data.subjects, data.teacherAssignments, students],
  );
  const schoolType = useMemo(() => {
    const configuredType = String(data.schoolType || "").toLowerCase();
    if (configuredType === "primary" || configuredType === "secondary") {
      return configuredType;
    }
    return data.classes.length > 0 &&
      data.classes.every((schoolClass) => schoolClass.level === "Secondary")
      ? "secondary"
      : "primary";
  }, [data.schoolType, data.classes]);

  const requireHeadteacher = useCallback(() => {
    if (!isHeadteacher) {
      throw new Error("Only a headteacher or admin can update school-wide settings.");
    }
  }, [isHeadteacher]);

  const updateSchoolProfile = useCallback(
    (updates) => {
      requireHeadteacher();
      setData((current) => ({
        ...current,
        schoolProfile: { ...current.schoolProfile, ...updates },
      }));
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
      setData((current) => ({ ...current, schoolType }));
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
    (nextValue) =>
      updateCollection("classes", (currentClasses) => {
        const nextClasses =
          typeof nextValue === "function" ? nextValue(currentClasses) : nextValue;
        if (!Array.isArray(nextClasses)) {
          throw new Error("Classes must be provided as an array.");
        }
        return nextClasses.map((schoolClass) => {
          const passMark = Number(schoolClass.passMark);
          return {
            ...schoolClass,
            passMark:
              Number.isFinite(passMark) && passMark >= 0 && passMark <= 100
                ? passMark
                : 50,
          };
        });
      }),
    [updateCollection],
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

        const normalized = normalizeApiSubjects([], nextSubjects);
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
    [requireHeadteacher],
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
      feeStructures: data.feeStructures,
      feeLedger: data.feeLedger,
      subscriptionDemo: data.subscriptionDemo,
      activityLogs,
      error,
      updateSchoolProfile,
      updateSchoolType,
      updateAcademicConfig,
      updateClasses,
      updateSubjects,
      updateFeeStructures,
      updateFeeLedger,
      addSubscriptionDemoDays,
      setSubscriptionExpiry,
      refreshActivityLogs,
      updateTeacherAssignments: (nextValue) =>
        updateCollection("teacherAssignments", nextValue),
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
      schoolType,
      scopedData,
      error,
      updateSchoolProfile,
      updateSchoolType,
      updateAcademicConfig,
      updateCollection,
      updateClasses,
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
