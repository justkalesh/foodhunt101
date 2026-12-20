
import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/mockDatabase';
import { User, UserRole } from '../types';
import { PageLoading } from '../components/ui/LoadingSpinner';
import ImageUpload from '../components/ui/ImageUpload';
import Modal from '../components/ui/Modal';
import ConfirmationModal from '../components/ui/ConfirmationModal';
import VerifiedBadge from '../components/VerifiedBadge';
import { Area, Choice, Field } from '../components/ui/Field';
import { many } from '../utils/format';
import { notify } from '../utils/notify';

const AdminUsers: React.FC = () => {
  const { user, isLoading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  // Add User Modal
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newUser, setNewUser] = useState({ email: '', name: '', semester: '', password: '', role: UserRole.STUDENT });

  // Push Notification Modal
  const [isPushModalOpen, setIsPushModalOpen] = useState(false);
  const [pushTarget, setPushTarget] = useState<User | null>(null);
  const [pushData, setPushData] = useState({ title: '', body: '' });

  // Edit User Modal
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editUser, setEditUser] = useState<User | null>(null);
  const [editFormData, setEditFormData] = useState({ name: '', pfp_url: '' });

  // Reward Modal
  const [isRewardModalOpen, setIsRewardModalOpen] = useState(false);
  const [rewardData, setRewardData] = useState({ target: 'all', userId: '', amount: '50' });

  const [busy, setBusy] = useState(false);
  const [roleChange, setRoleChange] = useState<User | null>(null);

  // Sort State
  type SortOption = 'newest' | 'oldest' | 'points_high';
  const [sortBy, setSortBy] = useState<SortOption>('newest');

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate('/login');
      return;
    }
    if (user.role !== UserRole.ADMIN) {
      navigate('/');
      return;
    }
    fetchUsers();
  }, [user, authLoading, navigate]);

  const fetchUsers = async () => {
    const res = await api.admin.users.getAll();
    if (res.success && res.data) {
      setUsers(res.data);
    } else {
      notify.bad(res.message);
    }
    setLoading(false);
  };

  const sortedUsers = [...users].sort((a, b) => {
    if (sortBy === 'points_high') {
      return (b.loyalty_points || 0) - (a.loyalty_points || 0);
    }
    if (sortBy === 'oldest') {
      return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
    }
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  const handleToggleStatus = async (targetUserId: string) => {
    if (targetUserId === user?.id) {
      notify.bad("You can’t turn off your own account.");
      return;
    }
    const res = await api.admin.users.toggleStatus(targetUserId);
    if (res.success) notify.ok(res.message); else notify.bad(res.message);
    fetchUsers();
  };

  const SUPER_ADMIN_EMAIL = 'foodhunt101lpu@gmail.com';
  const isSuperAdmin = user?.email === SUPER_ADMIN_EMAIL;

  const handleChangeRole = async (targetUser: User) => {
    if (!isSuperAdmin) return;
    if (targetUser.email === SUPER_ADMIN_EMAIL) {
      notify.bad('The main admin’s role can’t be changed.');
      return;
    }
    const newRole = targetUser.role === UserRole.ADMIN ? UserRole.STUDENT : UserRole.ADMIN;
    const res = await api.admin.users.update(targetUser.id, { role: newRole });
    if (res.success) {
      fetchUsers();
    } else {
      notify.bad(res.message);
    }
  };

  const handleEditUser = (u: User) => {
    setEditUser(u);
    setEditFormData({ name: u.name, pfp_url: u.pfp_url || '' });
    setIsEditModalOpen(true);
  };

  const submitEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editUser) return;
    const res = await api.users.updateProfile(editUser.id, editFormData);
    if (res.success) {
      setIsEditModalOpen(false);
      fetchUsers();
    } else {
      notify.bad(res.message);
    }
  };

  const handleReward = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseInt(rewardData.amount);
    if (isNaN(amount) || amount <= 0) { notify.bad("Add how many points to send."); return; }

    let targetIds: string[] = [];
    if (rewardData.target === 'all') {
      targetIds = users.map(u => u.id);
    } else if (rewardData.userId) {
      targetIds = [rewardData.userId];
    } else {
      notify.bad("Pick someone from the list.");
      return;
    }

    setBusy(true);
    let failed = 0;
    for (const id of targetIds) {
      const res = await api.admin.users.rewardPoints([id], amount);
      if (!res.success) failed++;
    }
    setBusy(false);
    if (failed) notify.bad(`${failed} of ${targetIds.length} couldn’t be rewarded.`);
    else notify.ok(`${amount} points sent to ${many(targetIds.length, 'person').replace('persons', 'people')}.`);
    setIsRewardModalOpen(false);
    setRewardData({ target: 'all', userId: '', amount: '50' });
    fetchUsers();
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await api.admin.users.create(newUser);
    if (res.success) {
      setIsAddModalOpen(false);
      setNewUser({ email: '', name: '', semester: '', password: '', role: UserRole.STUDENT });
      fetchUsers();
    } else {
      notify.bad(res.message);
    }
  };

  const handleMessageUser = (u: User) => {
    navigate(`/inbox?userId=${u.id}`);
  };

  const openPushModal = (u: User) => {
    setPushTarget(u);
    setPushData({ title: '', body: '' });
    setIsPushModalOpen(true);
  };

  const handleSendPush = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pushTarget) return;
    if (!pushData.title || !pushData.body) { notify.bad("Add a title and a message."); return; }
    setBusy(true);

    try {
      const isAllUsers = pushTarget.id === 'ALL';
      const response = await fetch('/api/send-push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: isAllUsers ? 'ALL' : pushTarget.id,
          title: pushData.title,
          body: pushData.body,
        })
      });
      const data = await response.json();
      if (data.success) {
        const msg = data.successCount != null
          ? `Sent to ${data.successCount} device(s)${data.failureCount ? `, ${data.failureCount} failed` : ''}`
          : 'Notification sent!';
        notify.ok(msg);
        setIsPushModalOpen(false);
      } else {
        notify.bad(data.message || data.error);
      }
    } catch (err: any) {
      notify.bad(`It wasn’t sent: ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <PageLoading message="Loading users…" />;

  const everyone: User = { id: 'ALL', name: 'everyone', email: '', role: UserRole.STUDENT, semester: '', loyalty_points: 0, is_disabled: false, created_at: '' };
  const roleName = (role: string) => role[0].toUpperCase() + role.slice(1);

  return (
    <>
      <div className="row thead">
        <h2 className="mid">Users</h2>
        <div className="chips">
          <button onClick={() => setIsRewardModalOpen(true)}>Reward points</button>
          <button onClick={() => openPushModal(everyone)}>Notify everyone</button>
          <button onClick={() => setIsAddModalOpen(true)}>Add a user</button>
        </div>
      </div>
      <div style={{ maxWidth: 260, marginBottom: 14 }}>
        <Choice label="Sort by" value={sortBy} options={[['newest', 'Newest first'], ['oldest', 'Oldest first'], ['points_high', 'Most points']]} onChange={e => setSortBy(e.target.value as SortOption)} />
      </div>
      <div className="scroller">
        <table>
          <thead>
            <tr><th scope="col">Name</th><th scope="col">Role</th><th scope="col" className="hide">Semester</th><th scope="col" className="r">Points</th><th scope="col">Active</th><th scope="col"><span className="vh">Actions</span></th></tr>
          </thead>
          <tbody>
            {sortedUsers.map(u => (
              <tr key={u.id}>
                <td><span className="named"><Link to={`/profile/${u.id}`}>{u.name}</Link>{u.is_verified && <VerifiedBadge />}</span><small className="soft" style={{ overflowWrap: 'anywhere' }}>{u.email}</small></td>
                <td>{isSuperAdmin && u.email !== SUPER_ADMIN_EMAIL
                  ? <button className="plain" onClick={() => setRoleChange(u)} aria-label={`${roleName(u.role)}. Change ${u.name}’s role`}>{roleName(u.role)}</button>
                  : roleName(u.role)}</td>
                <td className="hide">{u.semester}</td>
                <td className="r num">{u.loyalty_points || 0}</td>
                <td>{u.role !== UserRole.ADMIN ? <input type="checkbox" aria-label={`${u.name} can sign in`} checked={!u.is_disabled} onChange={() => handleToggleStatus(u.id)} /> : 'Always'}</td>
                <td className="do">
                  <button className="plain" onClick={() => handleEditUser(u)} aria-label={`Edit ${u.name}`}>Edit</button>
                  <button className="plain" onClick={() => handleMessageUser(u)} aria-label={`Message ${u.name}`}>Message</button>
                  <button className="plain" onClick={() => openPushModal(u)} aria-label={`Notify ${u.name}`}>Notify</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {isEditModalOpen && editUser && (
        <Modal title={`Edit ${editUser.name}`} onClose={() => setIsEditModalOpen(false)}>
          <form onSubmit={submitEditUser}>
            <Field label="Full name" required value={editFormData.name} onChange={e => setEditFormData({ ...editFormData, name: e.target.value })} />
            <ImageUpload
              label="Profile photo" folder="profiles" compact currentUrl={editFormData.pfp_url || undefined}
              onUpload={url => setEditFormData(f => ({ ...f, pfp_url: url }))} onDelete={() => setEditFormData(f => ({ ...f, pfp_url: '' }))}
            />
            <button className="btn wide">Save changes</button>
          </form>
        </Modal>
      )}

      {isRewardModalOpen && (
        <Modal title="Reward points" onClose={() => setIsRewardModalOpen(false)} locked={busy}>
          <form onSubmit={handleReward}>
            <fieldset>
              <legend>Who gets them?</legend>
              <div className="chips" style={{ marginTop: 8 }}>
                <button type="button" aria-pressed={rewardData.target === 'all'} onClick={() => setRewardData({ ...rewardData, target: 'all', userId: '' })}>All {users.length} users</button>
                <button type="button" aria-pressed={rewardData.target === 'single'} onClick={() => setRewardData({ ...rewardData, target: 'single' })}>One person</button>
              </div>
            </fieldset>
            {rewardData.target === 'single' && (
              <>
                <Field
                  label="Name or email" list="user-list" autoComplete="off" hint={rewardData.userId ? undefined : 'Start typing, then pick from the list.'}
                  onInput={(e: React.FormEvent<HTMLInputElement>) => {
                    const val = e.currentTarget.value;
                    const match = users.find(x => x.email === val || x.name === val);
                    setRewardData({ ...rewardData, userId: match?.id || '' });
                  }}
                />
                <datalist id="user-list">{users.map(u => <option key={u.id} value={u.email}>{u.name}</option>)}</datalist>
              </>
            )}
            <Field label="Points" type="number" min={1} required value={rewardData.amount} onChange={e => setRewardData({ ...rewardData, amount: e.target.value })} />
            <button className="btn wide" disabled={busy}>{busy ? 'Sending…' : 'Send points'}</button>
          </form>
        </Modal>
      )}

      {isAddModalOpen && (
        <Modal title="Add a user" onClose={() => setIsAddModalOpen(false)}>
          <form onSubmit={handleAddUser}>
            <Field label="Full name" required value={newUser.name} onChange={e => setNewUser({ ...newUser, name: e.target.value })} />
            <Field label="Email" type="email" required autoComplete="off" value={newUser.email} onChange={e => setNewUser({ ...newUser, email: e.target.value })} />
            <Field label="Password" type="password" required minLength={6} autoComplete="new-password" value={newUser.password} onChange={e => setNewUser({ ...newUser, password: e.target.value })} />
            <div className="two">
              <Choice label="Semester" required options={[['', 'Choose'], 1, 2, 3, 4, 5, 6, 7, 8]} value={newUser.semester} onChange={e => setNewUser({ ...newUser, semester: e.target.value })} />
              <Choice label="Role" options={[[UserRole.STUDENT, 'Student'], [UserRole.VENDOR, 'Vendor'], [UserRole.ADMIN, 'Admin']]} value={newUser.role} onChange={e => setNewUser({ ...newUser, role: e.target.value as UserRole })} />
            </div>
            <button className="btn wide">Create user</button>
          </form>
        </Modal>
      )}

      {isPushModalOpen && pushTarget && (
        <Modal title={`Notify ${pushTarget.name}`} onClose={() => setIsPushModalOpen(false)} locked={busy}>
          <form onSubmit={handleSendPush}>
            <Field label="Title" required placeholder="Momo day at CC" value={pushData.title} onChange={e => setPushData({ ...pushData, title: e.target.value })} />
            <Area label="Message" required value={pushData.body} onChange={e => setPushData({ ...pushData, body: e.target.value })} />
            <button className="btn wide" disabled={busy}>{busy ? 'Sending…' : `Send to ${pushTarget.name}`}</button>
          </form>
        </Modal>
      )}

      <ConfirmationModal
        isOpen={!!roleChange}
        onClose={() => setRoleChange(null)}
        onConfirm={() => { const target = roleChange!; setRoleChange(null); handleChangeRole(target); }}
        title={roleChange?.role === UserRole.ADMIN ? 'Remove admin access?' : 'Make them an admin?'}
        message={roleChange?.role === UserRole.ADMIN ? `${roleChange?.name} goes back to being a student.` : `${roleChange?.name} will be able to edit every vendor and user.`}
        confirmText={roleChange?.role === UserRole.ADMIN ? 'Remove access' : 'Make admin'}
        variant={roleChange?.role === UserRole.ADMIN ? 'danger' : 'default'}
      />
    </>
  );
};

export default AdminUsers;
