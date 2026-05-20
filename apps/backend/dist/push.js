"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendVoipPushNotification = exports.initPushServices = void 0;
const admin = __importStar(require("firebase-admin"));
// In a real app, this would be initialized with a service account JSON
// admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
let initialized = false;
const initPushServices = () => {
    try {
        if (!admin.apps.length) {
            // Mock initialization for scaffold
            initialized = true;
            console.log("Firebase Admin VoIP Push services initialized.");
        }
    }
    catch (err) {
        console.error("Failed to init Firebase Admin:", err);
    }
};
exports.initPushServices = initPushServices;
/**
 * Sends a high-priority data payload to wake up the recipient device.
 * Used for iOS VoIP Push (CallKit) and Android FCM Data messages.
 */
const sendVoipPushNotification = async (deviceToken, callerName, sessionId, callType) => {
    if (!initialized)
        return;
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
            priority: 'high',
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
    }
    catch (error) {
        console.error("Push delivery failed:", error);
    }
};
exports.sendVoipPushNotification = sendVoipPushNotification;
