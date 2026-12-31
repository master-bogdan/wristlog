/**
 * Checked for color blindness and contrast on Obsidian's default backgrounds. They are here and
 * not in styles.css, because Obsidian loads that file after an open dashboard is drawn again.
 */
export const COLORS = {
  light: {
    blue: '#257de0',
    orange: '#f47230',
    aqua: '#00b894',
    violet: '#6a4ce2',
    gray: '#9b9b9b',
    pale: '#9dbfe6',
    band: 'rgb(120 120 120 / 16%)',
    warning: '#b45309',
  },
  dark: {
    blue: '#338ced',
    orange: '#e76624',
    aqua: '#00a888',
    violet: '#9887ef',
    gray: '#7c7c7c',
    pale: '#3d5f85',
    band: 'rgb(160 160 160 / 18%)',
    warning: '#fbb315',
  },
};
