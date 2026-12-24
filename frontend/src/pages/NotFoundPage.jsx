import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function NotFoundPage() {
  const { user } = useAuth();
  const home = user?.role === 'md' ? '/md/dashboard' : user?.role === 'employee' ? '/employee/dashboard' : '/login';

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6 text-center">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-100 text-brand-700">
        <Compass className="h-8 w-8" />
      </div>
      <h1 className="text-4xl font-extrabold text-slate-900">404</h1>
      <p className="mt-2 text-base font-medium text-slate-600">The page you are looking for does not exist.</p>
      <Link to={home} className="btn-primary mt-6">
        <ArrowLeft className="h-4 w-4" /> Back to Dashboard
      </Link>
    </div>
  );
}
