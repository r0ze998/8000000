import React from 'react';

const PATHS = {
  shrine: 'M3 5.2c3 .9 15 .9 18 0M5 9.4h14M7.6 6v14M16.4 6v14M12 5.9v3.5',
  pray: 'M12 3.5c-1.8 3-3 6.300-3 9.500L5.500 16.500V20.500H18.500V16.500L15 13C15 9.800 13.800 6.500 12 3.500zM12 3.500V20.500',
  map: 'M12 21s-6.500-6.200-6.500-11a6.500 6.500 0 0 1 13 0c0 4.800-6.500 11-6.500 11zM12 12.300a2.300 2.300 0 1 0 0-4.600 2.300 2.300 0 0 0 0 4.600z',
  book: 'M5 4h12.500a1.500 1.500 0 0 1 1.500 1.500V20H6.500A1.500 1.500 0 0 1 5 18.500zM8.500 4v16M12 8h4M12 11.500h4',
  close: 'M6 6l12 12M18 6L6 18',
  search: 'M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13zM15.300 15.300L20 20',
  locate: 'M12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM12 2.500v4M12 17.500v4M2.500 12h4M17.500 12h4',
  rotate: 'M19 12a7 7 0 1 1-2.200-5.100M19.500 3.500v4.300h-4.300',
  store: 'M4 8.500h16V20H4zM4 8.500L6.500 4h11L20 8.500M9.500 12.500h5',
  edit: 'M5 19l.8-3.700L16.300 4.800a1.500 1.500 0 0 1 2.100 0l.8.8a1.500 1.500 0 0 1 0 2.100L8.700 18.200z',
  check: 'M5 12.500l4.500 4.500L19 7.500',
  chevron: 'M9 5.500l6.500 6.500L9 18.500',
  route: 'M6 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8 18h6.500a3 3 0 0 0 0-6h-5a3 3 0 0 1 0-6H16',
  share: 'M12 15V3.500M8 7l4-3.500L16 7M8.500 10.500H6V20.500H18V10.500H15.500',
  plus: 'M12 5v14M5 12h14',
  mark: 'M7 4h10v16l-5-4-5 4z',
  scroll: 'M7 4h10a2 2 0 0 1 2 2v14H9a2 2 0 0 1-2-2zM7 4a2 2 0 0 0-2 2v2h2M10.500 9h5M10.500 13h5'
} as const;

export type IconName = keyof typeof PATHS;

const Icon: React.FC<{ name: IconName; size?: number }> = ({ name, size = 24 }) => (
  <svg
    className="icon"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={PATHS[name]} />
  </svg>
);

export default Icon;
