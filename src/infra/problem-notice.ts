import { Notice, setIcon } from 'obsidian';

const SHOWN_FOR_MS = 15_000;

export type Problem = {
  title: string;
  text: string;
  /** True when nothing continues until the person does something. */
  needsAction?: boolean;
};

/** Shows a problem in the error color. One that needs action stays until it is clicked. */
export const showProblem = ({ title, text, needsAction = false }: Problem): void => {
  const message = createFragment((fragment) => {
    const heading = fragment.createDiv({ cls: 'wristlog-problem-title' });
    setIcon(heading.createSpan(), 'circle-alert');
    heading.createSpan({ text: title });
    fragment.createDiv({ text });
  });

  new Notice(message, needsAction ? 0 : SHOWN_FOR_MS);
};
