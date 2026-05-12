# Visualizer Feature

This feature handles the visual components for displaying albums and colors.

## Structure

- **components/** - React components
  - `Vinyl.tsx` - Animated vinyl record component
  - `ColorQueue.tsx` - Scroll-based gradient background

## Components

### Vinyl

Displays a spinning vinyl record with album artwork and color-based gradients.

```typescript
<Vinyl size={384} color="#ff0000" albumArt="/path/to/image.jpg" />
```

### ColorQueue

Creates a scroll-based gradient background that changes colors based on scroll position.

```typescript
<ColorQueue queue={colorQueue} onChangeTop={setActiveItem} />
```

## Features

- Smooth color transitions on scroll
- Animated vinyl record with grooves
- OKLCH color space for vibrant gradients
- Responsive design

