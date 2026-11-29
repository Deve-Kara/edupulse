import { useMemo, useState, useCallback, useEffect } from "react";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  TextField,
  Typography,
  // useTheme,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Grid,
  CircularProgress,
  MenuItem,
} from "@mui/material";
import SchoolOutlinedIcon from "@mui/icons-material/SchoolOutlined";
import { apiRequest } from "../../api";
import { useNavigate } from "react-router-dom";

// Email validation regex
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Error dialog component
const ErrorDialog = ({ open, title, message, onClose }) => (
  <Dialog open={open} onClose={onClose}>
    <DialogTitle>{title}</DialogTitle>
    <DialogContent>{message}</DialogContent>
    <DialogActions>
      <Button onClick={onClose} variant="contained">
        OK
      </Button>
    </DialogActions>
  </Dialog>
);

// Loading dialog component
const LoadingDialog = ({ open, message = "Creating your account..." }) => (
  <Dialog open={open} disableEscapeKeyDown maxWidth="xs" fullWidth>
    <DialogContent
      sx={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: 4,
        gap: 2,
      }}
    >
      <CircularProgress />
      <Typography variant="body1" align="center">
        {message}
      </Typography>
    </DialogContent>
  </Dialog>
);

export default function Signup() {
  const navigate = useNavigate();
  const [formValues, setFormValues] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
    school_name: "",
    schoolType: "",
    phone: "",
    cardNumber: "",
    expiry: "",
    cvv: "",
    nameOnCard: "",
    location: "",
    plan: "",
  });
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorDialog, setErrorDialog] = useState({
    open: false,
    title: "",
    message: "",
  });

  const [isPayment, setIsPayment] = useState(false);
  useEffect(() => {
    setIsPayment(false); // Set to true to enable payment fields
  }, []);
  const textFieldSx = {
    "& .MuiOutlinedInput-root": {
      borderRadius: 2,
      backgroundColor: "#ffffff",
      "& fieldset": {
        borderColor: "#cbd5e1",
      },
      "&:hover fieldset": {
        borderColor: "#94a3b8",
      },
      "&.Mui-focused fieldset": {
        borderColor: "#4f46e5",
      },
    },
    "& .MuiInputLabel-root": {
      color: "#64748b",
    },
    "& .MuiInputLabel-root.Mui-focused": {
      color: "#4f46e5",
    },
  };

  const isFormValid = useMemo(() => {
    const baseValidation =
      formValues.name?.trim() &&
      formValues.email?.trim() &&
      EMAIL_REGEX.test(formValues.email) &&
      formValues.password?.trim() &&
      formValues.password === formValues.confirmPassword &&
      formValues.school_name?.trim() &&
      formValues.schoolType &&
      formValues.phone?.trim();

    if (!isPayment) {
      return baseValidation;
    }

    // Include payment validation when payment is enabled
    return (
      baseValidation &&
      formValues.cardNumber?.trim() &&
      formValues.expiry?.trim() &&
      formValues.cvv?.trim() &&
      formValues.nameOnCard?.trim()
    );
  }, [formValues, isPayment]);

  const handleInputChange = useCallback(
    (e) => {
      const { name, value } = e.target;
      setFormValues((prev) => ({ ...prev, [name]: value }));
      if (fieldErrors[name]) {
        setFieldErrors((prev) => ({ ...prev, [name]: "" }));
      }
    },
    [fieldErrors],
  );

  const validateForm = () => {
    const errors = {};
    if (!formValues.name?.trim()) errors.name = "Name is required";
    if (!formValues.email?.trim()) errors.email = "Email is required";
    else if (!EMAIL_REGEX.test(formValues.email))
      errors.email = "Invalid email format";
    if (!formValues.password?.trim()) errors.password = "Password is required";
    if (formValues.password !== formValues.confirmPassword)
      errors.confirmPassword = "Passwords do not match";
    if (!formValues.school_name?.trim())
      errors.school_name = "School name is required";
    if (!["Primary", "Secondary"].includes(formValues.schoolType))
      errors.schoolType = "Choose a school type";
    if (!formValues.phone?.trim()) errors.phone = "Phone is required";

    // Validate payment fields only if isPayment is true
    if (isPayment) {
      if (!formValues.cardNumber?.trim())
        errors.cardNumber = "Card number is required";
      if (!formValues.expiry?.trim()) errors.expiry = "Expiry date is required";
      if (!formValues.cvv?.trim()) errors.cvv = "CVV is required";
      if (!formValues.nameOnCard?.trim())
        errors.nameOnCard = "Name on card is required";
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsSubmitting(true);
    setError("");

    try {
      const { confirmPassword, ...data } = formValues;
      // Demo payment: just log, no processing
      console.log("Payment details (demo):", {
        cardNumber: data.cardNumber,
        expiry: data.expiry,
        cvv: data.cvv,
        nameOnCard: data.nameOnCard,
      });

      const response = await apiRequest.post(
        "/api/auth/signup-super-admin",
        data,
      );

      if (response.data.message) {
        setErrorDialog({
          open: true,
          title: "Success",
          message: response.data.message + " Please login.",
        });
        // Redirect to login after success
        setTimeout(() => navigate("/login"), 2000);
      } else {
        setError("Signup failed. Please try again.", response.data.error);
      }
    } catch (err) {
      setError(
        err.response?.data?.message || "Signup failed. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        bgcolor: "#f8fafc",
        p: 2,
      }}
    >
      <Card sx={{ maxWidth: 440, width: "100%", p: 4, borderRadius: 3 }}>
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            mb: 2.5,
          }}
        >
          <Avatar
            variant="rounded"
            sx={{
              width: 48,
              height: 48,
              bgcolor: "#4f46e5",
              color: "#fff",
              mb: 1.25,
              borderRadius: 2,
            }}
          >
            <SchoolOutlinedIcon />
          </Avatar>
          <Typography sx={{ fontWeight: 800, color: "#0f172a", fontSize: 20 }}>
            Edupulse
          </Typography>
        </Box>
        <Typography
          variant="h5"
          gutterBottom
          align="center"
          sx={{ color: "#0f172a", fontWeight: 700, mb: 2 }}
        >
          Admin Signup
        </Typography>

        <Box
          component="form"
          onSubmit={handleSubmit}
          sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}
        >
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}

          <Grid container spacing={2}>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Name"
                name="name"
                value={formValues.name}
                onChange={handleInputChange}
                error={!!fieldErrors.name}
                helperText={fieldErrors.name}
                sx={textFieldSx}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Email"
                name="email"
                type="email"
                value={formValues.email}
                onChange={handleInputChange}
                error={!!fieldErrors.email}
                helperText={fieldErrors.email}
                sx={textFieldSx}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Password"
                name="password"
                type="password"
                value={formValues.password}
                onChange={handleInputChange}
                error={!!fieldErrors.password}
                helperText={fieldErrors.password}
                sx={textFieldSx}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Confirm Password"
                name="confirmPassword"
                type="password"
                value={formValues.confirmPassword}
                onChange={handleInputChange}
                error={!!fieldErrors.confirmPassword}
                helperText={fieldErrors.confirmPassword}
                sx={textFieldSx}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="School Name"
                name="school_name"
                value={formValues.school_name}
                onChange={handleInputChange}
                error={!!fieldErrors.school_name}
                helperText={fieldErrors.school_name}
                sx={textFieldSx}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                select
                fullWidth
                required
                label="School Type"
                name="schoolType"
                value={formValues.schoolType}
                onChange={handleInputChange}
                error={!!fieldErrors.schoolType}
                helperText={fieldErrors.schoolType}
                sx={textFieldSx}
              >
                <MenuItem value="Primary">Primary</MenuItem>
                <MenuItem value="Secondary">Secondary</MenuItem>
              </TextField>
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Phone"
                name="phone"
                value={formValues.phone}
                onChange={handleInputChange}
                error={!!fieldErrors.phone}
                helperText={fieldErrors.phone}
                sx={textFieldSx}
              />
            </Grid>
          </Grid>

          {isPayment && (
            <>
              <Typography
                variant="h6"
                gutterBottom
                sx={{ mt: 3, color: "#0f172a" }}
              >
                Payment Information (Demo)
              </Typography>

              <Grid container spacing={2}>
                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    label="Card Number"
                    name="cardNumber"
                    value={formValues.cardNumber}
                    onChange={handleInputChange}
                    error={!!fieldErrors.cardNumber}
                    helperText={fieldErrors.cardNumber}
                    sx={textFieldSx}
                    margin="normal"
                  />
                </Grid>
                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    label="Expiry (MM/YY)"
                    name="expiry"
                    value={formValues.expiry}
                    onChange={handleInputChange}
                    error={!!fieldErrors.expiry}
                    helperText={fieldErrors.expiry}
                    sx={textFieldSx}
                  />
                </Grid>
                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    label="CVV"
                    name="cvv"
                    value={formValues.cvv}
                    onChange={handleInputChange}
                    error={!!fieldErrors.cvv}
                    helperText={fieldErrors.cvv}
                    sx={textFieldSx}
                  />
                </Grid>
                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    label="Name on Card"
                    name="nameOnCard"
                    value={formValues.nameOnCard}
                    onChange={handleInputChange}
                    error={!!fieldErrors.nameOnCard}
                    helperText={fieldErrors.nameOnCard}
                    sx={textFieldSx}
                  />
                </Grid>
              </Grid>
            </>
          )}
          <Box>{isFormValid ? "" : " All fields are required"}</Box>
          <Box mt={3} display="flex" justifyContent="center">
            <Button
              type="submit"
              variant="contained"
              disabled={!isFormValid || isSubmitting}
              fullWidth
              sx={{ minHeight: 44 }}
            >
              {isSubmitting ? "Signing Up..." : "Sign Up"}
            </Button>
          </Box>

          <Box mt={2} display="flex" justifyContent="center">
            <Button
              variant="text"
              onClick={() => navigate("/login")}
              sx={{ color: "#4f46e5" }}
            >
              Already have an account? Login
            </Button>
          </Box>
        </Box>
      </Card>

      <ErrorDialog
        open={errorDialog.open}
        title={errorDialog.title}
        message={errorDialog.message}
        onClose={() => setErrorDialog({ open: false, title: "", message: "" })}
      />

      <LoadingDialog open={isSubmitting} message="Creating your account..." />
    </Box>
  );
}
