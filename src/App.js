import { useEffect, useState, useCallback } from "react";
import { useContext } from "react";
import { ColorModeContext, useMode } from "./theme";
import {
  CssBaseline,
  ThemeProvider,
  useMediaQuery,
  // Typography,
  // Box,
} from "@mui/material";
import { Routes, Route } from "react-router-dom";
import Topbar from "./scenes/global/Topbar";
import Sidenav from "./scenes/global/Sidenav";
import Dashboard from "./scenes/dashboard";
import Students from "./scenes/students";
import Notifications from "./scenes/notifications";
import Teachers from "./scenes/teachers";
import Classes from "./scenes/classes";
import Attendance from "./scenes/attendance";
import Exams from "./scenes/exam-and-grades";
import Assignments from "./scenes/assignments";
import Fees from "./scenes/fees-and-finance";
import Timetable from "./scenes/timetable";
import Messages from "./scenes/messages";
import Reports from "./scenes/reports";
import Users from "./scenes/users";
import Settings from "./scenes/settings";
import Account from "./scenes/account";
import StudentDashboard from "./scenes/studentDashboard";
import StudentReport from "./scenes/studentReport";
import Login from "./scenes/login";
import Signup from "./scenes/signup";
import { AUTH_TOKEN_KEY } from "./api";
// import Calendar from "./scenes/calendar";
import { apiRequest } from "./api";
import { AuthContext } from "./context/AuthContext";
import { SchoolProvider } from "./context/SchoolContext";

function App() {
  const [theme, colorMode] = useMode();
  const isMobile = useMediaQuery(theme.breakpoints.down("md"));
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [loggedIn, setLoggedIn] = useState(
    Boolean(localStorage.getItem(AUTH_TOKEN_KEY)),
  );

  const { setUser } = useContext(AuthContext);
  const { user } = useContext(AuthContext);

  // const [isLoggedIn, setIsLoggedIn] = useState(false);
  // const [isLoading, setIsLoading] = useState(true);

  const fetchCurrentUser = useCallback(async () => {
    const token = localStorage.getItem(AUTH_TOKEN_KEY);
    if (token) {
      await apiRequest
        .post("/api/auth/validate-token", { token })
        .then((response) => {
          setUser(response.data.user);
        })
        .catch(() => {
          setUser(null);
        });
    } else {
      setUser(null);
    }
  }, [setUser]);

  useEffect(() => {
    fetchCurrentUser();
  }, [loggedIn, fetchCurrentUser]);

  useEffect(() => {
    if (!isMobile) {
      setMobileSidebarOpen(false);
    }
  }, [isMobile]);

  useEffect(() => {
    const syncAuthState = () => {
      setLoggedIn(Boolean(localStorage.getItem(AUTH_TOKEN_KEY)));
    };

    window.addEventListener("storage", syncAuthState);
    return () => window.removeEventListener("storage", syncAuthState);
  }, []);

  const handleLoginSuccess = async (token) => {
    localStorage.setItem(AUTH_TOKEN_KEY, token);
    setLoggedIn(true);
    // Fetch user data immediately after login
    await fetchCurrentUser();
  };

  const handleLogout = () => {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    setLoggedIn(false);
    setUser(null);
  };

  return (
    <SchoolProvider>
      <ColorModeContext.Provider value={colorMode}>
        <ThemeProvider theme={theme}>
          <CssBaseline />
          {loggedIn ? (
            <div className="app-shell">
              <aside className="sidebar-pane">
                <Sidenav
                  isMobile={isMobile}
                  mobileOpen={mobileSidebarOpen}
                  onNavigate={() => setMobileSidebarOpen(false)}
                  user={user}
                />
              </aside>
              <main className="content-pane">
                <header className="topbar-pane">
                  <Topbar
                    showMenuButton={isMobile}
                    onMenuClick={() => setMobileSidebarOpen(true)}
                    onLogout={handleLogout}
                    user={user}
                  />
                </header>
                {/* Body content, page content */}
                <section className="page-scroll-area">
                  <Routes>
                    {(user?.role === "student" || user?.role === "parent") && (
                      <>
                        <Route path="/" element={<StudentDashboard />} />
                        <Route
                          path="/reports-analytics"
                          element={<StudentReport />}
                        />
                      </>
                    )}
                    {user?.role === "teacher" && (
                      <Route
                        path="/reports-analytics"
                        element={<Reports user={user} />}
                      />
                    )}
                    {(user?.role === "admin" ||
                      user?.role === "headteacher") && (
                      <>
                        <Route path="/students" element={<Students />} />
                        <Route
                          path="/reports-analytics"
                          element={<Reports user={user} />}
                        />
                        <Route
                          path="/notifications"
                          element={<Notifications />}
                        />
                      </>
                    )}
                    {user?.role === "super-admin" && (
                      <>
                        <Route path="/" element={<Dashboard />}></Route>
                        <Route path="/students" element={<Students />}></Route>
                        <Route path="/teachers" element={<Teachers />}></Route>
                        <Route path="/classes" element={<Classes />}></Route>
                        <Route
                          path="/attendance"
                          element={<Attendance />}
                        ></Route>
                        <Route path="/exams-grades" element={<Exams />}></Route>
                        <Route
                          path="/assignments"
                          element={<Assignments />}
                        ></Route>
                        <Route path="/fees" element={<Fees />}></Route>
                        <Route
                          path="/notifications"
                          element={<Notifications />}
                        ></Route>
                        <Route
                          path="/timetable"
                          element={<Timetable />}
                        ></Route>
                        <Route
                          path="/reports-analytics"
                          element={<Reports user={user} />}
                        ></Route>
                        <Route path="/users-roles" element={<Users />}></Route>
                        <Route path="/account" element={<Account />}></Route>
                        <Route path="/settings" element={<Settings />}></Route>
                        <Route path="/messages" element={<Messages />}></Route>
                      </>
                    )}
                  </Routes>
                </section>
              </main>
            </div>
          ) : (
            <Routes>
              <Route
                path="/login"
                element={
                  <Login isMobile={isMobile} onLogin={handleLoginSuccess} />
                }
              />
              <Route path="/signup" element={<Signup isMobile={isMobile} />} />
              <Route
                path="*"
                element={
                  <Login isMobile={isMobile} onLogin={handleLoginSuccess} />
                }
              />
            </Routes>
          )}
        </ThemeProvider>
      </ColorModeContext.Provider>
    </SchoolProvider>
  );
}

export default App;
