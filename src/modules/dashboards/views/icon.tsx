import { setIcon } from 'obsidian';
import type { JSX } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';

/** One of Obsidian's own icons. */
export const Icon = ({ name }: { name: string }): JSX.Element => {
  const element = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    if (element.current) {
      setIcon(element.current, name);
    }
  }, [name]);

  return <span class="wristlog-icon" aria-hidden="true" ref={element} />;
};
