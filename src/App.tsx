import { AuthProvider, useAuth } from './context/AuthContext';
import Login from './components/auth/Login';
import EmployeeManagement from './components/admin/EmployeeManagement';
import Dashboard from './components/employee/Dashboard';
import { useEffect } from 'react';

function AppContent() {
  const { user, employee, loading } = useAuth();

  useEffect(() => {
    console.log('=== APP DEBUG ===');
    console.log('Loading:', loading);
    console.log('User:', user);
    console.log('Employee:', employee);
    console.log('Supabase URL:', import.meta.env.VITE_SUPABASE_URL);
    console.log('Has Anon Key:', !!import.meta.env.VITE_SUPABASE_ANON_KEY);
  }, [user, employee, loading]);

  if (loading) {
    console.log('Rendering: Loading screen');
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-blue-100 flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mb-4"></div>
          <div className="text-blue-900 font-medium">Wird geladen...</div>
        </div>
      </div>
    );
  }

  if (!user || !employee) {
    console.log('Rendering: Login (no user or employee)');
    return <Login />;
  }

  if (employee.is_admin) {
    console.log('Rendering: Admin view');
    return <EmployeeManagement />;
  }

  console.log('Rendering: Employee Dashboard');
  return <Dashboard />;
}

function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

export default App;
