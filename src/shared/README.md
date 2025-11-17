# Shared Module

This module contains truly shared code used across multiple features.

## Structure

- **components/** - Shared UI components
  - `AnimatedLogo.tsx` - Animated waveform logo

- **lib/** - Shared utility libraries
  - `color/` - Color manipulation utilities (OKLCH, hex, gradients, sorting)

- **utils/** - Shared utility functions
  - `logger.ts` - Logging utility with context support

## Usage

### Logger

```typescript
import { logger } from '@/shared/utils/logger';

const log = logger.context('MyFeature');

log.info('Message', { data: 'example' });
log.error('Error occurred', error);
log.debug('Debug info');
```

### Color Utilities

```typescript
import { buildOklchGradient, hexToRgb } from '@/shared/lib/color';

const gradient = buildOklchGradient('#ff0000');
const rgb = hexToRgb('#ff0000');
```

## Guidelines

Only add code here if it's:
1. Used by 2+ features
2. Has no feature-specific logic
3. Represents a general utility

