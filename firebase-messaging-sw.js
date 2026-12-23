importScripts('https://www.gstatic.com/firebasejs/10.7.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.7.1/firebase-messaging-compat.js');

// Use environment variables for Firebase config in service worker
// Note: Service workers can't access import.meta.env directly, so we need to pass them from the main app
// For now, using the same config as in firebase.js, but this should be updated to use env vars
const firebaseConfig = {
    apiKey: self.FIREBASE_API_KEY || "AIzaSyD3m2KVJYkpDVEALA1MgswqprALh4azWzk",
    authDomain: self.FIREBASE_AUTH_DOMAIN || "noor-stations.firebaseapp.com",
    projectId: self.FIREBASE_PROJECT_ID || "noor-stations",
    storageBucket: self.FIREBASE_STORAGE_BUCKET || "noor-stations.firebasestorage.app",
    messagingSenderId: self.FIREBASE_MESSAGING_SENDER_ID || "208329740048",
    appId: self.FIREBASE_APP_ID || "1:208329740048:web:eb3b4089f6ed85640edf95",
    measurementId: self.FIREBASE_MEASUREMENT_ID || "G-W7KC8ZDT5Z"
};

firebase.initializeApp(firebaseConfig);

const messaging = firebase.messaging();

// Handle background notifications
messaging.onBackgroundMessage((payload) => {
    console.log('Background Message:', payload);

    const notificationTitle = payload.notification?.title || 'محطات نور خوي';
    const notificationOptions = {
        body: payload.notification?.body || '',
        icon: payload.notification?.icon || '/lovable-uploads/7d04d515-ba22-4ed7-9bba-9b93a0f1eba3.png',
        image: payload.notification?.image,
        badge: '/lovable-uploads/7d04d515-ba22-4ed7-9bba-9b93a0f1eba3.png',
        data: payload.data,
        requireInteraction: true,
        vibrate: [200, 100, 200],
        tag: payload.data?.notificationId || 'noor-notification'
    };

    return self.registration.showNotification(notificationTitle, notificationOptions);
});

// Handle notification click
self.addEventListener('notificationclick', (event) => {
    event.notification.close();

    const urlToOpen = event.notification.data?.link || '/';

    event.waitUntil(
        clients.matchAll({ type: 'window', includeUncontrolled: true })
            .then((clientList) => {
                // Check if there's already a window open
                for (const client of clientList) {
                    if (client.url === urlToOpen && 'focus' in client) {
                        return client.focus();
                    }
                }
                // Open new window if none exists
                if (clients.openWindow) {
                    return clients.openWindow(urlToOpen);
                }
            })
    );
});
