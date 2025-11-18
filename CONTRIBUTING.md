# Contributing to Inspect

Thank you for your interest in contributing to the Inspect Podman Desktop extension!

## Getting Started

1. Fork the repository
2. Clone your fork: `git clone https://github.com/YOUR_USERNAME/inspect.git`
3. Install dependencies: `npm install`
4. Create a branch: `git checkout -b feature/your-feature-name`

## Development Setup

### Prerequisites
- Node.js 20 or higher
- npm 9 or higher
- Podman Desktop installed
- Basic knowledge of TypeScript and container images

### Installation
```bash
npm install
```

### Running in Development Mode
```bash
# Build and watch for changes
npm run watch

# In another terminal, you can run tests
npm run test:watch
```

### Testing Your Changes
1. Build the extension: `npm run build`
2. Open Podman Desktop
3. Go to Settings → Extensions → Install from folder
4. Select your extension directory
5. Test your changes with real container images

## Code Style

We use Prettier for code formatting. Before submitting:

```bash
# Check formatting
npm run format:check

# Auto-fix formatting issues
npm run format:fix
```

### TypeScript Guidelines
- Use strict type checking
- Avoid `any` types when possible
- Document complex functions with JSDoc comments
- Export types from `src/types/index.ts`

### Code Organization
- Keep files focused and single-purpose
- Use meaningful variable and function names
- Add comments for complex logic
- Follow the existing project structure

## Commit Messages

Follow conventional commits format:

```
<type>(<scope>): <description>

[optional body]
[optional footer]
```

Types:
- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation changes
- `style`: Code style changes (formatting, etc.)
- `refactor`: Code refactoring
- `test`: Adding or updating tests
- `chore`: Maintenance tasks

Examples:
```
feat(analyzer): add tar extraction for layer analysis
fix(ui): correct efficiency score calculation
docs(readme): update installation instructions
```

## Pull Request Process

1. Update documentation if needed
2. Add tests for new features
3. Ensure all tests pass: `npm test`
4. Ensure code is formatted: `npm run format:fix`
5. Update CHANGELOG.md with your changes
6. Submit the pull request with a clear description

### PR Description Template
```markdown
## Description
Brief description of what this PR does

## Type of Change
- [ ] Bug fix
- [ ] New feature
- [ ] Documentation update
- [ ] Code refactoring

## Testing
How was this tested?

## Screenshots (if applicable)
Add screenshots for UI changes

## Checklist
- [ ] Code follows project style guidelines
- [ ] Tests added/updated
- [ ] Documentation updated
- [ ] All tests passing
```

## Feature Requests

Have an idea? Open an issue with:
- Clear description of the feature
- Use case / motivation
- Proposed implementation (if any)
- Potential challenges

## Bug Reports

Found a bug? Open an issue with:
- Steps to reproduce
- Expected behavior
- Actual behavior
- Extension version
- Podman Desktop version
- OS and version
- Container image used (if relevant)

## Areas for Contribution

### High Priority
- [ ] Implement real tar archive extraction from layers
- [ ] Add interactive file tree browser in UI
- [ ] Implement layer diff visualization
- [ ] Add export functionality (JSON, CSV, HTML reports)
- [ ] Performance optimization for large images

### Medium Priority
- [ ] Add unit tests for analyzers
- [ ] Improve error handling and user feedback
- [ ] Add support for OCI images
- [ ] Implement caching for analyzed layers
- [ ] Add keyboard shortcuts in UI

### Nice to Have
- [ ] CI integration mode
- [ ] Comparison between two images
- [ ] Historical analysis tracking
- [ ] Custom rules for efficiency scoring
- [ ] Integration with image build tools

## Questions?

Feel free to:
- Open an issue for discussion
- Check existing issues for similar questions
- Review the DEVELOPMENT.md guide

## Code of Conduct

- Be respectful and inclusive
- Provide constructive feedback
- Focus on the code, not the person
- Help others learn and grow

## License

By contributing, you agree that your contributions will be licensed under the Apache License 2.0.
