export default {
  extends: ['@commitlint/config-conventional'],
  // Dependabot writes "chore: Bump …" and has no setting for the capital letter.
  ignores: [
    (/** @type {string} */ message) => message.includes('\nSigned-off-by: dependabot[bot] '),
  ],
  rules: {
    'type-enum': [2, 'always', ['feat', 'fix', 'docs', 'refactor', 'test', 'build', 'ci', 'chore']],
    'header-max-length': [2, 'always', 80],
  },
};
