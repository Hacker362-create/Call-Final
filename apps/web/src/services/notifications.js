class NotificationService {
  constructor() {
    this.isSupported = 'Notification' in window;
    this.permission = 'default';
    this.onNotificationClick = null;
    this.onNotificationClose = null;
  }

  async requestPermission() {
    if (!this.isSupported) {
      console.warn('Notifications are not supported in this browser');
      return false;
    }

    try {
      this.permission = await Notification.requestPermission();
      return this.permission === 'granted';
    } catch (error) {
      console.error('Error requesting notification permission:', error);
      return false;
    }
  }

  hasPermission() {
    return this.permission === 'granted';
  }

  async showNotification(title, options = {}) {
    if (!this.hasPermission()) {
      const granted = await this.requestPermission();
      if (!granted) return false;
    }

    try {
      const notification = new Notification(title, {
        icon: '/favicon.svg',
        badge: '/favicon.svg',
        vibrate: [200, 100, 200],
        sound: 'default',
        requireInteraction: true,
        ...options
      });

      // Handle notification click
      notification.onclick = (event) => {
        event.preventDefault();
        if (this.onNotificationClick) {
          this.onNotificationClick(notification);
        }
        window.focus();
        notification.close();
      };

      // Handle notification close
      notification.onclose = () => {
        if (this.onNotificationClose) {
          this.onNotificationClose(notification);
        }
      };

      return notification;
    } catch (error) {
      console.error('Error showing notification:', error);
      return false;
    }
  }

  showIncomingCallNotification(callerName, callerTellyId) {
    return this.showNotification(`Incoming call from ${callerName}`, {
      body: `${callerName} (${callerTellyId}) is calling you`,
      tag: 'incoming-call',
      data: { type: 'incoming-call', callerName, callerTellyId }
    });
  }

  showMissedCallNotification(callerName, callerTellyId) {
    return this.showNotification(`Missed call from ${callerName}`, {
      body: `You missed a call from ${callerName} (${callerTellyId})`,
      tag: 'missed-call',
      data: { type: 'missed-call', callerName, callerTellyId }
    });
  }

  showCallEndedNotification(callerName, duration) {
    return this.showNotification('Call ended', {
      body: `Your call with ${callerName} ended (${duration})`,
      tag: 'call-ended',
      data: { type: 'call-ended', callerName, duration }
    });
  }

  showMessageNotification(sender, message) {
    return this.showNotification(`New message from ${sender}`, {
      body: message,
      tag: 'message',
      data: { type: 'message', sender, message }
    });
  }

  updateBadge(count) {
    if ('setAppBadge' in navigator) {
      navigator.setAppBadge(count);
    } else if ('badge' in navigator) {
      navigator.badge.set(count);
    }
  }

  clearBadge() {
    if ('clearAppBadge' in navigator) {
      navigator.clearAppBadge();
    } else if ('badge' in navigator) {
      navigator.badge.clear();
    }
  }

  isNotificationSilent() {
    // Check if the user has enabled silent notifications
    return localStorage.getItem('notificationsSilent') === 'true';
  }

  setNotificationSilent(silent) {
    localStorage.setItem('notificationsSilent', silent);
  }
}

// Create a singleton instance
const notificationService = new NotificationService();

export default notificationService;