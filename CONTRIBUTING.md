# Contributing to wvlength

Thank you for your interest in contributing to wvlength! This document provides guidelines and instructions for contributing to the project.

## Table of Contents

- [Code of Conduct](#code-of-conduct)
- [Getting Started](#getting-started)
- [Development Workflow](#development-workflow)
- [Code Style](#code-style)
- [Testing](#testing)
- [Commit Messages](#commit-messages)
- [Pull Request Process](#pull-request-process)
- [Project Structure](#project-structure)

## Code of Conduct

### Our Standards

- Be respectful and inclusive
- Welcome newcomers and beginners
- Accept constructive criticism gracefully
- Focus on what's best for the community
- Show empathy towards others

### Unacceptable Behavior

- Harassment or discrimination of any kind
- Trolling or inflammatory comments
- Publishing others' private information
- Any conduct that could reasonably be considered inappropriate

## Getting Started

### Prerequisites

Before you begin, ensure you have:

- Node.js 18 or higher
- npm, yarn, pnpm, or bun
- Git
- A code editor (VS Code recommended)
- Discogs API credentials (optional, for testing)

### Setting Up Your Development Environment

1. **Fork the repository**
   
   Click the "Fork" button on GitHub to create your own copy.

2. **Clone your fork**
   ```bash
   git clone https://github.com/YOUR_USERNAME/wvlength.git
   cd wvlength
   ```

3. **Add upstream remote**
   ```bash
   git remote add upstream https://github.com/ORIGINAL_OWNER/wvlength.git
   ```

4. **Install dependencies**
   ```bash
   npm install
   ```

5. **Set up environment variables**
   ```bash
   cp .env.example .env.local
   # Edit .env.local with your credentials
   ```

6. **Run the development server**
   ```bash
   npm run dev
   ```

7. **Run tests**
   ```bash
   npm test
   ```

## Development Workflow

### Creating a Feature Branch

Always create a new branch for your work:

```bash
git checkout -b feature/your-feature-name
```

Branch naming conventions:
- `feature/` - New features
- `fix/` - Bug fixes
- `docs/` - Documentation updates
- `refactor/` - Code refactoring
- `test/` - Test additions or updates
- `chore/` - Maintenance tasks

### Making Changes

1. **Write code**
   - Follow the code style guidelines
   - Keep changes focused and atomic
   - Add tests for new functionality

2. **Test your changes**
   ```bash
   npm test           # Run tests
   npm run lint       # Check linting
   npm run format     # Format code
   npm run build      # Verify build
   ```

3. **Commit your changes**
   ```bash
   git add .
   git commit -m "feat: add new feature"
   ```

4. **Keep your branch updated**
   ```bash
   git fetch upstream
   git rebase upstream/main
   ```

5. **Push to your fork**
   ```bash
   git push origin feature/your-feature-name
   ```

## Code Style

### TypeScript Guidelines

- **Use TypeScript**: All code should be properly typed
- **Avoid `any`**: Use specific types or `unknown` instead
- **Prefer interfaces**: Use interfaces for object shapes
- **Use type inference**: Let TypeScript infer types when obvious

```typescript
// Good
interface User {
  id: number;
  name: string;
  email: string;
}

function getUser(id: number): User {
  // ...
}

// Bad
function getUser(id: any): any {
  // ...
}
```

### React Guidelines

- **Use functional components**: No class components
- **Use hooks**: Leverage React hooks for state and effects
- **Keep components small**: Single responsibility principle
- **Extract custom hooks**: Reuse logic across components

```typescript
// Good
function UserProfile({ userId }: { userId: number }) {
  const { user, loading } = useUser(userId);
  
  if (loading) return <Spinner />;
  return <div>{user.name}</div>;
}

// Bad
function UserProfile({ userId }: { userId: number }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  
  useEffect(() => {
    // 20 lines of data fetching logic
  }, [userId]);
  
  // More code...
}
```

### File Organization

- **Feature-based structure**: Group by feature, not type
- **Index files**: Use for public exports
- **Colocate tests**: Place test files next to source files

```
features/
  albums/
    hooks/
      useAlbums.ts
      __tests__/
        useAlbums.test.ts
    services/
      colorExtraction.ts
    types.ts
    README.md
```

### Naming Conventions

- **Files**: `camelCase.ts` for utilities, `PascalCase.tsx` for components
- **Components**: `PascalCase`
- **Functions**: `camelCase`
- **Constants**: `UPPER_SNAKE_CASE`
- **Types/Interfaces**: `PascalCase`

```typescript
// Files
UserProfile.tsx
useUser.ts
apiClient.ts

// Code
const MAX_RETRIES = 3;
interface UserData {}
type UserId = number;
function fetchUser() {}
```

### Formatting

We use Prettier for code formatting. Run before committing:

```bash
npm run format
```

Prettier configuration:
- 2 spaces for indentation
- Single quotes
- Trailing commas
- No semicolons (where optional)

### Linting

We use ESLint for code quality. Fix issues before committing:

```bash
npm run lint
```

## Testing

### Test Requirements

- All new features must include tests
- Bug fixes should include regression tests
- Aim for high code coverage (>80%)
- Tests should be clear and maintainable

### Writing Tests

We use Vitest and React Testing Library:

```typescript
import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';

describe('useUser', () => {
  it('should fetch user data', async () => {
    const { result } = renderHook(() => useUser(1));
    
    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });
    
    expect(result.current.user).toBeDefined();
  });
});
```

### Test Guidelines

- **Test behavior, not implementation**: Focus on what, not how
- **Use descriptive names**: Test names should explain what they test
- **Arrange-Act-Assert**: Structure tests clearly
- **Mock external dependencies**: Isolate unit tests
- **Test edge cases**: Include error scenarios

### Running Tests

```bash
# Run all tests
npm test

# Run in watch mode
npm test -- --watch

# Run with coverage
npm run test:coverage

# Run with UI
npm run test:ui
```

## Commit Messages

We follow the [Conventional Commits](https://www.conventionalcommits.org/) specification:

### Format

```
<type>(<scope>): <subject>

<body>

<footer>
```

### Types

- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation changes
- `style`: Code style changes (formatting)
- `refactor`: Code refactoring
- `test`: Test additions or updates
- `chore`: Maintenance tasks
- `perf`: Performance improvements

### Examples

```bash
# Simple commit
feat: add color caching

# With scope
feat(albums): add parallel image processing

# With body
fix(api): handle rate limit errors

Previously, rate limit errors would crash the app.
Now they are caught and displayed to the user.

# Breaking change
feat!: remove legacy API support

BREAKING CHANGE: The old API endpoints are no longer supported.
Use the new endpoints documented in docs/API.md.
```

### Guidelines

- Use present tense ("add feature" not "added feature")
- Use imperative mood ("move cursor to..." not "moves cursor to...")
- Keep first line under 72 characters
- Explain *what* and *why*, not *how*

## Pull Request Process

### Before Submitting

1. **Update your branch**
   ```bash
   git fetch upstream
   git rebase upstream/main
   ```

2. **Run all checks**
   ```bash
   npm run lint
   npm test
   npm run build
   ```

3. **Update documentation**
   - Update README if adding features
   - Add JSDoc comments to new functions
   - Update API docs if changing endpoints

### Creating a Pull Request

1. **Push to your fork**
   ```bash
   git push origin feature/your-feature-name
   ```

2. **Open a PR on GitHub**
   - Use a clear, descriptive title
   - Reference any related issues
   - Provide context and motivation
   - Include screenshots for UI changes

### PR Template

```markdown
## Description
Brief description of changes

## Motivation
Why are these changes needed?

## Changes
- List of changes
- Another change

## Testing
How were these changes tested?

## Screenshots
(if applicable)

## Checklist
- [ ] Tests added/updated
- [ ] Documentation updated
- [ ] All tests passing
- [ ] No linting errors
- [ ] Builds successfully
```

### Review Process

1. **Automated checks**: CI/CD will run tests and linting
2. **Code review**: Maintainers will review your code
3. **Address feedback**: Make requested changes
4. **Approval**: Once approved, maintainers will merge

### After Merge

1. **Delete your branch**
   ```bash
   git branch -d feature/your-feature-name
   git push origin --delete feature/your-feature-name
   ```

2. **Update your fork**
   ```bash
   git checkout main
   git pull upstream main
   git push origin main
   ```

## Project Structure

### Key Directories

```
src/
├── app/              # Next.js App Router
│   ├── api/          # API routes
│   ├── layout.tsx    # Root layout
│   └── page.tsx      # Home page
├── config/           # Configuration
├── features/         # Feature modules
│   ├── albums/       # Album functionality
│   ├── discogs/      # Discogs integration
│   └── visualizer/   # Visualization
├── shared/           # Shared utilities
│   ├── components/   # Reusable components
│   ├── lib/          # Utility libraries
│   └── utils/        # Helper functions
└── middleware.ts     # Next.js middleware
```

### Adding a New Feature

1. Create feature directory: `src/features/my-feature/`
2. Add types: `types.ts`
3. Add services: `services/`
4. Add hooks: `hooks/`
5. Add components: `components/`
6. Add tests: `__tests__/`
7. Add README: `README.md`

### Modifying Existing Features

1. Understand the feature structure
2. Read the feature's README
3. Check existing tests
4. Make focused changes
5. Update tests and docs

## Questions?

- **General questions**: Open a discussion on GitHub
- **Bug reports**: Open an issue
- **Feature requests**: Open an issue with the "feature" label
- **Security issues**: Email maintainers directly

## License

By contributing, you agree that your contributions will be licensed under the same license as the project.

---

Thank you for contributing to wvlength! 🎵

