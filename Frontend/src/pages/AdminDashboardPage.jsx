
import { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Users,
  UserRound,
  Heart,
  ShieldCheck,
  ClipboardCheck,
  Clock,
  RefreshCw,
  LogOut,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { getAdminOverview } from '../api/auth';

const initialStats = {
  totalUsers: 0,
  girls: 0,
  partners: 0,
  admins: 0,
  onboardingCompleted: 0,
  onboardingPending: 0,
  recentRegistrations: 0,
};

export default function AdminDashboardPage() {
  const navigate = useNavigate();
  const [stats, setStats] = useState(initialStats);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchOverview = async () => {
    const token = localStorage.getItem('baikology_token');

    if (!token) {
      navigate('/login');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const result = await getAdminOverview(token);

      if (!result.success || !result.data?.data) {
        setError(result.message || 'Unable to load dashboard statistics.');
        return;
      }

      setStats(result.data.data);
    } catch (err) {
      setError('Something went wrong while loading the dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOverview();
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('baikology_token');
    localStorage.removeItem('baikology_user');
    navigate('/login');
  };

  const statCards = [
    {
      label: 'Total Users',
      value: stats.totalUsers,
      icon: Users,
      color: 'bg-[#E9EFE7] text-[#354B3B]',
    },
    {
      label: 'Girls',
      value: stats.girls,
      icon: UserRound,
      color: 'bg-[#F6E9ED] text-[#A65D75]',
    },
    {
      label: 'Partners',
      value: stats.partners,
      icon: Heart,
      color: 'bg-[#F5EEDF] text-[#9A8050]',
    },
    {
      label: 'Admin Accounts',
      value: stats.admins,
      icon: ShieldCheck,
      color: 'bg-[#EDE9F5] text-[#756291]',
    },
    {
      label: 'Onboarding Completed',
      value: stats.onboardingCompleted,
      icon: ClipboardCheck,
      color: 'bg-[#E9EFE7] text-[#354B3B]',
    },
    {
      label: 'Onboarding Pending',
      value: stats.onboardingPending,
      icon: Clock,
      color: 'bg-[#F5EEDF] text-[#9A8050]',
    },
  ];

  return (
    <div className="min-h-screen bg-[#F8F6F0] flex">
      {/* Sidebar */}
      <aside className="hidden md:flex w-64 bg-[#354B3B] text-white flex-col p-6">
        <div className="mb-12">
          <h1 className="text-3xl font-serif tracking-wide">Baikology</h1>
          <p className="text-xs text-white/60 mt-2 tracking-[0.2em]">
            ADMIN PANEL
          </p>
        </div>

        <nav className="space-y-2">
          <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-white/15">
            <LayoutDashboard size={19} />
            <span className="text-sm font-medium">Overview</span>
          </div>
          <div className="flex items-center gap-3 px-4 py-3 rounded-xl text-white/60">
            <Users size={19} />
            <span className="text-sm">Users</span>
          </div>
        </nav>

        <div className="mt-auto">
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 px-4 py-3 text-white/75 hover:text-white transition"
          >
            <LogOut size={19} />
            <span className="text-sm">Logout</span>
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 min-w-0 p-5 sm:p-8 lg:p-10">
        <header className="flex flex-wrap items-center justify-between gap-4 mb-10">
          <div>
            <p className="text-sm text-[#829477] font-medium mb-2">
              BA IKOLOGY ADMINISTRATION
            </p>
            <h2 className="text-3xl sm:text-4xl font-serif text-[#354B3B]">
              Dashboard Overview
            </h2>
            <p className="text-sm text-gray-500 mt-2">
              Monitor users and platform activity.
            </p>
          </div>

          <button
            onClick={fetchOverview}
            disabled={loading}
            className="flex items-center gap-2 px-5 py-3 rounded-xl border border-[#DCE3D8] bg-white text-[#354B3B] hover:bg-[#F1F4EF] transition disabled:opacity-50"
          >
            <RefreshCw size={17} className={loading ? 'animate-spin' : ''} />
            <span className="text-sm font-medium">Refresh</span>
          </button>
        </header>

        {error && (
          <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>
            <button onClick={fetchOverview} className="font-semibold underline">
              Try again
            </button>
          </div>
        )}

        <section>
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-lg font-semibold text-[#354B3B]">
              Platform Statistics
            </h3>
            <span className="text-xs text-gray-400">Live overview</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
            {statCards.map((card) => {
              const Icon = card.icon;

              return (
                <div
                  key={card.label}
                  className="bg-white rounded-2xl p-6 border border-[#E8E9E2] shadow-sm"
                >
                  <div className="flex items-center justify-between mb-5">
                    <p className="text-sm text-gray-500">{card.label}</p>
                    <div className={`p-3 rounded-xl ${card.color}`}>
                      <Icon size={20} />
                    </div>
                  </div>

                  <p className="text-3xl font-semibold text-[#354B3B]">
                    {loading ? '—' : card.value}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        <section className="mt-8 bg-white rounded-2xl p-6 sm:p-8 border border-[#E8E9E2] shadow-sm">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-3 rounded-xl bg-[#E9EFE7] text-[#354B3B]">
              <Users size={21} />
            </div>
            <div>
              <h3 className="font-semibold text-[#354B3B]">
                Recent Registrations
              </h3>
              <p className="text-xs text-gray-400">Last 7 days</p>
            </div>
          </div>

          <p className="text-3xl font-semibold text-[#354B3B]">
            {loading ? '—' : stats.recentRegistrations}
          </p>
          <p className="text-sm text-gray-500 mt-1">
            New accounts registered during the past week.
          </p>
        </section>
      </main>
    </div>
  );
}
