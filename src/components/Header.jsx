import { Typography, Box } from "@mui/material";

const Header = ({ title, subtitle, action }) => {
  return (
    <Box
      sx={{
        display: "flex",
        alignItems: { xs: "flex-start", sm: "center" },
        justifyContent: "space-between",
        flexDirection: { xs: "column", sm: "row" },
        gap: { xs: 1.5, sm: 2 },
        mb: 3,
      }}
    >
      <Box>
        <Typography
          variant="h5"
          component="h1"
          sx={{
            color: "#0f172a",
            fontWeight: 700,
            lineHeight: 1.25,
            mb: 0.5,
          }}
        >
          {title}
        </Typography>
        {subtitle && (
          <Typography
            variant="body2"
            sx={{ color: "#64748b", lineHeight: 1.6 }}
          >
            {subtitle}
          </Typography>
        )}
      </Box>
      {action && (
        <Box sx={{ display: "flex", alignItems: "center", flexShrink: 0 }}>
          {action}
        </Box>
      )}
    </Box>
  );
};

export default Header;
