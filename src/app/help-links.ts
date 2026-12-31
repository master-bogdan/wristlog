import { apiVersion, Platform } from 'obsidian';

import type { HelpLinks } from '#common';

const NEW_ISSUE = 'https://github.com/master-bogdan/wristlog/issues/new';
const CONTACT_PAGE = 'https://master-bogdan.github.io/contacts/';

const systemName = (): string => {
  if (Platform.isMacOS) {
    return 'macOS';
  }

  return Platform.isWin ? 'Windows' : 'Linux';
};

/**
 * Fills in the versions, because people often don't know them. The names are the field ids in
 * .github/ISSUE_TEMPLATE/bug.yml. GitHub gets them when the page opens. The rest is sent only when
 * the person sends the form.
 */
export const helpLinks = (version: string): HelpLinks => {
  const fields = new URLSearchParams({
    template: 'bug.yml',
    wristlog: version,
    obsidian: apiVersion,
    system: systemName(),
  });

  return { reportBug: `${NEW_ISSUE}?${fields}`, contact: CONTACT_PAGE };
};
