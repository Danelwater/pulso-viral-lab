import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { Toaster } from 'react-hot-toast';
import { useAuth } from './hooks';
import { Dashboard } from './pages/Dashboard';
import { AnalysisResult } from './pages/AnalysisResult';
import { History } from './pages/History';
import { Compare } from './pages/Compare';
import { Settings } from './pages/Settings';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import './styles/globals.css';

// Create Query Client
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

// Protected Route Wrapper
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-pulso-bg flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-pulso-lime border-t-transparent" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

// Public Route Wrapper (redirect if authenticated)
function PublicRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-pulso-bg flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-pulso-lime border-t-transparent" />
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}

// Main Layout with Navigation
function MainLayout() {
  return (
    <div className="min-h-screen bg-pulso-bg">
      <Outlet />
    </div>
  );
}

// Auth Layout
function AuthLayout() {
  return (
    <div className="min-h-screen bg-pulso-bg">
      <Outlet />
    </div>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          {/* Public Routes */}
          <Route element={<AuthLayout />}>
            <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
            <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />
            <Route path="/forgot-password" element={<PublicRoute><div className="min-h-screen bg-pulso-bg flex items-center justify-center"><Card variant="hover" className="w-full max-w-md p-8 text-center"><h1 className="text-xl font-bold mb-4">Recuperar contraseña</h1><p className="text-pulso-textSecondary">Función en desarrollo</p></Card></div></PublicRoute>} />
          </Route>
          <Route path="/terms" element={<div className="min-h-screen bg-pulso-bg flex items-center justify-center"><Card variant="hover" className="w-full max-w-3xl p-8"><h1 className="text-xl font-bold mb-4">Términos de servicio</h1><p className="text-pulso-textSecondary">En desarrollo...</p></Card></div>} />
          <Route path="/privacy" element={<div className="min-h-screen bg-pulso-bg flex items-center justify-center"><Card variant="hover" className="w-full max-w-3xl p-8"><h1 className="text-xl font-bold mb-4">Política de privacidad</h1><p className="text-pulso-textSecondary">En desarrollo...</p></Card></div>} />
          <Route path="/" element={<Navigate to="/login" replace />} />
        </Route>

        {/* Protected Routes */}
        <Route element={<MainLayout />}>
          <Route element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="analysis/:id" element={<ProtectedRoute><AnalysisResult /></ProtectedRoute>} />
          <Route path="history" element={<ProtectedRoute><History /></ProtectedRoute>} />
          <Route path="compare" element={<ProtectedRoute><Compare /></ProtectedRoute>} />
          <Route path="settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>

      {/* Global Toaster */}
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: {
            background: '#1a2234',
            color: '#f8fafc',
            border: '1px solid #2d3a50',
            borderRadius: '1rem',
            padding: '1rem',
          },
          success: {
            iconTheme: {
              primary: '#a3e635',
              secondary: '#0a0f1a',
            },
          },
          error: {
            iconTheme: {
              primary: '#ef4444',
              secondary: '#f8fafc',
            },
          },
        }}
      />

      {/* React Query Devtools (only in development) */}
      {import.meta.env.DEV && <ReactQueryDevtools initialIsOpen={false} />}
    </QueryClientProvider>
  );
}