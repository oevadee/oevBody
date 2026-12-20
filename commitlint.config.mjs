// Conventional Commits: <type>(<optional scope>): <summary>
// e.g. "feat(diet): add photo meal logging", "fix(train): keep sets after restart"
export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    // Allow long trailer lines (Co-Authored-By, links) in the body.
    'body-max-line-length': [0],
    'footer-max-line-length': [0],
  },
};
