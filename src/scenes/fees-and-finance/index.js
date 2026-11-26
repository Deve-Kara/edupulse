import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  Autocomplete,
  Alert,
  Box,
  Button,
  Card,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  FormControl,
  Grid,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Snackbar,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import PhoneAndroidOutlinedIcon from "@mui/icons-material/PhoneAndroidOutlined";
import SavingsOutlinedIcon from "@mui/icons-material/SavingsOutlined";
import Header from "../../components/Header";
import { AuthContext } from "../../context/AuthContext";
import { apiRequest } from "../../api";
import { useSchool } from "../../context/SchoolContext";

const PLAN_COSTS = { basic: 500, moderate: 1000, unlimited: 1500 };
const PLAN_LABELS = { basic: "Basic", moderate: "Moderate", unlimited: "Unlimited" };
const METHOD_LABELS = {
  mobile_money: "Mobile Money",
  card: "Card",
  bank_transfer: "Bank Transfer",
  manual: "Manual",
};

const Fees = () => {
  const { user, setUser } = useContext(AuthContext);
  const {
    classes,
    students: contextStudents,
    feeStructures,
    feeLedger,
    updateFeeStructures,
    updateFeeLedger,
    subscriptionDemo,
    addSubscriptionDemoDays,
    setSubscriptionExpiry,
    logActivity,
  } = useSchool();
  const [plan, setPlan] = useState(
    PLAN_COSTS[user?.subscription_plan] ? user.subscription_plan : "basic",
  );
  const [method, setMethod] = useState("mobile_money");
  const [reference, setReference] = useState("");
  const [payments, setPayments] = useState([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const isHeadteacher = ["headteacher", "admin", "super-admin"].includes(user?.role);
  const [feeDraft, setFeeDraft] = useState({});
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [studentSearch, setStudentSearch] = useState("");
  const [amountPaid, setAmountPaid] = useState("");
  const [feeSaving, setFeeSaving] = useState(false);
  const [mobileProvider, setMobileProvider] = useState("mtn");
  const [mobilePhone, setMobilePhone] = useState("");
  const [planDays, setPlanDays] = useState(30);
  const [demoReference, setDemoReference] = useState("");
  const [now, setNow] = useState(Date.now());
  const [toast, setToast] = useState({ open: false, severity: "success", message: "" });
  const [fallbackStudents, setFallbackStudents] = useState([]);
  const notify = (toastMessage, severity = "success") =>
    setToast({ open: true, severity, message: toastMessage });
  const students = contextStudents.length ? contextStudents : fallbackStudents;

  const expiryTime = Date.parse(subscriptionDemo?.expiresAt);
  const daysRemaining = Number.isFinite(expiryTime)
    ? Math.max(0, Math.ceil((expiryTime - now) / (24 * 60 * 60 * 1000)))
    : 0;
  const selectedClass = selectedStudent
    ? classes.find(
        (schoolClass) =>
          String(schoolClass.name).toLowerCase() ===
          String(selectedStudent.classLevel || selectedStudent.class || "").toLowerCase(),
      )
    : null;
  const selectedFeeTotal = Number(
    feeStructures[selectedClass?.id || selectedClass?._id] ??
      feeStructures[selectedClass?.name] ??
      0,
  );
  const selectedPaidTotal = feeLedger
    .filter(
      (entry) =>
        String(entry.studentId) === String(selectedStudent?._id || selectedStudent?.id),
    )
    .reduce((sum, entry) => sum + Number(entry.amount || 0), 0);
  const selectedBalance = Math.max(0, selectedFeeTotal - selectedPaidTotal);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    setFeeDraft(
      Object.fromEntries(
        classes.map((schoolClass) => [
          schoolClass.id || schoolClass._id || schoolClass.name,
          String(
            feeStructures[schoolClass.id || schoolClass._id] ??
              feeStructures[schoolClass.name] ??
              "",
          ),
        ]),
      ),
    );
  }, [classes, feeStructures]);

  useEffect(() => {
    if (!isHeadteacher || contextStudents.length || !user?.school_name) return undefined;
    let active = true;
    apiRequest
      .get(`/api/admin/students/${encodeURIComponent(user.school_name)}?page=1&limit=1000`)
      .then((response) => {
        if (active && Array.isArray(response.data?.students)) {
          setFallbackStudents(response.data.students);
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(
            requestError.response?.data?.message ||
              requestError.response?.data?.error ||
              "Student records could not be loaded for fee payments.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, [contextStudents.length, isHeadteacher, user?.school_name]);

  useEffect(() => {
    if (user?.subscription_plan && PLAN_COSTS[user.subscription_plan]) {
      setPlan(user.subscription_plan);
    }
  }, [user?.subscription_plan]);

  const fetchPayments = useCallback(async () => {
    if (!user?.school_id || !isHeadteacher) return;
    setLoadingHistory(true);
    try {
      const response = await apiRequest.get(
        `/api/admin/subscription-payments/${user.school_id}`,
      );
      setPayments(Array.isArray(response.data?.payments) ? response.data.payments : []);
      setError("");
    } catch (requestError) {
      setError(
        requestError.response?.data?.error ||
          requestError.response?.data?.message ||
          "Transaction history could not be loaded.",
      );
    } finally {
      setLoadingHistory(false);
    }
  }, [user?.school_id, isHeadteacher]);

  useEffect(() => {
    fetchPayments();
  }, [fetchPayments]);

  const feeRows = useMemo(
    () =>
      students.map((student) => {
        const studentClassName = student.classLevel || student.class || "";
        const schoolClass = classes.find(
          (item) => String(item.name).toLowerCase() === String(studentClassName).toLowerCase(),
        );
        const classId = schoolClass?.id || schoolClass?._id || schoolClass?.name;
        const required = Number(
          feeStructures[classId] ?? feeStructures[studentClassName] ?? 0,
        );
        const studentId = String(student._id || student.id);
        const paid = feeLedger
          .filter((entry) => String(entry.studentId) === studentId)
          .reduce((sum, entry) => sum + Number(entry.amount || 0), 0);
        return {
          student,
          studentId,
          className: studentClassName,
          required,
          paid,
          balance: Math.max(0, required - paid),
        };
      }),
    [students, classes, feeStructures, feeLedger],
  );

  const handleSaveFeeStructure = async () => {
    if (!isHeadteacher) return;
    const nextFees = {};
    for (const schoolClass of classes) {
      const key = schoolClass.id || schoolClass._id || schoolClass.name;
      const amount = Number(feeDraft[key]);
      if (!Number.isFinite(amount) || amount < 0) {
        notify(`Enter a valid non-negative tuition amount for ${schoolClass.name}.`, "error");
        return;
      }
      nextFees[key] = amount;
    }
    updateFeeStructures(nextFees);
    try {
      await logActivity(`Updated class fee requirements for ${classes.length} classes.`);
      notify("Class fee requirements saved.");
    } catch (activityError) {
      notify(
        `Fee requirements were saved, but the activity log failed: ${activityError.message || "unknown error"}`,
        "warning",
      );
    }
  };

  const handleRecordStudentPayment = async (event) => {
    event.preventDefault();
    const amount = Number(amountPaid);
    if (!selectedStudent) {
      notify("Select a student before recording a payment.", "error");
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      notify("Enter an amount greater than zero.", "error");
      return;
    }
    if (amount > selectedBalance) {
      notify("The payment cannot exceed the student's remaining fee balance.", "error");
      return;
    }
    const studentId = selectedStudent._id || selectedStudent.id;
    if (!studentId) {
      notify("The selected student does not have a valid record ID.", "error");
      return;
    }
    const remaining = selectedBalance - amount;
    setFeeSaving(true);
    try {
      const response = await apiRequest.put(
        `/api/admin/update-student/${encodeURIComponent(studentId)}`,
        { feesBalance: remaining },
      );
      if (!response.data?.student) {
        throw new Error(response.data?.message || "The student fee balance was not saved.");
      }
      const ledgerEntry = {
        id: `fee-${Date.now()}`,
        studentId: String(studentId),
        studentName: selectedStudent.name || "Student",
        className: selectedStudent.classLevel || selectedStudent.class || "",
        amount,
        balance: remaining,
        date: new Date().toISOString(),
      };
      updateFeeLedger([...feeLedger, ledgerEntry]);
      setAmountPaid("");
      setFallbackStudents((current) =>
        current.map((student) =>
          String(student._id || student.id) === String(studentId)
            ? { ...student, feesBalance: remaining }
            : student,
        ),
      );
      try {
        await logActivity(
          `Recorded ${amount.toLocaleString()} fee payment for ${selectedStudent.name || "a student"}; remaining balance ${remaining.toLocaleString()}.`,
        );
        notify(`Payment recorded. Remaining balance: ${remaining.toLocaleString()}.`);
      } catch (activityError) {
        notify(
          `Payment saved, but the activity log failed: ${activityError.message || "unknown error"}`,
          "warning",
        );
      }
    } catch (paymentError) {
      notify(
        paymentError.response?.data?.message ||
          paymentError.response?.data?.error ||
          paymentError.message ||
          "Student fee payment could not be saved.",
        "error",
      );
    } finally {
      setFeeSaving(false);
    }
  };

  const handleMobileMoneyTopUp = async (event) => {
    event.preventDefault();
    const normalizedPhone = mobilePhone.replace(/[\s-]/g, "");
    if (!/^\+?[0-9]{9,15}$/.test(normalizedPhone)) {
      notify("Enter a valid mobile money phone number.", "error");
      return;
    }
    if (!demoReference.trim()) {
      notify("Enter the demo PIN or payment reference to continue.", "error");
      return;
    }
    const providerName = mobileProvider === "mtn" ? "MTN MoMo" : "Airtel Money";
    const receipt = {
      _id: `DEMO-${Date.now()}`,
      paymentDate: new Date().toISOString(),
      plan: `${planDays} Days`,
      amount: null,
      method: providerName,
      reference: `Demo receipt · ${normalizedPhone.slice(-4)}`,
      status: "demo-confirmed",
      daysAdded: Number(planDays),
      demo: true,
    };
    try {
      addSubscriptionDemoDays(Number(planDays), receipt);
      setNow(Date.now());
      setUser((current) => ({ ...current, subscription_active: true }));
      setDemoReference("");
      try {
        await logActivity(
          `Recorded a ${planDays}-day demo subscription top-up via ${providerName}.`,
        );
        notify(`${planDays} subscription days added. Receipt ${receipt._id}.`);
      } catch (activityError) {
        notify(
          `Top-up saved, but the activity log failed: ${activityError.message || "unknown error"}`,
          "warning",
        );
      }
    } catch (topUpError) {
      notify(topUpError.message || "The subscription top-up could not be applied.", "error");
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!reference.trim()) {
      setError("Enter the payment reference before continuing.");
      return;
    }
    if (!user?.school_id) {
      setError("School information is unavailable; payment details were not submitted.");
      return;
    }
    setError("");
    setMessage("");
    setLoading(true);
    try {
      const response = await apiRequest.put(
        `/api/admin/update-subscription/${user.school_id}`,
        { plan, amount: PLAN_COSTS[plan], method, reference: reference.trim() },
      );
      setUser((current) => ({
        ...current,
        subscription_plan: plan,
        subscription_active: true,
      }));
      if (response.data?.transaction?.expiryDate) {
        setSubscriptionExpiry(response.data.transaction.expiryDate);
        setNow(Date.now());
      }
      setMessage(response.data.message || "Payment reference recorded.");
      setReference("");
      setDialogOpen(false);
      await fetchPayments();
    } catch (requestError) {
      setError(
        requestError.response?.data?.error ||
          requestError.response?.data?.message ||
          "Payment details could not be recorded.",
      );
    } finally {
      setLoading(false);
    }
  };

  const currentPlan = user?.subscription_plan || "basic";
  const allTransactions = [
    ...(Array.isArray(subscriptionDemo?.transactions)
      ? subscriptionDemo.transactions
      : []),
    ...payments,
  ].sort(
    (left, right) =>
      new Date(right.paymentDate || 0).getTime() -
      new Date(left.paymentDate || 0).getTime(),
  );

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Header
        title="Fees & Finance"
        subtitle="Set class fees, record student payments, and manage the school subscription."
      />
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError("")}>{error}</Alert>}
      {message && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setMessage("")}>{message}</Alert>}

      {!isHeadteacher ? (
        <Alert severity="info">Fees and subscription management are available to school administrators.</Alert>
      ) : (
        <Stack spacing={3}>
          <Card sx={{ borderRadius: 3, p: { xs: 2, md: 3 } }}>
            <Stack
              direction={{ xs: "column", sm: "row" }}
              spacing={2}
              justifyContent="space-between"
              alignItems={{ sm: "center" }}
              sx={{ mb: 2 }}
            >
              <Box>
                <Typography variant="h6" fontWeight={800}>Class Fee Requirements</Typography>
                <Typography variant="body2" color="text.secondary">
                  Set tuition and required fees per configured class.
                </Typography>
              </Box>
              <Button variant="contained" onClick={handleSaveFeeStructure}>
                Save Fee Structure
              </Button>
            </Stack>
            <TableContainer sx={{ border: 1, borderColor: "divider", borderRadius: 2 }}>
              <Table size="small" sx={{ minWidth: 560 }}>
                <TableHead>
                  <TableRow>
                    <TableCell>Class</TableCell>
                    <TableCell>Level</TableCell>
                    <TableCell align="right">Required Fees (UGX)</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {classes.map((schoolClass) => {
                    const key = schoolClass.id || schoolClass._id || schoolClass.name;
                    return (
                      <TableRow key={key}>
                        <TableCell sx={{ fontWeight: 700 }}>{schoolClass.name}</TableCell>
                        <TableCell>{schoolClass.level || "—"}</TableCell>
                        <TableCell align="right">
                          <TextField
                            size="small"
                            type="number"
                            value={feeDraft[key] ?? ""}
                            inputProps={{ min: 0, step: 1000 }}
                            onChange={(event) =>
                              setFeeDraft((current) => ({ ...current, [key]: event.target.value }))
                            }
                            sx={{ maxWidth: 220 }}
                          />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {!classes.length && (
                    <TableRow>
                      <TableCell colSpan={3} align="center" sx={{ py: 4 }}>
                        No classes are configured in School Settings.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Card>

          <Card sx={{ borderRadius: 3, p: { xs: 2, md: 3 } }}>
            <Typography variant="h6" fontWeight={800} sx={{ mb: 0.5 }}>
              Record Student Fee Payment
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Choose a student, enter the amount received, and the remaining balance will update in the ledger.
            </Typography>
            <Box component="form" onSubmit={handleRecordStudentPayment}>
              <Grid container spacing={2} alignItems="center">
                <Grid item xs={12} md={5}>
                  <Autocomplete
                    options={students}
                    value={selectedStudent}
                    inputValue={studentSearch}
                    getOptionLabel={(student) =>
                      `${student.name || "Student"} · ${student.admissionNumber || student.classLevel || ""}`
                    }
                    isOptionEqualToValue={(option, value) =>
                      String(option._id || option.id) === String(value._id || value.id)
                    }
                    onInputChange={(event, value) => setStudentSearch(value)}
                    onChange={(event, value) => setSelectedStudent(value)}
                    renderInput={(params) => (
                      <TextField {...params} label="Search / select student" />
                    )}
                  />
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                  <TextField
                    fullWidth
                    label="Amount Paid (UGX)"
                    type="number"
                    value={amountPaid}
                    onChange={(event) => setAmountPaid(event.target.value)}
                    inputProps={{ min: 1, max: selectedBalance, step: 500 }}
                    disabled={!selectedStudent}
                  />
                </Grid>
                <Grid item xs={12} sm={6} md={2}>
                  <Paper variant="outlined" sx={{ p: 1.5 }}>
                    <Typography variant="caption" color="text.secondary">Fee Balance</Typography>
                    <Typography fontWeight={800}>
                      {selectedBalance.toLocaleString()} UGX
                    </Typography>
                  </Paper>
                </Grid>
                <Grid item xs={12} md={2}>
                  <Button
                    fullWidth
                    type="submit"
                    variant="contained"
                    disabled={!selectedStudent || feeSaving || selectedBalance <= 0}
                  >
                    {feeSaving ? "Saving..." : "Record Payment"}
                  </Button>
                </Grid>
                {selectedStudent && (
                  <Grid item xs={12}>
                    <Typography variant="body2" color="text.secondary">
                      Required: {selectedFeeTotal.toLocaleString()} UGX · Paid: {selectedPaidTotal.toLocaleString()} UGX · Class: {selectedClass?.name || "Unassigned"}
                    </Typography>
                  </Grid>
                )}
              </Grid>
            </Box>
          </Card>

          <Card sx={{ borderRadius: 3, p: { xs: 2, md: 3 } }}>
            <Stack
              direction={{ xs: "column", sm: "row" }}
              justifyContent="space-between"
              alignItems={{ sm: "center" }}
              spacing={1}
              sx={{ mb: 2 }}
            >
              <Box>
                <Typography variant="h6" fontWeight={800}>Student Fee Ledger</Typography>
                <Typography variant="body2" color="text.secondary">
                  Current class fee, payments received, and remaining student balances.
                </Typography>
              </Box>
            </Stack>
            <TableContainer sx={{ border: 1, borderColor: "divider", borderRadius: 2 }}>
              <Table size="small" sx={{ minWidth: 760 }}>
                <TableHead>
                  <TableRow>
                    <TableCell>Student</TableCell>
                    <TableCell>Class</TableCell>
                    <TableCell align="right">Required</TableCell>
                    <TableCell align="right">Paid</TableCell>
                    <TableCell align="right">Fee Balance</TableCell>
                    <TableCell>Status</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {feeRows.map((row) => (
                    <TableRow key={row.studentId} hover>
                      <TableCell>
                        <Typography fontWeight={600}>{row.student.name || "—"}</Typography>
                        <Typography variant="caption" color="text.secondary">
                          {row.student.admissionNumber || "No admission number"}
                        </Typography>
                      </TableCell>
                      <TableCell>{row.className || "—"}</TableCell>
                      <TableCell align="right">{row.required.toLocaleString()} UGX</TableCell>
                      <TableCell align="right">{row.paid.toLocaleString()} UGX</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>
                        {row.balance.toLocaleString()} UGX
                      </TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          label={
                            row.required <= 0
                              ? "Not Set"
                              : row.balance <= 0
                                ? "Paid"
                                : row.paid > 0
                                  ? "Partial"
                                  : "Pending"
                          }
                          color={
                            row.required <= 0
                              ? "default"
                              : row.balance <= 0
                                ? "success"
                                : row.paid > 0
                                  ? "warning"
                                  : "default"
                          }
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                  {!feeRows.length && (
                    <TableRow>
                      <TableCell colSpan={6} align="center" sx={{ py: 4 }}>
                        {contextStudents.length ? "No students found." : "Loading student records..."}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Card>

          <Card sx={{ borderRadius: 3, p: { xs: 2, md: 3 } }}>
            <Stack
              direction={{ xs: "column", md: "row" }}
              spacing={2}
              justifyContent="space-between"
              alignItems={{ md: "center" }}
              sx={{ mb: 2 }}
            >
              <Stack direction="row" spacing={2} alignItems="center">
                <SavingsOutlinedIcon color="primary" />
                <Box>
                  <Typography variant="h6" fontWeight={800}>
                    Pay / Top Up Subscription via Mobile Money
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Current Edupulse plan: {PLAN_LABELS[currentPlan] || currentPlan} · {user?.subscription_active ? "Active" : "Action required"}
                  </Typography>
                </Box>
              </Stack>
              <Paper
                variant="outlined"
                sx={{
                  px: 2,
                  py: 1,
                  textAlign: "center",
                  borderColor: daysRemaining <= 7 ? "warning.main" : "primary.main",
                }}
              >
                <Typography variant="h5" fontWeight={900} color={daysRemaining <= 7 ? "warning.main" : "primary.main"}>
                  {daysRemaining} Days
                </Typography>
                <Typography variant="caption" color="text.secondary">Until plan expiry</Typography>
              </Paper>
            </Stack>
            <Alert severity="info" sx={{ mb: 2 }}>
              Demo mode accepts a non-empty test PIN/reference and updates the local expiry balance. It does not initiate a real Mobile Money charge; connect a provider checkout before production use.
            </Alert>
            <Box component="form" onSubmit={handleMobileMoneyTopUp}>
              <Grid container spacing={2} alignItems="center">
                <Grid item xs={12} sm={6} md={3}>
                  <FormControl fullWidth>
                    <InputLabel id="mobile-provider-label">Provider</InputLabel>
                    <Select
                      labelId="mobile-provider-label"
                      label="Provider"
                      value={mobileProvider}
                      onChange={(event) => setMobileProvider(event.target.value)}
                    >
                      <MenuItem value="mtn">MTN MoMo</MenuItem>
                      <MenuItem value="airtel">Airtel Money</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                  <TextField
                    fullWidth
                    label="Phone Number"
                    value={mobilePhone}
                    onChange={(event) => setMobilePhone(event.target.value)}
                    inputProps={{ inputMode: "tel", maxLength: 18 }}
                  />
                </Grid>
                <Grid item xs={12} sm={6} md={2}>
                  <FormControl fullWidth>
                    <InputLabel id="plan-days-label">Plan Days</InputLabel>
                    <Select
                      labelId="plan-days-label"
                      label="Plan Days"
                      value={planDays}
                      onChange={(event) => setPlanDays(Number(event.target.value))}
                    >
                      <MenuItem value={30}>30 Days</MenuItem>
                      <MenuItem value={90}>90 Days</MenuItem>
                      <MenuItem value={365}>365 Days</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                  <TextField
                    fullWidth
                    required
                    label="Demo PIN / Reference"
                    type="password"
                    value={demoReference}
                    onChange={(event) => setDemoReference(event.target.value)}
                    inputProps={{ maxLength: 80 }}
                  />
                </Grid>
                <Grid item xs={12} md={1}>
                  <Button fullWidth type="submit" variant="contained" startIcon={<PhoneAndroidOutlinedIcon />}>
                    Top Up
                  </Button>
                </Grid>
              </Grid>
            </Box>
            <Stack
              direction={{ xs: "column", sm: "row" }}
              spacing={1}
              justifyContent="space-between"
              sx={{ mt: 2 }}
            >
              <Typography variant="caption" color="text.secondary">
                Expiry: {subscriptionDemo?.expiresAt ? new Date(subscriptionDemo.expiresAt).toLocaleDateString() : "Not set"}
              </Typography>
              <Button variant="outlined" onClick={() => setDialogOpen(true)}>
                Record Manual Plan Payment
              </Button>
            </Stack>
          </Card>

          <Card sx={{ borderRadius: 3, p: { xs: 2, md: 3 } }}>
            <Stack
              direction={{ xs: "column", sm: "row" }}
              spacing={1}
              alignItems={{ sm: "center" }}
              justifyContent="space-between"
              sx={{ mb: 2 }}
            >
              <Box>
                <Typography variant="h6" fontWeight={800}>Transaction Audit History</Typography>
                <Typography variant="body2" color="text.secondary">
                  Read-only subscription receipts and recorded payment references.
                </Typography>
              </Box>
              <Button onClick={fetchPayments} disabled={loadingHistory}>
                {loadingHistory ? "Refreshing..." : "Refresh"}
              </Button>
            </Stack>
            <TableContainer sx={{ border: 1, borderColor: "divider", borderRadius: 2 }}>
              <Table size="small" sx={{ minWidth: 820 }}>
                <TableHead>
                  <TableRow>
                    <TableCell>Transaction ID</TableCell>
                    <TableCell>Date</TableCell>
                    <TableCell>Plan</TableCell>
                    <TableCell>Amount</TableCell>
                    <TableCell>Method</TableCell>
                    <TableCell>Reference</TableCell>
                    <TableCell>Status</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {allTransactions.map((payment) => (
                    <TableRow key={payment._id || payment.id} hover>
                      <TableCell sx={{ fontFamily: "monospace" }}>
                        {payment._id ? `${payment._id.slice(0, 12)}…` : payment.id || "Unavailable"}
                      </TableCell>
                      <TableCell>
                        {payment.paymentDate ? new Date(payment.paymentDate).toLocaleDateString() : "—"}
                      </TableCell>
                      <TableCell>{PLAN_LABELS[payment.plan] || payment.plan}</TableCell>
                      <TableCell>
                        {payment.demo
                          ? "Demo · not charged"
                          : `${Number(payment.amount || 0).toLocaleString()} UGX`}
                      </TableCell>
                      <TableCell>{METHOD_LABELS[payment.method] || payment.method || "Manual"}</TableCell>
                      <TableCell>{payment.reference || "—"}</TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          variant="outlined"
                          color={
                            payment.demo || payment.status === "verified"
                              ? "success"
                              : payment.status === "failed"
                                ? "error"
                                : "warning"
                          }
                          label={
                            payment.demo
                              ? "Demo receipt"
                              : payment.status === "recorded"
                                ? "Recorded"
                                : payment.status || "Recorded"
                          }
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                  {!allTransactions.length && (
                    <TableRow>
                      <TableCell colSpan={7} align="center" sx={{ py: 5, color: "text.secondary" }}>
                        {loadingHistory ? "Loading transaction history..." : "No subscription transactions recorded yet."}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Card>
        </Stack>
      )}

      <Dialog open={isHeadteacher && dialogOpen} onClose={() => !loading && setDialogOpen(false)} fullWidth maxWidth="sm">
        <Box component="form" onSubmit={handleSubmit}>
          <DialogTitle>Pay Subscription</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              <DialogContentText>
                Enter the reference for an offline payment. This form records a reference; it does not charge a payment method.
              </DialogContentText>
              <FormControl fullWidth>
                <InputLabel id="billing-plan-label">Plan</InputLabel>
                <Select
                  labelId="billing-plan-label"
                  label="Plan"
                  value={plan}
                  onChange={(event) => setPlan(event.target.value)}
                >
                  {Object.entries(PLAN_COSTS).map(([name, cost]) => (
                    <MenuItem key={name} value={name}>
                      {PLAN_LABELS[name]} — {cost.toLocaleString()} UGX
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <FormControl fullWidth>
                <InputLabel id="billing-method-label">Payment method</InputLabel>
                <Select
                  labelId="billing-method-label"
                  label="Payment method"
                  value={method}
                  onChange={(event) => setMethod(event.target.value)}
                >
                  <MenuItem value="mobile_money">Mobile Money</MenuItem>
                  <MenuItem value="card">Card</MenuItem>
                  <MenuItem value="bank_transfer">Bank Transfer</MenuItem>
                </Select>
              </FormControl>
              <TextField
                required
                fullWidth
                label="Payment reference / transaction ID"
                value={reference}
                onChange={(event) => setReference(event.target.value)}
                inputProps={{ maxLength: 120 }}
              />
              <Typography variant="body2" fontWeight={700}>
                Amount to record: {PLAN_COSTS[plan].toLocaleString()} UGX
              </Typography>
              {error && <Alert severity="error">{error}</Alert>}
            </Stack>
          </DialogContent>
          <DialogActions sx={{ p: 2.5 }}>
            <Button onClick={() => setDialogOpen(false)} disabled={loading}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={loading}>
              {loading ? "Recording..." : "Submit Reference"}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>
      <Snackbar
        open={toast.open}
        autoHideDuration={5000}
        onClose={() => setToast((current) => ({ ...current, open: false }))}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert
          severity={toast.severity}
          variant="filled"
          onClose={() => setToast((current) => ({ ...current, open: false }))}
        >
          {toast.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default Fees;
