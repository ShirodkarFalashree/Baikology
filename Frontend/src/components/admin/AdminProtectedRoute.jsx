
import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { getCurrentUser } from '../../api/auth';

export default function AdminProtectedRoute({ children }) {
  const [status, setStatus] = useState('checking');

  useEffect(() => {
    let active = true;

    const verifyAdmin = async () => {
        console.log('ADMIN PROTECTED ROUTE MOUNTED');
      const token = localStorage.getItem('baikology_token');
      console.log('ADMIN TOKEN EXISTS:', Boolean(token));
console.log('CURRENT PATH:', window.location.pathname);

      if (!token) {
        setStatus('unauthorized');
        return;
      }

      const result = await getCurrentUser(token);

console.log('GET CURRENT USER RESPONSE:', result);

const user = result.data?.user;

console.log('VERIFIED USER:', user);
console.log('VERIFIED ROLE:', user?.role);
      console.log('ADMIN ROUTE CHECK:', user);
console.log('ADMIN ROUTE ROLE:', user?.role);

      if (!active) return;

      if (result.success && user?.role === 'admin') {
        localStorage.setItem('baikology_user', JSON.stringify(user));
        setStatus('authorized');
      } else if (result.success) {
        setStatus('forbidden');
      } else {
        localStorage.removeItem('baikology_token');
        localStorage.removeItem('baikology_user');
        setStatus('unauthorized');
      }
    };

    verifyAdmin();

    return () => {
      active = false;
    };
  }, []);

  if (status === 'checking') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8F6F0]">
        <div className="text-center">
          <div className="w-9 h-9 border-4 border-[#829477] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm text-[#354B3B]">Verifying admin access...</p>
        </div>
      </div>
    );
  }

  if (status === 'unauthorized') {
    return <Navigate to="/login" replace />;
  }

  if (status === 'forbidden') {
    return <Navigate to="/" replace />;
  }

  return children;
}
