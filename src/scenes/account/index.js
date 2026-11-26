import { useContext, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  Chip,
  Divider,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Grid,
  LinearProgress,
  Stack,
  Switch,
  Tab,
  Tabs,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import SecurityOutlinedIcon from "@mui/icons-material/SecurityOutlined";
import SchoolOutlinedIcon from "@mui/icons-material/SchoolOutlined";
import TuneOutlinedIcon from "@mui/icons-material/TuneOutlined";
import HistoryOutlinedIcon from "@mui/icons-material/HistoryOutlined";
import VerifiedUserOutlinedIcon from "@mui/icons-material/VerifiedUserOutlined";
import Header from "../../components/Header";
import { apiRequest } from "../../api";
import { AuthContext } from "../../context/AuthContext";
import { useSchool } from "../../context/SchoolContext";
import { uploadImageFile } from "../../utils/imageUpload";

const defaultPreferences = {
  twoFactorEnabled: false,
  emailNotifications: true,
  smsNotifications: false,
  systemNotifications: true,
};
const capitalizeFirst = (value) => {
  const trimmed = String(value || "").trim();
  return trimmed ? `${trimmed.charAt(0).toUpperCase()}${trimmed.slice(1)}` : "";
};
const formatSchoolName = (value) => {
  const normalized = String(value || "").trim().toLowerCase();
  return normalized ? `${normalized.charAt(0).toUpperCase()}${normalized.slice(1)}` : "";
};

const Account = () => {
  const { user, setUser } = useContext(AuthContext);
  const {
    schoolProfile,
    updateSchoolProfile,
    activityLogs,
    refreshActivityLogs,
  } = useSchool();
  const [activeTab, setActiveTab] = useState(0);
  const [profile, setProfile] = useState({
    name: user?.name || "",
    email: user?.email || "",
    phone: user?.phone || "",
    avatar: "",
    signature: schoolProfile.headteacherSignature || "",
  });
  const [schoolForm, setSchoolForm] = useState(schoolProfile);
  const [preferences, setPreferences] = useState(defaultPreferences);
  const [password, setPassword] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [saving, setSaving] = useState(false);
  const [loadingSettings, setLoadingSettings] = useState(true);
  const [message, setMessage] = useState(null);
  const [otpDialogOpen, setOtpDialogOpen] = useState(false);
  const [demoOtp, setDemoOtp] = useState("");
  const [otpValue, setOtpValue] = useState("");
  const [pendingTwoFactor, setPendingTwoFactor] = useState(null);

  const role = user?.role || "";
  const isHeadteacher = ["headteacher", "admin", "super-admin"].includes(role);
  const roleLabel = {
    "super-admin": "Admin",
    admin: "Admin",
    headteacher: "Headteacher",
    teacher: "Teacher",
    student: "Parent",
    parent: "Parent",
  }[role] || role;
  useEffect(() => {
    let active = true;
    if (!user?.id && !user?._id) {
      setLoadingSettings(false);
      return undefined;
    }

    setLoadingSettings(true);
    apiRequest
      .get("/api/admin/account-settings")
      .then((response) => {
        if (!active) return;
        const settings = response.data || {};
        setProfile((current) => ({
          ...current,
          name: user?.name || current.name,
          email: user?.email || current.email,
          phone: user?.phone || current.phone,
          avatar: settings.avatar || "",
          signature:
            settings.schoolProfile?.headteacherSignature ||
            current.signature ||
            "",
        }));
        setPreferences({ ...defaultPreferences, ...(settings.preferences || {}) });
        if (settings.schoolProfile) {
          setSchoolForm((current) => ({ ...current, ...settings.schoolProfile }));
          if (isHeadteacher) {
            try {
              updateSchoolProfile(settings.schoolProfile);
            } catch (error) {
              setMessage({
                severity: "warning",
                text: "Saved school details were fetched but could not be applied to this session.",
              });
            }
          }
        }
      })
      .catch((error) => {
        if (!active) return;
        setMessage({
          severity: "error",
          text:
            error.response?.data?.error ||
            error.response?.data?.message ||
            "Account settings could not be loaded from the server.",
        });
      })
      .finally(() => {
        if (active) setLoadingSettings(false);
      });

    return () => {
      active = false;
    };
  }, [
    user?.id,
    user?._id,
    user?.name,
    user?.email,
    user?.phone,
    isHeadteacher,
    updateSchoolProfile,
  ]);

  const handleProfileSave = async (event) => {
    event.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const response = await apiRequest.put("/api/admin/update-profile", {
        name: capitalizeFirst(profile.name),
        email: profile.email.trim(),
        phone: profile.phone.trim(),
        avatar: profile.avatar,
      });
      const updatedUser = response.data.user;
      if (!updatedUser) {
        throw new Error(response.data?.message || "The profile response was incomplete.");
      }
      setUser((current) => ({ ...current, ...updatedUser }));
      setProfile((current) => ({
        ...current,
        ...updatedUser,
        name: capitalizeFirst(updatedUser.name || profile.name),
      }));
      if (isHeadteacher) {
        const headteacherName = capitalizeFirst(profile.name);
        try {
          const settingsResponse = await apiRequest.put("/api/admin/account-settings", {
            schoolProfile: {
              headteacherName,
              headteacherSignature: profile.signature || "",
            },
          });
          updateSchoolProfile(settingsResponse.data?.schoolProfile || {
            headteacherName,
            headteacherSignature: profile.signature || "",
          });
          setSchoolForm((current) => ({
            ...current,
            ...(settingsResponse.data?.schoolProfile || {}),
            headteacherName,
            headteacherSignature: profile.signature || "",
          }));
        } catch (signatureError) {
          setMessage({
            severity: "warning",
            text:
              signatureError.response?.data?.error ||
              signatureError.response?.data?.message ||
              "Profile saved, but the headteacher name/signature could not be saved.",
          });
          return;
        }
      }
      try {
        await refreshActivityLogs();
      } catch (activityError) {
        setMessage({
          severity: "warning",
          text: `Profile saved, but activity logs could not be refreshed: ${activityError.message || "unknown error"}`,
        });
        return;
      }
      setMessage({ severity: "success", text: "Profile updated successfully." });
    } catch (error) {
      setMessage({
        severity: "error",
        text:
          error.response?.data?.error ||
          error.response?.data?.message ||
          "Profile could not be updated.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordSave = async (event) => {
    event.preventDefault();
    if (password.newPassword !== password.confirmPassword) {
      setMessage({ severity: "error", text: "The new passwords do not match." });
      return;
    }
    if (password.newPassword.length < 8) {
      setMessage({ severity: "error", text: "Use at least 8 characters for the new password." });
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      await apiRequest.put("/api/admin/change-password", {
        currentPassword: password.currentPassword,
        newPassword: password.newPassword,
      });
      setPassword({ currentPassword: "", newPassword: "", confirmPassword: "" });
      try {
        await refreshActivityLogs();
        setMessage({ severity: "success", text: "Password changed successfully." });
      } catch (activityError) {
        setMessage({
          severity: "warning",
          text: `Password changed, but activity logs could not be refreshed: ${activityError.message || "unknown error"}`,
        });
      }
    } catch (error) {
      setMessage({
        severity: "error",
        text:
          error.response?.data?.error ||
          error.response?.data?.message ||
          "Password could not be changed.",
      });
    } finally {
      setSaving(false);
    }
  };

  const persistPreferences = async (
    nextPreferences,
    successText = "Account preference saved.",
  ) => {
    setSaving(true);
    setMessage(null);
    try {
      const response = await apiRequest.put("/api/admin/account-settings", {
        preferences: nextPreferences,
      });
      setPreferences({ ...defaultPreferences, ...(response.data.preferences || {}) });
      try {
        await refreshActivityLogs();
      } catch (activityError) {
        setMessage({
          severity: "warning",
          text: `Preference saved, but activity logs could not be refreshed: ${activityError.message || "unknown error"}`,
        });
        return true;
      }
      setMessage({ severity: "success", text: successText });
      return true;
    } catch (error) {
      setMessage({
        severity: "error",
        text:
          error.response?.data?.error ||
          error.response?.data?.message ||
          "The preference could not be saved on the server.",
      });
      return false;
    } finally {
      setSaving(false);
    }
  };

  const beginTwoFactorUpdate = (enabled) => {
    try {
      if (!window.crypto?.getRandomValues) {
        throw new Error("Secure random generation is unavailable in this browser.");
      }
      const randomValue = new Uint32Array(1);
      window.crypto.getRandomValues(randomValue);
      setDemoOtp(String(randomValue[0] % 1000000).padStart(6, "0"));
      setOtpValue("");
      setPendingTwoFactor(enabled);
      setOtpDialogOpen(true);
    } catch (otpError) {
      setMessage({
        severity: "error",
        text: otpError.message || "Two-factor setup could not be started.",
      });
    }
  };

  const handleVerifyTwoFactor = async () => {
    if (otpValue.trim() !== demoOtp) {
      setMessage({ severity: "error", text: "The verification code is incorrect." });
      return;
    }
    const saved = await persistPreferences({
      ...preferences,
      twoFactorEnabled: pendingTwoFactor,
    }, `Two-factor authentication ${pendingTwoFactor ? "enabled" : "disabled"} in Demo Mode.`);
    if (saved) {
      setOtpDialogOpen(false);
      setPendingTwoFactor(null);
      setDemoOtp("");
      setOtpValue("");
    }
  };

  const handleSchoolSave = async (event) => {
    event.preventDefault();
    const formattedName = formatSchoolName(schoolForm.name);
    if (!formattedName || !schoolForm.admissionPrefix.trim()) {
      setMessage({ severity: "error", text: "School name and admission prefix are required." });
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      const response = await apiRequest.put("/api/admin/account-settings", {
        schoolProfile: {
          name: formattedName,
          schoolId: (schoolForm.schoolId || "").trim(),
          address: (schoolForm.address || "").trim(),
          email: (schoolForm.email || "").trim(),
          tel: (schoolForm.tel || "").trim(),
          logo: schoolForm.logo || "",
          headteacherName: schoolForm.headteacherName || "",
          headteacherSignature: schoolForm.headteacherSignature || "",
          admissionPrefix: schoolForm.admissionPrefix.trim().toUpperCase(),
        },
      });
      const savedSchoolProfile = response.data.schoolProfile;
      if (!savedSchoolProfile) {
        throw new Error(response.data?.message || "The school profile response was incomplete.");
      }
      updateSchoolProfile({
        ...savedSchoolProfile,
      });
      setSchoolForm(savedSchoolProfile);
      setUser((current) => ({ ...current, school_name: savedSchoolProfile.name }));
      try {
        await refreshActivityLogs();
      } catch (activityError) {
        setMessage({
          severity: "warning",
          text: `School details saved, but activity logs could not be refreshed: ${activityError.message || "unknown error"}`,
        });
        return;
      }
      setMessage({
        severity: "success",
        text: "School details saved and shared across school scenes.",
      });
    } catch (error) {
      setMessage({
        severity: "error",
        text:
          error.response?.data?.error ||
          error.response?.data?.message ||
          error.message ||
          "School details could not be saved.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleImageUpload = async (event, field, updateValue) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setMessage(null);
    try {
      const imageData = await uploadImageFile(file);
      updateValue((current) => ({ ...current, [field]: imageData }));
    } catch (uploadError) {
      setMessage({
        severity: "error",
        text: uploadError.message || `${field} image could not be uploaded.`,
      });
    } finally {
      event.target.value = "";
    }
  };

  const tabs = useMemo(
    () => [
      { label: "Profile", icon: <PersonOutlineIcon /> },
      { label: "Security", icon: <SecurityOutlinedIcon /> },
      ...(isHeadteacher ? [{ label: "School Details", icon: <SchoolOutlinedIcon /> }] : []),
      { label: "Preferences & Notifications", icon: <TuneOutlinedIcon /> },
      ...(isHeadteacher ? [{ label: "Activity Logs", icon: <HistoryOutlinedIcon /> }] : []),
    ],
    [isHeadteacher],
  );
  const selectedTab = tabs[activeTab]?.label || "Profile";

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Header title="Account Settings" subtitle="Manage your profile, security, and school preferences." />
      {message && (
        <Alert severity={message.severity} sx={{ mb: 2 }} onClose={() => setMessage(null)}>
          {message.text}
        </Alert>
      )}
      {loadingSettings && (
        <LinearProgress sx={{ mb: 2, borderRadius: 99 }} />
      )}
      <Card sx={{ borderRadius: 3, mb: 3, p: { xs: 2, md: 3 } }}>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={2} alignItems="center">
          <Avatar src={profile.avatar || undefined} sx={{ width: 72, height: 72, bgcolor: "primary.main", fontSize: 28 }}>
            {profile.name?.charAt(0)?.toUpperCase() || "E"}
          </Avatar>
          <Box sx={{ flex: 1, textAlign: { xs: "center", sm: "left" } }}>
            <Typography variant="h5" fontWeight={800}>{profile.name || "Account"}</Typography>
            <Typography color="text.secondary">{profile.email}</Typography>
          </Box>
          <Chip label={roleLabel} color="primary" variant="outlined" />
        </Stack>
      </Card>

      <Card sx={{ borderRadius: 3, overflow: "hidden" }}>
        <Tabs
          value={activeTab}
          onChange={(event, value) => setActiveTab(value)}
          variant="scrollable"
          scrollButtons="auto"
          allowScrollButtonsMobile
          sx={{ borderBottom: 1, borderColor: "divider", px: { xs: 1, md: 2 } }}
        >
          {tabs.map((tab) => (
            <Tab key={tab.label} icon={tab.icon} iconPosition="start" label={tab.label} />
          ))}
        </Tabs>
        <Box sx={{ p: { xs: 2, md: 3 } }}>
          {selectedTab === "Profile" && (
            <Box component="form" onSubmit={handleProfileSave}>
              <Stack spacing={2.5}>
                <Typography variant="h6" fontWeight={700}>Profile information</Typography>
                <Grid container spacing={2}>
                  <Grid item xs={12} md={6}>
                    <TextField fullWidth required label="Full name" value={profile.name} onChange={(event) => setProfile((current) => ({ ...current, name: event.target.value }))} />
                  </Grid>
                  <Grid item xs={12} md={6}>
                    <TextField fullWidth required type="email" label="Email" value={profile.email} onChange={(event) => setProfile((current) => ({ ...current, email: event.target.value }))} />
                  </Grid>
                  <Grid item xs={12} md={6}>
                    <TextField fullWidth label="Phone" value={profile.phone} onChange={(event) => setProfile((current) => ({ ...current, phone: event.target.value }))} />
                  </Grid>
                  <Grid item xs={12} md={6}>
                    <Stack direction="row" spacing={2} alignItems="center">
                      <Avatar src={profile.avatar || undefined} sx={{ width: 58, height: 58 }}>
                        {profile.name?.charAt(0)?.toUpperCase() || "E"}
                      </Avatar>
                      <Button component="label" variant="outlined">
                        Upload profile picture
                        <input
                          hidden
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          onChange={(event) =>
                            handleImageUpload(event, "avatar", setProfile)
                          }
                        />
                      </Button>
                    </Stack>
                  </Grid>
                  {isHeadteacher && (
                    <Grid item xs={12}>
                      <Stack
                        direction={{ xs: "column", sm: "row" }}
                        spacing={2}
                        alignItems={{ sm: "center" }}
                      >
                        {profile.signature ? (
                          <Box
                            component="img"
                            src={profile.signature}
                            alt="Headteacher signature preview"
                            sx={{
                              width: 180,
                              height: 70,
                              objectFit: "contain",
                              border: 1,
                              borderColor: "divider",
                              borderRadius: 1,
                              p: 1,
                            }}
                          />
                        ) : (
                          <Box
                            sx={{
                              width: 180,
                              height: 70,
                              border: 1,
                              borderColor: "divider",
                              borderRadius: 1,
                              display: "grid",
                              placeItems: "center",
                              color: "text.secondary",
                            }}
                          >
                            Signature preview
                          </Box>
                        )}
                        <Box>
                          <Button component="label" variant="outlined">
                            Upload Headteacher Signature
                            <input
                              hidden
                              type="file"
                              accept="image/png,image/jpeg,image/webp,image/gif"
                              onChange={(event) =>
                                handleImageUpload(event, "signature", setProfile)
                              }
                            />
                          </Button>
                          <Typography variant="caption" display="block" color="text.secondary" sx={{ mt: 0.5 }}>
                            Used on issued O-Level and A-Level report cards.
                          </Typography>
                        </Box>
                      </Stack>
                    </Grid>
                  )}
                </Grid>
                <Box><Button type="submit" variant="contained" disabled={saving}>{saving ? "Saving..." : "Save Profile"}</Button></Box>
              </Stack>
            </Box>
          )}

          {selectedTab === "Security" && (
            <Stack spacing={3}>
              <Box component="form" onSubmit={handlePasswordSave}>
                <Stack spacing={2}>
                  <Typography variant="h6" fontWeight={700}>Change password</Typography>
                  <TextField required type="password" label="Current password" value={password.currentPassword} onChange={(event) => setPassword((current) => ({ ...current, currentPassword: event.target.value }))} />
                  <TextField required type="password" label="New password" value={password.newPassword} onChange={(event) => setPassword((current) => ({ ...current, newPassword: event.target.value }))} inputProps={{ minLength: 8 }} />
                  <TextField required type="password" label="Confirm new password" value={password.confirmPassword} onChange={(event) => setPassword((current) => ({ ...current, confirmPassword: event.target.value }))} inputProps={{ minLength: 8 }} />
                  <Box><Button type="submit" variant="contained" disabled={saving}>{saving ? "Updating..." : "Update Password"}</Button></Box>
                </Stack>
              </Box>
              <Divider />
              <FormControlLabel
                control={
                  <Switch
                    checked={preferences.twoFactorEnabled}
                    disabled={saving || loadingSettings}
                    onChange={(event) => beginTwoFactorUpdate(event.target.checked)}
                  />
                }
                label="Two-factor authentication"
              />
              <Alert severity="info">
                Demo Mode: an OTP verification challenge is required before the account preference is saved. The displayed demo code is not delivered by SMS or email; production enforcement requires a server-side authenticator and delivery provider.
              </Alert>
            </Stack>
          )}

          {selectedTab === "School Details" && isHeadteacher && (
            <Box component="form" onSubmit={handleSchoolSave}>
              <Stack spacing={2.5}>
                <Typography variant="h6" fontWeight={700}>School profile</Typography>
                <Grid container spacing={2}>
                  <Grid item xs={12} md={6}><TextField fullWidth required label="School name" value={schoolForm.name || ""} onChange={(event) => setSchoolForm((current) => ({ ...current, name: event.target.value }))} /></Grid>
                  <Grid item xs={12} md={6}><TextField fullWidth required label="School ID" value={schoolForm.schoolId || ""} onChange={(event) => setSchoolForm((current) => ({ ...current, schoolId: event.target.value }))} /></Grid>
                  <Grid item xs={12} md={6}><TextField fullWidth label="Address" value={schoolForm.address || ""} onChange={(event) => setSchoolForm((current) => ({ ...current, address: event.target.value }))} /></Grid>
                  <Grid item xs={12} md={6}><TextField fullWidth type="email" label="School email" value={schoolForm.email || ""} onChange={(event) => setSchoolForm((current) => ({ ...current, email: event.target.value }))} /></Grid>
                  <Grid item xs={12} md={6}><TextField fullWidth label="Tel" value={schoolForm.tel || ""} onChange={(event) => setSchoolForm((current) => ({ ...current, tel: event.target.value }))} /></Grid>
                  <Grid item xs={12} md={6}><TextField fullWidth required label="Default admission number prefix" value={schoolForm.admissionPrefix || ""} onChange={(event) => setSchoolForm((current) => ({ ...current, admissionPrefix: event.target.value }))} /></Grid>
                  <Grid item xs={12} md={6}>
                    <Button component="label" variant="outlined" fullWidth sx={{ height: 56 }}>
                      Upload school logo
                      <input
                        hidden
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        onChange={(event) =>
                          handleImageUpload(event, "logo", setSchoolForm)
                        }
                      />
                    </Button>
                  </Grid>
                  {schoolForm.logo && (
                    <Grid item xs={12} md={6}>
                      <Stack direction="row" spacing={1.5} alignItems="center">
                        <Avatar src={schoolForm.logo} variant="rounded" sx={{ width: 64, height: 64 }} />
                        <Typography variant="body2" color="text.secondary">School logo preview</Typography>
                      </Stack>
                    </Grid>
                  )}
                </Grid>
                <Box><Button type="submit" variant="contained" disabled={saving}>{saving ? "Saving..." : "Save School Details"}</Button></Box>
              </Stack>
            </Box>
          )}

          {selectedTab === "Preferences & Notifications" && (
            <Stack spacing={1}>
              <Typography variant="h6" fontWeight={700} sx={{ mb: 1 }}>Preferences & notifications</Typography>
              {[
                ["emailNotifications", "Email notifications"],
                ["smsNotifications", "SMS notifications"],
                ["systemNotifications", "System alerts"],
              ].map(([key, label]) => (
                <FormControlLabel
                  key={key}
                  control={
                    <Switch
                      checked={preferences[key]}
                      disabled={saving || loadingSettings}
                      onChange={(event) => persistPreferences(
                        { ...preferences, [key]: event.target.checked },
                      )}
                    />
                  }
                  label={label}
                />
              ))}
              <Alert severity="info" sx={{ mt: 1 }}>Preferences are saved to your account. Email and SMS delivery channel settings are not yet connected to a server.</Alert>
            </Stack>
          )}

          {selectedTab === "Activity Logs" && isHeadteacher && (
            <Stack spacing={2}>
              <Stack direction="row" justifyContent="space-between" alignItems="center">
                <Typography variant="h6" fontWeight={700}>Account activity</Typography>
                <Button
                  onClick={async () => {
                    try {
                      await refreshActivityLogs();
                    } catch (activityError) {
                      setMessage({
                        severity: "error",
                        text: activityError.message || "Activity logs could not be refreshed.",
                      });
                    }
                  }}
                  disabled={loadingSettings}
                >
                  Refresh
                </Button>
              </Stack>
              <TableContainer component={Card} variant="outlined">
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Timestamp</TableCell>
                      <TableCell>Activity</TableCell>
                      <TableCell>Person / Actor</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {activityLogs.map((entry, index) => (
                      <TableRow key={entry.id || `${entry.timestamp}-${index}`}>
                        <TableCell>
                          {entry.timestamp
                            ? new Date(entry.timestamp).toLocaleString()
                            : "Timestamp unavailable"}
                        </TableCell>
                        <TableCell>{entry.action || "Activity"}</TableCell>
                        <TableCell>{entry.actor || user?.name || "Account user"}</TableCell>
                      </TableRow>
                    ))}
                    {!activityLogs.length && (
                      <TableRow>
                        <TableCell colSpan={3} align="center" sx={{ py: 3, color: "text.secondary" }}>
                          No account activity has been recorded yet.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            </Stack>
          )}
        </Box>
      </Card>
      <Dialog
        open={otpDialogOpen}
        onClose={() => {
          if (saving) return;
          setOtpDialogOpen(false);
          setPendingTwoFactor(null);
          setOtpValue("");
        }}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>
          Verify to {pendingTwoFactor ? "enable" : "disable"} two-factor authentication
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Alert severity="info">
              Demo Mode: no SMS or email is sent. Enter this one-time code to confirm the preference.
            </Alert>
            <Box sx={{ textAlign: "center" }}>
              <Typography variant="caption" color="text.secondary">
                Demo verification code
              </Typography>
              <Typography
                variant="h4"
                fontWeight={900}
                letterSpacing={5}
                color="primary.main"
              >
                {demoOtp}
              </Typography>
            </Box>
            <TextField
              autoFocus
              fullWidth
              label="One-time verification code"
              value={otpValue}
              onChange={(event) =>
                setOtpValue(event.target.value.replace(/\D/g, "").slice(0, 6))
              }
              inputProps={{ inputMode: "numeric", maxLength: 6 }}
            />
            <Typography variant="caption" color="text.secondary">
              The saved preference is synced to the account service. Enable server-generated OTP delivery and verification before production enforcement.
            </Typography>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button
            onClick={() => {
              setOtpDialogOpen(false);
              setPendingTwoFactor(null);
              setOtpValue("");
            }}
            disabled={saving}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            startIcon={<VerifiedUserOutlinedIcon />}
            onClick={handleVerifyTwoFactor}
            disabled={saving || otpValue.length !== 6}
          >
            {saving ? "Verifying..." : "Verify"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default Account;
