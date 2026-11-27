import React, { createContext, useContext, useState, useEffect } from 'react';
import { audioSynth } from '../utils/audioSynth';

export type UITheme = 'crimson-flow' | 'cinematic' | 'tactical' | 'executive';

interface ThemeContextType {
  theme: UITheme;
  setTheme: (theme: UITheme) => void;
  soundEnabled: boolean;
  toggleSound: () => void;
  isCommandDeckMode: boolean;
  toggleCommandDeckMode: () => void;
  playClick: () => void;
  playRadar: () => void;
  playAlarm: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<UITheme>('crimson-flow');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [isCommandDeckMode, setIsCommandDeckMode] = useState<boolean>(false);

  useEffect(() => {
    // Apply theme class to document body
    document.documentElement.classList.remove('theme-crimson-flow', 'theme-cinematic', 'theme-tactical', 'theme-executive');
    document.documentElement.classList.add(`theme-${theme}`);
    audioSynth.enabled = soundEnabled;
  }, [theme, soundEnabled]);

  const setTheme = (t: UITheme) => {
    setThemeState(t);
    if (soundEnabled) audioSynth.playToggle();
  };

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    audioSynth.enabled = next;
    if (next) audioSynth.playRadarPing();
  };

  const toggleCommandDeckMode = () => {
    setIsCommandDeckMode(!isCommandDeckMode);
    if (soundEnabled) audioSynth.playToggle();
  };

  const playClick = () => {
    if (soundEnabled) audioSynth.playClick();
  };

  const playRadar = () => {
    if (soundEnabled) audioSynth.playRadarPing();
  };

  const playAlarm = () => {
    if (soundEnabled) audioSynth.playEmergencyAlarm();
  };

  return (
    <ThemeContext.Provider
      value={{
        theme,
        setTheme,
        soundEnabled,
        toggleSound,
        isCommandDeckMode,
        toggleCommandDeckMode,
        playClick,
        playRadar,
        playAlarm,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
