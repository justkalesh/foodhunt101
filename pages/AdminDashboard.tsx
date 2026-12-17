import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { syncAllVendorRatings } from "../services/mockDatabase";
import { UserRole } from "../types";
import Band from "../components/Band";
import { PageLoading } from "../components/ui/LoadingSpinner";
import ConfirmationModal from "../components/ui/ConfirmationModal";
import { useAdminStats } from "../hooks/useAdmin";
import { useVendors } from "../hooks/useVendors";
import { hasOwnPhoto } from "../components/Stall";
import { usePageMeta } from "../hooks/usePageMeta";
import AdminVendors from "./AdminVendors";
import AdminUsers from "./AdminUsers";

type Tab = "overview" | "vendors" | "users";

const AdminDashboard: React.FC<{ tab?: Tab }> = ({ tab = "overview" }) => {
  usePageMeta({ title: "Admin — Food-Hunt", description: "Manage vendors and users.", canonicalPath: "/admin", noIndex: true });
  const { user, isLoading: authLoading } = useAuth();
  const navigate = useNavigate();

  // TanStack Query: cached admin stats
  const { data: statsData, isLoading: statsLoading } = useAdminStats();
  const stats = {
    totalUsers: statsData?.users || 0,
    totalVendors: statsData?.vendors || 0,
    totalReviews: statsData?.reviews || 0,
  };

  const [showSyncModal, setShowSyncModal] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [syncResult, setSyncResult] = useState<string | null>(null);
  const { data: vendors = [] } = useVendors();

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate("/login");
    } else if (user.role !== UserRole.ADMIN) {
      navigate("/");
    }
  }, [user, authLoading, navigate]);

  const loading = statsLoading || !user || user.role !== UserRole.ADMIN;

  const handleSyncRatings = async () => {
    setActionLoading(true);
    const res = await syncAllVendorRatings();
    setActionLoading(false);
    setSyncResult(res.message);
  };

  const closeSyncModal = () => {
    setShowSyncModal(false);
    setSyncResult(null);
  };

  if (loading) return <PageLoading message="Opening the command centre…" />;

  const gaps: [number, string][] = [
    [vendors.filter((v) => !hasOwnPhoto(v)).length, "don’t have an uploaded photo of their sign"],
    [vendors.filter((v) => !/\d{6}/.test(v.contact_number || "")).length, "have no phone number"],
    [vendors.filter((v) => !v.description).length, "have no description"],
    [vendors.filter((v) => !v.maps_url).length, "have no map link"],
    [vendors.filter((v) => !v.rating_count).length, "have no reviews yet"],
  ];

  return (
    <>
      <Band>
        <div className="row">
          <h1 className="big">Command centre</h1>
          <button className="btn" onClick={() => setShowSyncModal(true)}>Sync ratings</button>
        </div>
        <nav className="chips acts" aria-label="Admin sections">
          {([["overview", "/admin", "Overview"], ["vendors", "/admin/vendors", "Vendors"], ["users", "/admin/users", "Users"]] as const).map(([id, to, name]) => (
            <Link key={id} to={to} aria-current={tab === id ? "page" : undefined}>{name}</Link>
          ))}
        </nav>
      </Band>

      <div className="pad tablewrap">
        {tab === "overview" && (
          <>
            <dl className="facts">
              <div><dt>Users</dt><dd className="num">{stats.totalUsers}</dd></div>
              <div><dt>Active vendors</dt><dd className="num">{stats.totalVendors}</dd></div>
              <div><dt>Reviews</dt><dd className="num">{stats.totalReviews}</dd></div>
            </dl>
            <h2 className="mid" style={{ marginTop: 28 }}>Needs a look</h2>
            <ul className="list">
              {gaps.filter(([n]) => n > 0).map(([n, text]) => (
                <li key={text}><span><b className="num">{n}</b> of {vendors.length} stalls {text}.</span></li>
              ))}
            </ul>
            <Link className="btn" style={{ marginTop: 22 }} to="/admin/vendors">Fix vendor details</Link>
          </>
        )}
        {tab === "vendors" && <AdminVendors />}
        {tab === "users" && <AdminUsers />}
      </div>

      <ConfirmationModal
        isOpen={showSyncModal}
        onClose={closeSyncModal}
        onConfirm={handleSyncRatings}
        title="Sync ratings?"
        message="This works out every stall’s rating and prices again from its reviews and menu."
        confirmText="Sync now"
        variant="default"
        isLoading={actionLoading}
        resultMessage={syncResult || undefined}
      />
    </>
  );
};

export default AdminDashboard;
