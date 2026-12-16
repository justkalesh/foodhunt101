import { useState, useEffect } from 'react';
import { supabase } from '../services/supabase';
import { useAuth } from '../contexts/AuthContext';

// iPhone Safari doesn't have the Notification API at all
// Only fetched when notifications are on or being turned on
const loadMessaging = async () => {
    const [{ getToken, onMessage }, { messaging }] = await Promise.all([import('firebase/messaging'), import('../services/firebase')]);
    return { getToken, onMessage, messaging };
};
const TURNED_ON = 'fh-notifications-on';

const isNotificationSupported = typeof window !== 'undefined' && 'Notification' in window;

/** Pass listen: true once, in App. Other screens only read the permission or ask for it. */
export const usePushNotifications = ({ listen = false } = {}) => {
    const { user } = useAuth();
    const [token, setToken] = useState<string | null>(null);
    const [notification, setNotification] = useState<any>(null);

    const [permissionStatus, setPermissionStatus] = useState<NotificationPermission>(
        isNotificationSupported ? Notification.permission : 'denied'
    );

    const requestPermission = async () => {
        try {
            // Check if notifications are supported at all (iPhone Safari = NO)
            if (!isNotificationSupported) {
                console.log('Notification API not supported (likely iOS Safari)');
                return;
            }

            // Check if push notifications are supported
            if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
                console.log('Push notifications not supported in this browser');
                return;
            }

            const permission = await Notification.requestPermission();
            setPermissionStatus(permission);
            if (permission === 'granted') {
                // Get existing service worker registration (from VitePWA)
                const registration = await navigator.serviceWorker.ready;

                // Check if pushManager is available (requires HTTPS)
                if (!registration.pushManager) {
                    console.log('Push notifications require HTTPS. Skipping token registration.');
                    return;
                }

                // Get Token using the existing service worker
                window.dispatchEvent(new Event(TURNED_ON));
                const { getToken, messaging } = await loadMessaging();
                const currentToken = await getToken(messaging, {
                    vapidKey: import.meta.env.VITE_FIREBASE_VAPID_KEY,
                    serviceWorkerRegistration: registration
                });

                if (currentToken) {
                    setToken(currentToken);
                    // Save token to Supabase
                    if (user) {
                        const { error } = await supabase
                            .from('users')
                            .update({ fcm_token: currentToken })
                            .eq('id', user.id);

                        if (error) console.error('Error saving FCM token:', error);
                    }
                } else {
                    console.log('No registration token available. Request permission to generate one.');
                }
            }
        } catch (error) {
            console.error('An error occurred while retrieving token. ', error);
        }
    };

    useEffect(() => {
        if (!user || !listen) return;

        // Skip everything if Notification API is not available (iOS Safari)
        if (!isNotificationSupported) return;

        // Try to recover token if already granted. If default, wait for user.
        if (Notification.permission === 'granted') {
            requestPermission();
        }

        // Handle foreground messages, once permission is there
        let stop = () => {};
        let gone = false;
        const start = async () => {
            window.removeEventListener(TURNED_ON, start);
            try {
                const { onMessage, messaging } = await loadMessaging();
                if (gone) return;
                stop = onMessage(messaging, (payload) => {
                    setNotification(payload);
                    new Notification(payload.notification?.title || 'New Message', { body: payload.notification?.body, icon: '/logo.png' });
                });
            } catch (error) {
                console.error('Notifications could not start:', error);
            }
        };
        if (Notification.permission === 'granted') start();
        else window.addEventListener(TURNED_ON, start);

        return () => { gone = true; window.removeEventListener(TURNED_ON, start); stop(); };
    }, [user]);

    return { token, notification, permissionStatus, requestPermission };
};
