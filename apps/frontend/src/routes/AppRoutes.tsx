import { Navigate, Route, Routes, useParams } from 'react-router-dom';
import { MainLayout } from '../layouts/MainLayout';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { ExamWindowLayout } from '../layouts/ExamWindowLayout';
import { ProtectedRoute } from '../components/ProtectedRoute';
import { HomePage } from '../pages/HomePage';
import { LoginPage } from '../pages/auth/LoginPage';
import { RegisterPage } from '../pages/auth/RegisterPage';
import { AdminDashboardPage } from '../pages/admin/AdminDashboardPage';
import { AdminReportsPage } from '../pages/admin/AdminReportsPage';
import { DeletedExamsPage } from '../pages/admin/DeletedExamsPage';
import { NoticesPage } from '../pages/admin/NoticesPage';
import { PermissionsPage } from '../pages/admin/PermissionsPage';
import { UserDashboardPage } from '../pages/user/UserDashboardPage';
import { ExamPapersPage } from '../pages/exams/ExamPapersPage';
import { ExamPaperFormPage } from '../pages/exams/ExamPaperFormPage';
import { AvailableExamsPage } from '../pages/exams/AvailableExamsPage';
import { MyAttemptsPage } from '../pages/exams/MyAttemptsPage';
import { ExamRulesPage } from '../pages/exams/ExamRulesPage';
import { LiveExamPage } from '../pages/exams/LiveExamPage';
import { ExamResultPage } from '../pages/exams/ExamResultPage';
import { QuestionsPage } from '../pages/questions/QuestionsPage';
import { PdfImportPage } from '../pages/questions/PdfImportPage';
import { UsersPage } from '../pages/users/UsersPage';
import { MyReportsPage } from '../pages/reports/MyReportsPage';
import { SettingsPage } from '../pages/settings/SettingsPage';

function ExamResultRedirect() {
  const { attemptId } = useParams<{ attemptId: string }>();
  return <Navigate to={`/my-exams/attempts/${attemptId}/result`} replace />;
}

export function AppRoutes() {
  return (
    <Routes>
      {/* Public routes */}
      <Route element={<MainLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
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
      <Route
        path="/exam-session/attempt/:attemptId/result"
        element={<ExamResultRedirect />}
      />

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
        <Route path="/exams/:id/edit" element={<ExamPaperFormPage />} />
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
  );
}
