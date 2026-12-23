import { initializeApp } from "firebase/app";
import { getMessaging, getToken, onMessage, isSupported } from "firebase/messaging";
import { saveFCMToken } from "@/services/notificationService";

const firebaseConfig = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: import.meta.env.VITE_FIREBASE_APP_ID,
    measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID
};

// تأكد من أن المتغير موجود فعلاً لتفادي أي التباس
const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY;

const app = initializeApp(firebaseConfig);

// تهيئة Messaging فقط إذا كان المتصفح يدعمه (يتطلب HTTPS غالباً)
let messagingInstance = null;

// كشف Safari / iOS لتقديم رسالة أوضح للمستخدمين
const isSafariOrIOS = () => {
    if (typeof window === "undefined" || typeof navigator === "undefined") return false;
    const ua = navigator.userAgent || "";
    const iOS = /iPad|iPhone|iPod/.test(ua) && !(window).MSStream;
    const safari = /^((?!chrome|android).)*safari/i.test(ua);
    return iOS || safari;
};

// دالة للتحقق من دعم المتصفح لـ Messaging
export const isMessagingSupported = async () => {
    try {
        // Firebase Cloud Messaging للويب لا يدعم Safari (خاصة iOS) حالياً
        if (isSafariOrIOS()) {
            console.warn("⚠️ Firebase Web Push is not supported on Safari / iOS in this project.");
            return false;
        }
        return await isSupported();
    } catch (error) {
        return false;
    }
};

// تهيئة Messaging بشكل آمن عند الحاجة
const initMessaging = async () => {
    if (messagingInstance) return messagingInstance;
    const supported = await isMessagingSupported();
    if (supported) {
        messagingInstance = getMessaging(app);
        console.log("✅ Firebase Messaging initialized successfully");
        return messagingInstance;
    }
    console.warn("⚠️ Firebase Messaging is not supported in this environment (likely due to insecure context, browser limits, or Safari/iOS).");
    return null;
};

/**
 * طلب إذن الإشعارات وتوليد الـFCM Token وحفظه مباشرة في Supabase
 */
export const requestNotificationPermission = async () => {
    try {
        if (!("Notification" in window)) {
            console.warn("Notifications are not supported in this browser");
            return null;
        }

        // مسار بديل لأجهزة iOS / Safari: طلب إذن الإشعارات فقط بدون FCM Token
        if (isSafariOrIOS()) {
            console.warn("Safari / iOS detected - using local Notification permission flow without Firebase token.");

            const permission = await Notification.requestPermission();
            console.log("🔔 (iOS / Safari) Notification permission status:", permission);

            if (permission !== "granted") {
                console.warn("Notification permission not granted on Safari / iOS:", permission);
                return null;
            }

            // حفظ حالة الإذن محلياً لاستخدامها في الواجهة فقط
            try {
                window.localStorage.setItem('ios-notification-permission', permission);
            } catch {
                // تجاهل أي أخطاء في التخزين المحلي
            }

            // نعيد قيمة رمزية لاعتبار العملية ناجحة في الواجهة
            return "ios-local-notifications-enabled";
        }

        const messaging = await initMessaging();
        if (!messaging) {
            console.warn("❌ Messaging is not supported or could not be initialized");
            return null;
        }

        console.log("📣 Requesting notification permission...");
        const permission = await Notification.requestPermission();
        console.log("🔔 Notification permission status:", permission);

        if (permission !== "granted") {
            console.warn("Notification permission not granted:", permission);
            console.error("❌ Notification permission denied or default");
            return null;
        }

        if (!vapidKey) {
            console.error("❌ VITE_FIREBASE_VAPID_KEY is missing from environment variables");
            return null;
        }

        console.log("🔑 Using VAPID key from env:", vapidKey.substring(0, 10) + "...");
        const token = await getToken(messaging, { vapidKey });

        if (!token) {
            console.warn("⚠️ getToken returned empty token");
            console.error("❌ Failed to generate FCM token");
            return null;
        }

        console.log("✅ FCM Token generated successfully");

        // حفظ التوكن في Supabase (حتى لو المستخدم غير مسجّل دخول)
        const saved = await saveFCMToken(token);
        if (saved) {
            console.log("✅ Token saved to Supabase successfully");
        } else {
            console.error("❌ Failed to save token to Supabase");
        }

        return token;
    } catch (error) {
        console.error("❌ Error while requesting notification permission or generating token:", error);
        return null;
    }
};

/**
 * الاشتراك في رسائل FCM عندما يكون التبويب في الـforeground
 * @param {function} onMessageCallback دالة اختيارية تُستدعى عند استقبال رسالة
 * @returns {function} دالة لإلغاء الاشتراك
 */
export const initForegroundMessagingListener = (onMessageCallback) => {
    let unsubscribe = () => { };

    initMessaging().then(messaging => {
        if (!messaging) {
            console.warn("Messaging is not supported, cannot attach onMessage listener");
            return;
        }

        console.log("📥 Initializing foreground FCM onMessage listener...");
        unsubscribe = onMessage(messaging, (payload) => {
            console.log("📩 Foreground FCM message received:", payload);
            if (onMessageCallback) {
                onMessageCallback(payload);
            }
        });
    }).catch(error => {
        console.error("❌ Error initializing foreground messaging listener:", error);
    });

    return () => unsubscribe();
};