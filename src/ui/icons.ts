/** The lantern from the concept page, lit or spent. */
export const lanternIcon = (lit: boolean): string => {
  const metal = lit ? '#7a3d18' : '#4c3442';
  const glass = lit
    ? '<rect x="9" y="13" width="14" height="16" rx="3" fill="#ffc928"/><ellipse cx="16" cy="21" rx="3.4" ry="5" fill="#fff8dc"/>'
    : `<rect x="9" y="13" width="14" height="16" rx="3" fill="#ffffff55" stroke="${metal}" stroke-width="1.5"/>`;
  return `<svg viewBox="4 0 24 34" aria-hidden="true"><path d="M11 9a5 5 0 0 1 10 0" fill="none" stroke="#fff" stroke-width="2.5"/><path d="M8 13l3-4h10l3 4z" fill="${metal}"/>${glass}<rect x="7" y="29" width="18" height="4" rx="1.5" fill="${metal}"/></svg>`;
};

export const starIcon = (on: boolean): string =>
  `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3.5l3.7 7.9 8.6 1.1-6.3 6 1.6 8.6L16 22.9l-7.6 4.2 1.6-8.6-6.3-6 8.6-1.1z" fill="${on ? '#ffc928' : 'none'}" stroke="${on ? '#d9930a' : '#c9b48f'}" stroke-width="2" stroke-linejoin="round"/></svg>`;

export const bellIcon = (rung: boolean): string =>
  `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 4c-5 0-7.5 4-7.5 9 0 5-2 7-3.5 9.5h22c-1.5-2.5-3.5-4.5-3.5-9.5 0-5-2.5-9-7.5-9z" fill="${rung ? '#ffc928' : '#ffffff55'}" stroke="${rung ? '#7a3d18' : '#fff'}" stroke-width="2" stroke-linejoin="round"/><circle cx="16" cy="26.5" r="2.5" fill="${rung ? '#7a3d18' : '#fff'}"/></svg>`;

const line = (d: string): string =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;

export const restartIcon = line('M5 12a7 7 0 1 0 2.2-5.1M7 3v4.2h4.2');
export const menuIcon = line('M5 7h14M5 12h14M5 17h14');
export const backIcon = line('M14.5 5.5L8 12l6.5 6.5');
export const lockIcon = line('M7 11h10v8H7zM9 11V8a3 3 0 0 1 6 0v3');
