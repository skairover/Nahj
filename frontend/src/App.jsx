import { lazy, Suspense } from "react";
import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import { MotionConfig } from "framer-motion";
import { Toaster } from "react-hot-toast";
import NotificationProvider from "./context/NotificationProvider";
import AppShell from "./components/layout/AppShell";
import PageContainer from "./components/layout/PageContainer";
import Button from "./components/ui/Button";
import EmptyState from "./components/ui/EmptyState";
import { Spinner } from "./components/ui/Loading";

// Each page is its own chunk so the first load only pays for what it shows.
const HomePage = lazy(() => import("./pages/HomePage"));
const Login = lazy(() => import("./pages/auth/Login"));
const Register = lazy(() => import("./pages/auth/Register"));
const Profile = lazy(() => import("./pages/Profile"));
const Chats = lazy(() => import("./pages/Chats"));
const ResourcesPage = lazy(() => import("./pages/ResourcesPage"));
const QuestionsPage = lazy(() => import("./pages/QuestionsPage"));
const QuestionDiscussionPage = lazy(
  () => import("./pages/QuestionDiscussionPage"),
);
const Notifications = lazy(() => import("./pages/Notifications"));
const RoomsPage = lazy(() => import("./pages/RoomsPage"));
const RoomWorkspace = lazy(() => import("./pages/RoomWorkspace"));
const ForgotPassword = lazy(() => import("./pages/auth/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/auth/ResetPassword"));
const ModulePage = lazy(() => import("./pages/ModulePage"));
const ModulesPage = lazy(() => import("./pages/ModulesPage"));

function PageFallback() {
  return (
    <div className="grid min-h-[50dvh] place-items-center">
      <Spinner size={22} />
    </div>
  );
}

function NotFound() {
  return (
    <PageContainer width="narrow">
      <EmptyState
        title="This page doesn't exist"
        description="The link may be old, or the page may have moved."
        action={
          <Button as={Link} to="/" variant="secondary">
            Go to Home
          </Button>
        }
      />
    </PageContainer>
  );
}

const App = () => {
  return (
    <BrowserRouter>
      <MotionConfig reducedMotion="user">
        <NotificationProvider>
          <Toaster
            position="top-center"
            toastOptions={{
              duration: 3500,
              style: {
                background: "#18231e",
                color: "#f2f5f3",
                border: "1px solid #2c3a34",
                borderRadius: "8px",
                fontSize: "14px",
              },
              success: {
                iconTheme: { primary: "#5cc98b", secondary: "#06100b" },
              },
              error: {
                iconTheme: { primary: "#e5675e", secondary: "#06100b" },
              },
            }}
          />
          <Suspense fallback={<PageFallback />}>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />

              <Route element={<AppShell />}>
                <Route path="/" element={<HomePage />} />
                <Route
                  path="/resources"
                  element={<ResourcesPage key="all-resources" />}
                />
                <Route
                  path="/summaries"
                  element={
                    <ResourcesPage
                      key="summary-resources"
                      defaultType="summary"
                    />
                  }
                />
                <Route
                  path="/exams"
                  element={
                    <ResourcesPage key="exam-resources" defaultType="exam" />
                  }
                />
                <Route
                  path="/bookmarks"
                  element={
                    <ResourcesPage key="bookmarked-resources" bookmarksOnly />
                  }
                />
                <Route path="/questions" element={<QuestionsPage />} />
                <Route
                  path="/questions/:id"
                  element={<QuestionDiscussionPage />}
                />
                <Route path="/modules" element={<ModulesPage />} />
                <Route path="/modules/:id" element={<ModulePage />} />
                <Route path="/rooms" element={<RoomsPage />} />
                <Route path="/rooms/:id" element={<RoomWorkspace />} />
                <Route path="/chats" element={<Chats />} />
                <Route path="/chat/:id" element={<Chats />} />
                <Route path="/notifications" element={<Notifications />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="/profile/:id" element={<Profile />} />
                <Route path="*" element={<NotFound />} />
              </Route>
            </Routes>
          </Suspense>
        </NotificationProvider>
      </MotionConfig>
    </BrowserRouter>
  );
};

export default App;
