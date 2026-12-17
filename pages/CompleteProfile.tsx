
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../services/supabase';
import CollegeEmailVerification from '../components/CollegeEmailVerification';
import { LPU_VERIFICATION_ON } from '../server/switches.js';
import Gate from '../components/Gate';
import { Choice, Field } from '../components/ui/Field';

const CompleteProfile: React.FC = () => {
    const navigate = useNavigate();
    const { completeGoogleSignup } = useAuth();

    const [formData, setFormData] = useState({
        name: '',
        semester: '',
    });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [showVerification, setShowVerification] = useState(false);

    useEffect(() => {
        const checkAuth = async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
                setFormData(prev => ({
                    ...prev,
                    name: user.user_metadata?.full_name || '',
                }));

                // Check if profile already exists (e.g., user already pressed Continue
                // but component re-mounted due to AuthContext state changes)
                const { data: profile } = await supabase
                    .from('users')
                    .select('id')
                    .eq('id', user.id)
                    .maybeSingle();

                if (profile) {
                    // Profile already exists — skip to verification
                    if (LPU_VERIFICATION_ON) setShowVerification(true);
                    else navigate('/', { replace: true });
                }
            } else {
                navigate('/login');
            }
        };
        checkAuth();
    }, [navigate]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
            setError('No authenticated user found.');
            return;
        }

        setLoading(true);
        const res = await completeGoogleSignup(formData, user);
        setLoading(false);

        if (res.success) {
            // Show verification step instead of navigating immediately
            if (LPU_VERIFICATION_ON) setShowVerification(true);
            else navigate('/', { replace: true });
        } else {
            setError(res.message);
        }
    };

    if (showVerification) {
        return (
            <Gate line="Nearly there." text="Step 2 of 2. Confirm your LPU email to get a verified badge, so people trust your splits.">
                <div className="modalish">
                    <CollegeEmailVerification
                        inline
                        onVerified={() => {
                            setTimeout(() => navigate('/'), 1500);
                        }}
                        onClose={() => navigate('/')}
                        onSkip={() => navigate('/')}
                    />
                </div>
            </Gate>
        );
    }

    return (
        <Gate line="Nearly there." text={`${LPU_VERIFICATION_ON ? 'Step 1 of 2. ' : ''}Two details so people know who they’re splitting with.`}>
            <form onSubmit={handleSubmit}>
                <h1 className="mid">Finish your profile</h1>
                {error && <p className="error" role="alert">{error}</p>}
                <Field label="Full name" name="name" required maxLength={100} autoComplete="name" value={formData.name} onChange={handleChange} />
                <Choice label="Semester" name="semester" required options={[['', 'Choose'], 1, 2, 3, 4, 5, 6, 7, 8]} value={formData.semester} onChange={handleChange} />
                <button className="btn wide" disabled={loading}>{loading ? 'Saving…' : 'Continue'}</button>
            </form>
        </Gate>
    );
};

export default CompleteProfile;
