import React, { useEffect, useState } from 'react';

const SETTINGS_STORAGE_KEY = 'telly_settings';

const DEFAULT_SETTINGS = {
  audioInput: 'default',
  audioOutput: 'default',
  videoDevice: 'default',
  ringtone: 'default',
  notifications: true,
  autoAnswer: false,
  callRecording: false,
  theme: 'dark'
};

const inputStyle = {
  width: '100%',
  background: 'rgba(255,255,255,0.1)',
  border: '1px solid var(--panel-border)',
  color: 'white',
  padding: 8,
  borderRadius: 8
};

const readSavedSettings = () => {
  try {
    const saved = localStorage.getItem(SETTINGS_STORAGE_KEY);
    return saved ? { ...DEFAULT_SETTINGS, ...JSON.parse(saved) } : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
};

const applyTheme = (theme) => {
  document.documentElement.dataset.theme = theme;
};

const SettingsPanel = ({ user, onClose }) => {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saveStatus, setSaveStatus] = useState('');
  const [devices, setDevices] = useState({
    audioInputs: [],
    audioOutputs: [],
    videoDevices: []
  });

  useEffect(() => {
    let ignore = false;

    const loadSettings = async () => {
      setLoading(true);
      setError('');

      const storedSettings = readSavedSettings();
      if (!ignore) {
        setSettings(storedSettings);
        applyTheme(storedSettings.theme);
      }

      try {
        if (!navigator.mediaDevices?.enumerateDevices) {
          throw new Error('Device selection is not supported in this browser.');
        }

        const mediaDevices = await navigator.mediaDevices.enumerateDevices();
        if (!ignore) {
          setDevices({
            audioInputs: mediaDevices.filter((device) => device.kind === 'audioinput'),
            audioOutputs: mediaDevices.filter((device) => device.kind === 'audiooutput'),
            videoDevices: mediaDevices.filter((device) => device.kind === 'videoinput')
          });
        }
      } catch (deviceError) {
        if (!ignore) {
          setError(deviceError.message || 'Unable to detect your media devices.');
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };

    loadSettings();

    return () => {
      ignore = true;
    };
  }, []);

  const updateSetting = (key, value) => {
    setSettings((current) => {
      const next = { ...current, [key]: value };
      if (key === 'theme') {
        applyTheme(value);
      }
      return next;
    });
    setSaveStatus('');
  };

  const saveSettings = () => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
      setSaveStatus('Saved locally on this device.');
    } catch {
      setError('Unable to save settings on this device.');
    }
  };

  const resetSettings = () => {
    localStorage.removeItem(SETTINGS_STORAGE_KEY);
    setSettings(DEFAULT_SETTINGS);
    setSaveStatus('Settings restored to defaults.');
    applyTheme(DEFAULT_SETTINGS.theme);
  };

  const testAudio = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const audioContext = new AudioContext();
      const oscillator = audioContext.createOscillator();

      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(440, audioContext.currentTime);
      oscillator.connect(audioContext.destination);
      oscillator.start();
      oscillator.stop(audioContext.currentTime + 0.5);

      window.setTimeout(() => {
        stream.getTracks().forEach((track) => track.stop());
        audioContext.close().catch(() => {});
      }, 1000);

      setSaveStatus('Audio test played successfully.');
    } catch (audioError) {
      alert(`Error testing audio: ${audioError.message}`);
    }
  };

  return (
    <div className="telly-app">
      <div className="glass-panel" style={{ maxWidth: 640, margin: '20px auto', padding: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <div>
            <h2 style={{ margin: 0 }}>Settings</h2>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
              Your preferences are stored locally for this browser.
            </div>
          </div>
          <button onClick={onClose} style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
            ✕
          </button>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: 40 }}>
            <div>Loading settings...</div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {error && (
              <div style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.35)', color: '#fca5a5', padding: 12, borderRadius: 12 }}>
                {error}
              </div>
            )}
            {saveStatus && (
              <div style={{ background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.35)', color: '#86efac', padding: 12, borderRadius: 12 }}>
                {saveStatus}
              </div>
            )}

            <div>
              <h3 style={{ margin: '0 0 15px', fontSize: 16 }}>Audio Settings</h3>
              <div style={{ marginBottom: 15 }}>
                <label style={{ display: 'block', marginBottom: 5, fontSize: 14 }}>Microphone</label>
                <select value={settings.audioInput} onChange={(event) => updateSetting('audioInput', event.target.value)} style={inputStyle}>
                  <option value="default">Default</option>
                  {devices.audioInputs.map((device) => (
                    <option key={device.deviceId} value={device.deviceId}>
                      {device.label || `Microphone ${device.deviceId.slice(0, 5)}`}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ marginBottom: 15 }}>
                <label style={{ display: 'block', marginBottom: 5, fontSize: 14 }}>Speakers</label>
                <select value={settings.audioOutput} onChange={(event) => updateSetting('audioOutput', event.target.value)} style={inputStyle}>
                  <option value="default">Default</option>
                  {devices.audioOutputs.map((device) => (
                    <option key={device.deviceId} value={device.deviceId}>
                      {device.label || `Speaker ${device.deviceId.slice(0, 5)}`}
                    </option>
                  ))}
                </select>
              </div>

              <button onClick={testAudio} style={{ background: 'var(--primary)', border: 'none', color: 'white', padding: '8px 16px', borderRadius: 8, cursor: 'pointer' }}>
                Test Audio
              </button>
            </div>

            <div>
              <h3 style={{ margin: '0 0 15px', fontSize: 16 }}>Video Settings</h3>
              <div style={{ marginBottom: 15 }}>
                <label style={{ display: 'block', marginBottom: 5, fontSize: 14 }}>Camera</label>
                <select value={settings.videoDevice} onChange={(event) => updateSetting('videoDevice', event.target.value)} style={inputStyle}>
                  <option value="default">Default</option>
                  {devices.videoDevices.map((device) => (
                    <option key={device.deviceId} value={device.deviceId}>
                      {device.label || `Camera ${device.deviceId.slice(0, 5)}`}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <h3 style={{ margin: '0 0 15px', fontSize: 16 }}>Call Settings</h3>

              <div style={{ marginBottom: 15 }}>
                <label style={{ display: 'block', marginBottom: 5, fontSize: 14 }}>Ringtone</label>
                <select value={settings.ringtone} onChange={(event) => updateSetting('ringtone', event.target.value)} style={inputStyle}>
                  <option value="default">Default</option>
                  <option value="classic">Classic</option>
                  <option value="modern">Modern</option>
                  <option value="gentle">Gentle</option>
                </select>
              </div>

              {[
                ['notifications', 'Enable notifications'],
                ['autoAnswer', 'Auto-answer calls'],
                ['callRecording', 'Enable call recording']
              ].map(([key, label]) => (
                <div key={key} style={{ marginBottom: 15 }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={settings[key]}
                      onChange={(event) => updateSetting(key, event.target.checked)}
                      style={{ width: 18, height: 18 }}
                    />
                    <span style={{ fontSize: 14 }}>{label}</span>
                  </label>
                </div>
              ))}
            </div>

            <div>
              <h3 style={{ margin: '0 0 15px', fontSize: 16 }}>Appearance</h3>
              <select value={settings.theme} onChange={(event) => updateSetting('theme', event.target.value)} style={inputStyle}>
                <option value="dark">Dark</option>
                <option value="light">Light</option>
                <option value="auto">Auto</option>
              </select>
            </div>

            <div>
              <h3 style={{ margin: '0 0 15px', fontSize: 16 }}>Account</h3>
              <div style={{ background: 'rgba(0,0,0,0.3)', borderRadius: 12, padding: 16, display: 'grid', gap: 10 }}>
                <div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Username</div>
                  <div style={{ fontSize: 16, fontWeight: 'bold' }}>{user.username}</div>
                </div>
                <div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Telly ID</div>
                  <div style={{ fontSize: 16, fontWeight: 'bold' }}>{user.tellyId}</div>
                </div>
                {user.email && (
                  <div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Email</div>
                    <div style={{ fontSize: 16, fontWeight: 'bold' }}>{user.email}</div>
                  </div>
                )}
                <div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Account Type</div>
                  <div style={{ fontSize: 16, fontWeight: 'bold' }}>{user.isPremium ? 'Premium' : 'Free'}</div>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, justifyContent: 'space-between' }}>
              <button onClick={resetSettings} style={{ background: 'transparent', border: '1px solid var(--panel-border)', color: 'white', padding: '8px 16px', borderRadius: 8, cursor: 'pointer' }}>
                Reset Defaults
              </button>
              <div style={{ display: 'flex', gap: 10 }}>
                <button onClick={onClose} style={{ background: 'transparent', border: '1px solid var(--panel-border)', color: 'white', padding: '8px 16px', borderRadius: 8, cursor: 'pointer' }}>
                  Cancel
                </button>
                <button onClick={saveSettings} style={{ background: 'var(--primary)', border: 'none', color: 'white', padding: '8px 16px', borderRadius: 8, cursor: 'pointer' }}>
                  Save Settings
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default SettingsPanel;
