import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useParams } from 'react-router-dom';
import { MainLayout } from '../layouts/MainLayout';
import { AuthLayout } from '../layouts/AuthLayout';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { ExamWindowLayout } from '../layouts/ExamWindowLayout';
import { ProtectedRoute } from '../components/ProtectedRoute';
import { PageLoader } from '../components/ui/PageLoader';

// Public pages
const HomePage = lazy(() =>
  import('../pages/HomePage').then((m) => ({ default: m.HomePage }))
);
const LoginPage = lazy(() =>
  import('../pages/auth/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const RegisterPage = lazy(() =>
  import('../pages/auth/RegisterPage').then((m) => ({ default: m.RegisterPage }))
);
const ForgotPasswordPage = lazy(() =>
  import('../pages/auth/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage }))
);

// Admin pages
const AdminDashboardPage = lazy(() =>
  import('../pages/admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);
const AdminReportsPage = lazy(() =>
  import('../pages/admin/AdminReportsPage').then((m) => ({ default: m.AdminReportsPage }))
);
const DeletedExamsPage = lazy(() =>
  import('../pages/admin/DeletedExamsPage').then((m) => ({ default: m.DeletedExamsPage }))
);
const NoticesPage = lazy(() =>
  import('../pages/admin/NoticesPage').then((m) => ({ default: m.NoticesPage }))
);
const PermissionsPage = lazy(() =>
  import('../pages/admin/PermissionsPage').then((m) => ({ default: m.PermissionsPage }))
);

// Authenticated user pages
const UserDashboardPage = lazy(() =>
  import('../pages/user/UserDashboardPage').then((m) => ({ default: m.UserDashboardPage }))
);
const ExamPapersPage = lazy(() =>
  import('../pages/exams/ExamPapersPage').then((m) => ({ default: m.ExamPapersPage }))
);
const ExamPaperFormPage = lazy(() =>
  import('../pages/exams/ExamPaperFormPage').then((m) => ({ default: m.ExamPaperFormPage }))
);
const AvailableExamsPage = lazy(() =>
  import('../pages/exams/AvailableExamsPage').then((m) => ({ default: m.AvailableExamsPage }))
);
const MyAttemptsPage = lazy(() =>
  import('../pages/exams/MyAttemptsPage').then((m) => ({ default: m.MyAttemptsPage }))
);
const ExamRulesPage = lazy(() =>
  import('../pages/exams/ExamRulesPage').then((m) => ({ default: m.ExamRulesPage }))
);
const LiveExamPage = lazy(() =>
  import('../pages/exams/LiveExamPage').then((m) => ({ default: m.LiveExamPage }))
);
const ExamResultPage = lazy(() =>
  import('../pages/exams/ExamResultPage').then((m) => ({ default: m.ExamResultPage }))
);
const QuestionsPage = lazy(() =>
  import('../pages/questions/QuestionsPage').then((m) => ({ default: m.QuestionsPage }))
);
const PdfImportPage = lazy(() =>
  import('../pages/questions/PdfImportPage').then((m) => ({ default: m.PdfImportPage }))
);
const UsersPage = lazy(() =>
  import('../pages/users/UsersPage').then((m) => ({ default: m.UsersPage }))
);
const MyReportsPage = lazy(() =>
  import('../pages/reports/MyReportsPage').then((m) => ({ default: m.MyReportsPage }))
);
const SettingsPage = lazy(() =>
  import('../pages/settings/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);

function ExamResultRedirect() {
  const { attemptId } = useParams<{ attemptId: string }>();
  return <Navigate to={`/my-exams/attempts/${attemptId}/result`} replace />;
}

export function AppRoutes() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        {/* Public routes */}
        <Route element={<MainLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route element={<AuthLayout />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          </Route>
        </Route>

        {/* Standalone distraction-free exam window (no sidebar, no scrollwheel) */}
        <Route
          path="/exam-session/:examPaperId"
          element={
            <ProtectedRoute>
              <ExamWindowLayout>
                <ExamRulesPage />
              </ExamWindowLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/exam-session/attempt/:attemptId"
          element={
            <ProtectedRoute>
              <ExamWindowLayout>
                <LiveExamPage />
              </ExamWindowLayout>
            </ProtectedRoute>
          }
        />
        <Route path="/exam-session/attempt/:attemptId/result" element={<ExamResultRedirect />} />

        {/* Authenticated routes with sidebar */}
        <Route
          element={
            <ProtectedRoute>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <AdminDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/notices"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <NoticesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/reports"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <AdminReportsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/permissions"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <PermissionsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/deleted-exams"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <DeletedExamsPage />
              </ProtectedRoute>
            }
          />
          <Route path="/dashboard" element={<UserDashboardPage />} />
          <Route path="/exams" element={<ExamPapersPage />} />
          <Route path="/exams/new" element={<ExamPaperFormPage />} />
          <Route path="/exams/:id/view" element={<ExamPaperFormPage mode="view" />} />
          <Route path="/exams/:id/edit" element={<ExamPaperFormPage mode="edit" />} />
          <Route path="/questions" element={<QuestionsPage />} />
          <Route path="/questions/import-pdf" element={<PdfImportPage />} />
          <Route path="/users" element={<UsersPage />} />
          <Route path="/my-exams" element={<Navigate to="/my-exams/available" replace />} />
          <Route path="/my-exams/available" element={<AvailableExamsPage />} />
          <Route path="/my-exams/attempts" element={<MyAttemptsPage />} />
          <Route path="/my-exams/attempts/:attemptId/result" element={<ExamResultPage />} />
          <Route path="/reports" element={<MyReportsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
