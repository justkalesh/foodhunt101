import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Bell, CirclePercent, History, LifeBuoy, Palette, ShieldCheck, Star } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { api } from '../services/mockDatabase';
import { User, Review, MealSplit, UserRole } from '../types';
import Band from '../components/Band';
import Modal from '../components/ui/Modal';
import { Choice, Field } from '../components/ui/Field';
import { PageLoading } from '../components/ui/LoadingSpinner';
import ImageUpload from '../components/ui/ImageUpload';
import { deleteImage } from '../utils/uploadImage';
import CollegeEmailVerification from '../components/CollegeEmailVerification';
import VerifiedBadge from '../components/VerifiedBadge';
import { LPU_VERIFICATION_ON } from '../server/switches.js';
import { useHelpChat } from '../components/MegaFooter';
import { usePushNotifications } from '../hooks/usePushNotifications';
import { usePageMeta } from '../hooks/usePageMeta';
import { useProfile as useProfileQuery, useActivity } from '../hooks/useProfile';
import { clock, day, nearDay, rs } from '../utils/format';
import { notify } from '../utils/notify';

const levelFor = (points: number) => points >= 300 ? 'Gold member' : points >= 100 ? 'Silver member' : 'Bronze member';

const Profile: React.FC = () => {
   usePageMeta({
     title: 'My Profile — Food-Hunt',
     description: 'Manage your Food-Hunt profile, view your activity, reviews, and meal splits.',
     canonicalPath: '/profile',
     noIndex: true,
   });
   const { user, logout, updateUser } = useAuth();
   const { userId } = useParams<{ userId: string }>();
   const { theme, setTheme } = useTheme();
   const navigate = useNavigate();

   const isOwnProfile = !userId || (user && user.id === userId);
   const targetUserId = isOwnProfile ? user?.id : userId;
   const [displayUser, setDisplayUser] = useState<User | null>(null);

   const [loading, setLoading] = useState(true);
   const [activity, setActivity] = useState<{ recentReviews: Review[], recentSplits: MealSplit[] }>({ recentReviews: [], recentSplits: [] });
   const [activeSplit, setActiveSplit] = useState<MealSplit | null>(null);
   const [isEditing, setIsEditing] = useState(false);
   const [formData, setFormData] = useState({ name: '', semester: '', pfp_url: '' });
   const [saving, setSaving] = useState(false);
   const [showVerifyModal, setShowVerifyModal] = useState(false);

   // TanStack Query: cached profile and activity data
   const { data: queriedProfile, isError: profileMissing } = useProfileQuery(targetUserId);
   const { data: queriedActivity } = useActivity(targetUserId);
   const { permissionStatus, requestPermission } = usePushNotifications();
   const help = useHelpChat();

   // A profile that can't be found must not load forever
   useEffect(() => { if (profileMissing && !isOwnProfile) setLoading(false); }, [profileMissing, isOwnProfile]);

   useEffect(() => {
      if (isOwnProfile && !user) {
         navigate('/login');
         return;
      }
   }, [isOwnProfile, user, navigate]);

   // Sync profile data from query cache or auth context
   useEffect(() => {
      const targetUser = isOwnProfile ? user : queriedProfile;
      if (!targetUser) return;

      setDisplayUser(targetUser);
      setFormData({
         name: targetUser.name,
         semester: targetUser.semester,
         pfp_url: targetUser.pfp_url || ''
      });
   }, [isOwnProfile, user, queriedProfile]);

   // Sync activity data from query cache
   useEffect(() => {
      if (queriedActivity) {
         setActivity(queriedActivity as any);
      }
   }, [queriedActivity]);

   // Handle active split resolution
   useEffect(() => {
      const resolveActiveSplit = async () => {
         const targetUser = isOwnProfile ? user : queriedProfile;
         if (!targetUser) return;

         if (targetUser.active_split_id) {
            const splitRes = await api.splits.getById(targetUser.active_split_id);
            if (splitRes.success && splitRes.data) {
               const split = splitRes.data;
               const isExpired = split.split_time && new Date(split.split_time) < new Date();
               if (split.is_closed || isExpired) {
                  setActiveSplit(null);
                  if (isOwnProfile) {
                     await api.users.updateProfile(targetUser.id, { active_split_id: null } as any);
                     updateUser({ ...targetUser, active_split_id: null });
                  }
               } else {
                  setActiveSplit(split);
               }
            } else {
               setActiveSplit(null);
               if (isOwnProfile) {
                  await api.users.updateProfile(targetUser.id, { active_split_id: null } as any);
                  updateUser({ ...targetUser, active_split_id: null });
               }
            }
         } else {
            setActiveSplit(null);
         }
         setLoading(false);
      };

      resolveActiveSplit();
   }, [queriedProfile, user, isOwnProfile]);

   const [imgError, setImgError] = useState(false);

   useEffect(() => {
      setImgError(false);
   }, [formData.pfp_url]);

   const handleSave = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!displayUser) return;
      setSaving(true);
      const res = await api.users.updateProfile(displayUser.id, formData);
      if (res.success && res.data) {
         // The old photo is deleted only once the new one is saved
         if (displayUser.pfp_url && displayUser.pfp_url !== res.data.pfp_url) deleteImage(displayUser.pfp_url);
         if (isOwnProfile) updateUser(res.data);
         setDisplayUser(res.data);
         setIsEditing(false);
         notify.ok('Profile saved.');
      } else {
         notify.bad(res.message);
      }
      setSaving(false);
   };

   if (loading) return <PageLoading message="Opening the profile…" />;
   if (!displayUser) {
      return (
         <>
            <Band><h1 className="big">We can’t find that person</h1></Band>
            <div className="pad empty"><p>The profile may have been removed, or the link is wrong.</p><Link className="btn" to="/">Back to home</Link></div>
         </>
      );
   }

   const points = displayUser.loyalty_points || 0;
   const pastSplits = activity.recentSplits.filter(x => x.is_closed);
   const pfp = displayUser.pfp_url && !imgError ? displayUser.pfp_url : '';

   const copyId = async () => {
      await navigator.clipboard.writeText(displayUser.uid || '');
      notify.ok('ID copied.');
   };

   return (
      <>
         <Band className="me">
            <div className="id">
               {pfp
                  ? <img className="pic xl" src={pfp} alt="" onError={() => setImgError(true)} />
                  : <span className="pic xl" aria-hidden="true">{(displayUser.name || '?')[0]?.toUpperCase()}</span>}
               <div style={{ minWidth: 0 }}>
                  <h1 className="big named"><span>{displayUser.name}</span>{displayUser.is_verified && <VerifiedBadge />}</h1>
                  <p className="where">
                     <span className="wide-only">Semester {displayUser.semester}. {displayUser.uid && <>{isOwnProfile ? 'Friends can find you with ID' : 'ID'} <b className="num">{displayUser.uid}</b>. </>}</span>
                     {(isOwnProfile || user?.role === UserRole.ADMIN) && <span className="mail">{displayUser.email}</span>}
                  </p>
                  <div className="chips acts">
                     {isOwnProfile ? (
                        <>
                           {user?.role === UserRole.ADMIN && <Link to="/admin">Admin</Link>}
                           <button onClick={() => setIsEditing(true)}>Edit profile</button>
                           {displayUser.uid && <button onClick={copyId}>Copy ID</button>}
                        </>
                     ) : (
                        <button onClick={() => navigate(`/inbox?userId=${displayUser.id}&userName=${encodeURIComponent(displayUser.name)}`)}>Message {displayUser.name.split(' ')[0]}</button>
                     )}
                  </div>
               </div>
            </div>
            {/* Phones: the same details as separate, labelled boxes */}
            <dl className="mefacts">
               <div className="hot"><dt>Points</dt><dd className="num">{points}</dd></div>
               <div><dt>Level</dt><dd>{levelFor(points).split(' ')[0]}</dd></div>
               <div><dt>Semester</dt><dd>{displayUser.semester || '–'}</dd></div>
               {displayUser.uid && <div><dt>{isOwnProfile ? 'Your ID' : 'ID'}</dt><dd className="num">{displayUser.uid}</dd></div>}
            </dl>
            <div className="pts"><b className="num">{points}</b>points, {levelFor(points).toLowerCase()}</div>
         </Band>

         <div className="pad cols cards">
            <div>
               {/* Open splits are anonymous, so other people's are not shown */}
               {isOwnProfile && <section>
                  <h2 className="mid"><CirclePercent aria-hidden="true" />Your split</h2>
                  <ul className="list">
                     {activeSplit ? (
                        <li>
                           <div>
                              <b>{activeSplit.dish_name}</b>
                              <p>{activeSplit.vendor_name}, {activeSplit.split_time ? `${nearDay(activeSplit.split_time).toLowerCase()} at ${clock(activeSplit.split_time)}` : activeSplit.time_note}</p>
                           </div>
                           <b className="num">{rs(activeSplit.total_price / activeSplit.people_needed)}</b>
                        </li>
                     ) : (
                        <li><p>You haven’t joined a split yet. <Link to="/splits">Find one</Link></p></li>
                     )}
                  </ul>
               </section>}
               <section>
                  <h2 className="mid"><History aria-hidden="true" />Recent splits</h2>
                  <ul className="list">
                     {pastSplits.map(x => (
                        <li key={x.id}><div><b>{x.dish_name}</b><p>{x.vendor_name}, {day(x.split_time || x.created_at)}</p></div><b className="num">{rs(x.total_price / x.people_needed)}</b></li>
                     ))}
                     {!pastSplits.length && <li><p>No past splits yet.</p></li>}
                  </ul>
               </section>
               <section>
                  <h2 className="mid"><Star aria-hidden="true" />Recent reviews</h2>
                  <ul className="list">
                     {activity.recentReviews.map(x => (
                        <li key={x.id}>
                           <div><b><Link to={`/vendors/${x.vendor_id}`}>{(x as any).vendor_name || 'A stall'}</Link></b><p>{x.review_text}</p></div>
                           <span className="rate"><b>{x.rating}</b><Star aria-hidden="true" /><span className="vh">out of 5</span></span>
                        </li>
                     ))}
                     {!activity.recentReviews.length && <li><p>No reviews yet.</p></li>}
                  </ul>
               </section>
            </div>

            {isOwnProfile && (
               <div>
                  {!displayUser.is_verified && (
                     <section>
                        <h2 className="small"><ShieldCheck aria-hidden="true" />Get the verified badge</h2>
                        {LPU_VERIFICATION_ON ? (
                           <>
                              <p className="soft" style={{ marginTop: 6 }}>Confirm your @lpu.in email so people know you’re a real student.</p>
                              <button className="btn" onClick={() => setShowVerifyModal(true)}>Verify with LPU email</button>
                           </>
                        ) : (
                           <>
                              <p className="soft" style={{ marginTop: 6 }}>Soon you’ll be able to show that you’re a real LPU student. We’re still working on it.</p>
                              <button className="btn" disabled>Work in progress</button>
                           </>
                        )}
                     </section>
                  )}
                  <section>
                     <h2 className="small"><Palette aria-hidden="true" />Theme</h2>
                     <div className="chips" role="group" aria-label="Theme">
                        {([['light', 'Light'], ['dark', 'Dark'], ['system', 'Auto']] as const).map(([value, text]) => (
                           <button key={value} aria-pressed={theme === value} onClick={() => setTheme(value)}>{text}</button>
                        ))}
                     </div>
                  </section>
                  <section>
                     <h2 className="small"><Bell aria-hidden="true" />Notifications</h2>
                     {permissionStatus === 'granted' ? <p className="soft" style={{ marginTop: 6 }}>On. You’ll hear about messages and split requests.</p>
                        : permissionStatus === 'denied' ? <p className="soft" style={{ marginTop: 6 }}>Off, or not supported here. You can allow them in your browser’s site settings.</p>
                        : <button className="btn line" onClick={requestPermission}>Turn on notifications</button>}
                  </section>
                  <section>
                     <h2 className="small"><LifeBuoy aria-hidden="true" />Help</h2>
                     <p className="soft" style={{ marginTop: 6 }}>Chat with us, or email <a href="mailto:foodhunt101lpu@gmail.com">foodhunt101lpu@gmail.com</a>.</p>
                     <div className="chips"><button onClick={help}>Chat with the team</button><button onClick={logout}>Log out</button></div>
                  </section>
               </div>
            )}
         </div>

         {isEditing && (
            <Modal title="Edit your profile" onClose={() => setIsEditing(false)} locked={saving}>
               <form onSubmit={handleSave}>
                  <Field label="Full name" required maxLength={100} autoComplete="name" value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} />
                  <Choice label="Semester" options={[...new Set([1, 2, 3, 4, 5, 6, 7, 8].map(String).concat(formData.semester ? [String(formData.semester)] : []))]} value={formData.semester} onChange={e => setFormData({ ...formData, semester: e.target.value })} />
                  <ImageUpload
                     label="Profile photo" folder="profiles" compact
                     currentUrl={formData.pfp_url || undefined}
                     onUpload={url => setFormData(f => ({ ...f, pfp_url: url }))}
                     onDelete={() => setFormData(f => ({ ...f, pfp_url: '' }))}
                  />
                  <button className="btn wide" disabled={saving}>{saving ? 'Saving…' : 'Save profile'}</button>
               </form>
            </Modal>
         )}
         {LPU_VERIFICATION_ON && showVerifyModal && (
            <CollegeEmailVerification
               onVerified={() => setDisplayUser({ ...displayUser, is_verified: true })}
               onClose={() => setShowVerifyModal(false)}
            />
         )}
      </>
   );
};

export default Profile;
