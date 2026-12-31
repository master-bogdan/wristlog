import type { ChartTheme } from '../services/chart-config.service.ts';

/**
 * A canvas can't use CSS variables, so their current values are read. They come from the page,
 * because a card in a note is drawn before Obsidian adds it there.
 */
export const readTheme = ({ ownerDocument }: HTMLElement): ChartTheme => {
  const style = getComputedStyle(ownerDocument.body);
  const read = (name: string): string => style.getPropertyValue(name).trim();

  return {
    series: {
      blue: read('--wristlog-blue'),
      orange: read('--wristlog-orange'),
      aqua: read('--wristlog-aqua'),
      violet: read('--wristlog-violet'),
      gray: read('--wristlog-gray'),
      pale: read('--wristlog-pale'),
    },
    band: read('--wristlog-band-color'),
    warning: read('--wristlog-warning-color'),
    text: read('--text-normal'),
    mutedText: read('--text-muted'),
    grid: read('--background-modifier-border'),
    surface: read('--background-primary'),
    font: style.fontFamily,
  };
};
