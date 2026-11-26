import {
  Box,
  Card,
  CardContent,
  Chip,
  Paper,
  TableContainer,
} from "@mui/material";
import { DataGrid } from "@mui/x-data-grid";
import { mockDataTeam } from "../../data/mockData";
import AdminPanelSettingsOutlinedIcon from "@mui/icons-material/AdminPanelSettingsOutlined";
import LockOpenOutlinedIcon from "@mui/icons-material/LockOpenOutlined";
import SecurityOutlinedIcon from "@mui/icons-material/SecurityOutlined";
import Header from "../../components/Header";

const Team = () => {
  const columns = [
    { field: "id", headerName: "ID" },
    {
      field: "name",
      headerName: "Name",
      flex: 1,
      cellClassName: "name-column--cell",
    },
    {
      field: "age",
      headerName: "Age",
      type: "number",
      headerAlign: "left",
      align: "left",
    },
    {
      field: "phone",
      headerName: "Phone Number",
      flex: 1,
    },
    {
      field: "email",
      headerName: "Email",
      flex: 1,
    },
    {
      field: "access",
      headerName: "Access Level",
      flex: 1,
      renderCell: ({ row: { access } }) => {
        const role = String(access || "").toLowerCase();
        const label =
          role === "admin" || role === "super-admin"
            ? "Admin"
            : role === "manager" || role === "teacher"
              ? "Teacher"
              : role === "headteacher"
                ? "Headteacher"
                : role === "user" || role === "student"
                  ? "Parent"
                  : role.charAt(0).toUpperCase() + role.slice(1);
        const icon =
          role === "admin" || role === "super-admin" ? (
            <AdminPanelSettingsOutlinedIcon />
          ) : role === "manager" || role === "headteacher" ? (
            <SecurityOutlinedIcon />
          ) : (
            <LockOpenOutlinedIcon />
          );
        return (
          <Chip
            size="small"
            icon={icon}
            label={label}
            sx={{
              bgcolor: role === "admin" || role === "super-admin" ? "#eef2ff" : "#f1f5f9",
              color: role === "admin" || role === "super-admin" ? "#4f46e5" : "#475569",
              fontWeight: 600,
            }}
          />
        );
      },
    },
  ];

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Header title="Team" subtitle="Manage team members and access levels." />
      <Card sx={{ borderRadius: 3, p: { xs: 1, md: 2 } }}>
        <CardContent sx={{ p: 0, "&:last-child": { pb: 0 } }}>
          <TableContainer
            component={Paper}
            sx={{ width: "100%", overflowX: "auto", height: { xs: 520, md: "78vh" } }}
          >
            <DataGrid rows={mockDataTeam} columns={columns} />
          </TableContainer>
        </CardContent>
      </Card>
    </Box>
  );
};

export default Team;
