import * as admin from 'firebase-admin';

// In a real app, this would be initialized with a service account JSON
// admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
let initialized = false;

export const initPushServices = () => {
    try {
        if (!admin.apps.length) {
            // Mock initialization for scaffold
            initialized = true;
            console.log("Firebase Admin VoIP Push services initialized.");
        }
    } catch (err) {
        console.error("Failed to init Firebase Admin:", err);
    }
};

/**
 * Sends a high-priority data payload to wake up the recipient device.
 * Used for iOS VoIP Push (CallKit) and Android FCM Data messages.
 */
export const sendVoipPushNotification = async (deviceToken: string, callerName: string, sessionId: string, callType: string) => {
    if (!initialized) return;

    const message = {
        token: deviceToken,
        // MUST be data-only for VoIP background wake
        data: {
            type: 'incoming_call',
            callerName: callerName,
            sessionId: sessionId,
            callType: callType,
            timestamp: String(Date.now())
        },
        android: {
            priority: 'high' as const,
        },
        apns: {
            headers: {
                'apns-priority': '10',
                'apns-push-type': 'voip', // Critical for CallKit wake
            },
            payload: {
                aps: {
                    contentAvailable: true,
                }
            }
        }
    };

    try {
        console.log(`[PUSH ENGINE] Dispatching high-priority VoIP Push to ${deviceToken.substring(0, 10)}...`);
        // Actual dispatch (commented out until fully configured):
        // await admin.messaging().send(message);
    } catch (error) {
        console.error("Push delivery failed:", error);
    }
};
