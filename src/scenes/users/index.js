import { useCallback, useContext, useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Paper,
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
import { AuthContext } from "../../context/AuthContext";
import { apiRequest } from "../../api";
import Header from "../../components/Header";

const emptyForm = { name: "", email: "", phone: "", password: "" };

const Users = () => {
  const { user } = useContext(AuthContext);
  const [admins, setAdmins] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const fetchAdmins = useCallback(async () => {
    if (!user?.school_id) return;
    try {
      const response = await apiRequest.get(
        `/api/admin/admins/${user.school_id}`,
      );
      setAdmins(response.data.admins || []);
    } catch (requestError) {
      setError(
        requestError.response?.data?.error ||
          requestError.response?.data?.message ||
          "Failed to fetch school administrators.",
      );
    }
  }, [user?.school_id]);

  useEffect(() => {
    fetchAdmins();
  }, [fetchAdmins]);

  const handleSave = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);
    try {
      if (editingId) {
        await apiRequest.put(`/api/admin/update-admin/${editingId}`, {
          name: form.name,
          email: form.email,
          phone: form.phone,
        });
        setMessage("Administrator updated.");
      } else {
        await apiRequest.post("/api/admin/signup-admin", {
          ...form,
          school_name: user.school_name,
        });
        setMessage("Administrator created.");
      }
      setForm(emptyForm);
      setEditingId("");
      await fetchAdmins();
    } catch (requestError) {
      setError(
        requestError.response?.data?.error ||
          requestError.response?.data?.message ||
          "Failed to save administrator.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (admin) => {
    const account = admin.userId || {};
    setEditingId(account._id || "");
    setForm({
      name: account.name || admin.name || "",
      email: account.email || "",
      phone: account.phone || "",
      password: "",
    });
    setError("");
    setMessage("");
  };

  const handleDelete = async (admin) => {
    const accountId = admin.userId?._id;
    if (!accountId || !window.confirm("Delete this administrator account?")) {
      return;
    }
    try {
      await apiRequest.delete(`/api/admin/delete-admin/${accountId}`);
      setMessage("Administrator deleted.");
      await fetchAdmins();
    } catch (requestError) {
      setError(
        requestError.response?.data?.error ||
          requestError.response?.data?.message ||
          "Failed to delete administrator.",
      );
    }
  };

  const roleLabel = (role) => {
    const normalizedRole = String(role || "admin").toLowerCase();
    if (normalizedRole === "super-admin" || normalizedRole === "admin")
      return "Admin";
    if (normalizedRole === "headteacher") return "Headteacher";
    if (normalizedRole === "teacher") return "Teacher";
    if (normalizedRole === "student" || normalizedRole === "parent")
      return "Parent";
    return normalizedRole.charAt(0).toUpperCase() + normalizedRole.slice(1);
  };

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Header
        title="Users"
        subtitle={`Manage administrators for ${user?.school_name || "your school"}.`}
      />

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      {message && (
        <Alert severity="success" sx={{ mb: 2 }}>
          {message}
        </Alert>
      )}

      <Card
        component="form"
        onSubmit={handleSave}
        sx={{ borderRadius: 3, p: { xs: 2, md: 3 }, mb: 3 }}
      >
        <CardContent sx={{ p: 0, "&:last-child": { pb: 0 } }}>
          <Typography variant="h6" fontWeight={700} mb={2}>
            {editingId ? "Edit administrator" : "Add administrator"}
          </Typography>
          <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
            <TextField
              required
              label="Name"
              value={form.name}
              onChange={(event) =>
                setForm((current) => ({ ...current, name: event.target.value }))
              }
            />
            <TextField
              required
              type="email"
              label="Email"
              value={form.email}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  email: event.target.value,
                }))
              }
            />
            <TextField
              required
              label="Phone"
              value={form.phone}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  phone: event.target.value,
                }))
              }
            />
            {!editingId && (
              <TextField
                required
                type="password"
                label="Temporary password"
                value={form.password}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    password: event.target.value,
                  }))
                }
              />
            )}
            <Button type="submit" variant="contained" disabled={loading}>
              {editingId ? "Save changes" : "Add user"}
            </Button>
            {editingId && (
              <Button
                type="button"
                onClick={() => {
                  setEditingId("");
                  setForm(emptyForm);
                }}
              >
                Cancel
              </Button>
            )}
          </Stack>
        </CardContent>
      </Card>

      <Card sx={{ borderRadius: 3, p: { xs: 1, md: 2 } }}>
        <Typography variant="h6" fontWeight={700} sx={{ px: 1, py: 1 }}>
          Administrators
        </Typography>
        <TableContainer component={Paper} sx={{ overflowX: "auto" }}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>Contact</TableCell>
                <TableCell>Role</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {admins.map((admin) => (
                <TableRow key={admin._id} hover>
                  <TableCell sx={{ fontWeight: 700 }}>
                    {admin.userId?.name || admin.name}
                  </TableCell>
                  <TableCell>
                    {admin.userId?.email || ""}
                    {admin.userId?.phone ? ` · ${admin.userId.phone}` : ""}
                  </TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      label={roleLabel(admin.userId?.role || admin.role)}
                      sx={{
                        bgcolor: "#eef2ff",
                        color: "#4f46e5",
                        fontWeight: 600,
                      }}
                    />
                  </TableCell>
                  <TableCell align="right">
                    <Stack
                      direction="row"
                      spacing={1}
                      justifyContent="flex-end"
                    >
                      <Button onClick={() => handleEdit(admin)}>Edit</Button>
                      <Button color="error" onClick={() => handleDelete(admin)}>
                        Delete
                      </Button>
                    </Stack>
                  </TableCell>
                </TableRow>
              ))}
              {admins.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={4}
                    align="center"
                    sx={{ color: "text.secondary", py: 4 }}
                  >
                    No administrators found.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>
    </Box>
  );
};

export default Users;
