# Security Policy

## Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| main    | ✅ Active support  |

## Reporting a Vulnerability

If you discover a security vulnerability in VoyageCraft, please **do not** open a public issue.

Instead, report it privately by emailing the maintainer or using GitHub's private vulnerability reporting feature on the Security tab.

### What to include

- Description of the vulnerability
- Steps to reproduce
- Potential impact
- Suggested fix (if any)

### Response timeline

- **Acknowledgement**: Within 48 hours
- **Initial assessment**: Within 1 week
- **Fix & disclosure**: Coordinated with reporter

## Security Best Practices for Contributors

- Never commit secrets, API keys, or credentials
- Use `.env` files (listed in `.gitignore`) for sensitive config
- Keep the `JWT_SECRET` at least 32 bytes and unique per environment
- Review dependencies for known vulnerabilities (`npm audit`, `mvn dependency:tree`)
