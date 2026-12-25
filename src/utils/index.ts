import { mirrorToDevice } from './native';

// Debug utilities
export const debugLog = (message: string, data?: any) => {
  if (process.env.NODE_ENV === 'development') {
    console.log(`[神社アプリ] ${message}`, data || '');
  }
};

// Format utilities
export * from './formatUtils';

// Additional utility functions
export const calculateBaseReward = (duration: number) => {
  const baseReward = Math.floor(duration / 30); // 30秒ごとに1ポイント
  return {
    culturalCapital: baseReward
  };
};

export const getCurrentSeasonalEvent = (now: Date = new Date()) => {
  const month = now.getMonth() + 1;

  if (month === 1) return { name: '正月' };
  if (month === 3 || month === 4) return { name: '桜' };
  if (month === 7 || month === 8) return { name: '夏祭り' };
  if (month === 11) return { name: '紅葉' };
  if (month === 12) return { name: '年末' };

  return null;
};

export const getTimeOfDay = (now: Date = new Date()) => {
  const hour = now.getHours();
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night';
};

// Local storage utilities
export const loadFromLocalStorage = <T>(key: string, defaultValue: T): T => {
  try {
    const item = localStorage.getItem(key);
    return item ? JSON.parse(item) : defaultValue;
  } catch (error) {
    console.error('Failed to load from localStorage:', error);
    return defaultValue;
  }
};

/** 保存できたかどうかを返す */
export const saveToLocalStorage = <T>(key: string, value: T): boolean => {
  try {
    const raw = JSON.stringify(value);
    localStorage.setItem(key, raw);
    mirrorToDevice(key, raw);
    return true;
  } catch (error) {
    console.error('Failed to save to localStorage:', error);
    return false;
  }
};
