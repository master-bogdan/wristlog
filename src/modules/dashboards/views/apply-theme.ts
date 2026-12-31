import { COLORS } from '../constants/colors.constants.ts';
import type { ChartTheme } from '../services/chart-config.service.ts';

/**
 * Gives an element our colors for the current theme, and returns them with Obsidian's for the
 * charts, because a canvas can't use CSS variables. Obsidian's are read from the page, because a
 * card in a note is drawn before it is added there.
 */
export const applyTheme = (element: HTMLElement): ChartTheme => {
  const { body } = element.ownerDocument;
  const colors = COLORS[body.classList.contains('theme-dark') ? 'dark' : 'light'];
  const { band, warning, ...series } = colors;
  const style = getComputedStyle(body);
  const read = (name: string): string => style.getPropertyValue(name).trim();

  element.setCssProps(
    Object.fromEntries(
      Object.entries(colors).map(([name, color]) => [`--wristlog-${name}`, color]),
    ),
  );

  return {
    series,
    band,
    warning,
    text: read('--text-normal'),
    mutedText: read('--text-muted'),
    grid: read('--background-modifier-border'),
    surface: read('--background-primary'),
    font: style.fontFamily,
  };
};
