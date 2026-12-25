// =============================================================================
// Format Utilities
// =============================================================================

// Format date
export const formatDate = (date: Date | number): string =>
  new Date(date).toLocaleDateString('ja-JP');

// Format time in MM:SS format
export const formatTime = (seconds: number): string => {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`;
};

// Format distance in meters
export const formatDistance = (meters: number): string => {
  if (meters < 1000) return `${Math.round(meters / 10) * 10}m`;
  return `${(meters / 1000).toFixed(meters < 10000 ? 1 : 0)}km`;
};
