# 🎵 wvlength

An immersive music visualization application that transforms album artwork into dynamic color experiences. Discover trending albums through a unique scroll-based interface where dominant colors from album covers create flowing gradients synchronized with a vinyl record animation.

## ✨ Features

- **Dynamic Color Extraction**: Automatically extracts dominant colors from album artwork
- **Scroll-Based Visualization**: Smooth gradient transitions as you scroll through albums
- **Vinyl Animation**: Interactive vinyl record that responds to album colors
- **Cache-First Architecture**: Intelligent data loading with Discogs cache fallback to Billboard API
- **Performance Optimized**: Parallel image processing and color caching for fast loading
- **Rate Limiting**: Built-in API rate limiting to prevent abuse
- **Error Handling**: Comprehensive error handling with user-friendly messages and retry logic
- **Type-Safe**: Full TypeScript implementation with Zod validation
- **Tested**: Comprehensive test coverage with Vitest

## 🚀 Getting Started

### Prerequisites

- Node.js 18+ 
- npm, yarn, pnpm, or bun
- Discogs API credentials (optional, for Billboard fallback)

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd wvlength
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   
   Create a `.env.local` file in the root directory:
   ```env
   # Discogs API Credentials (optional)
   DISCOGS_CONSUMER_KEY=your_consumer_key_here
   DISCOGS_CONSUMER_SECRET=your_consumer_secret_here
   ```

   See `.env.example` for all available options.

4. **Run the development server**
   ```bash
   npm run dev
   ```

5. **Open your browser**
   
   Navigate to [http://localhost:3000](http://localhost:3000)

## 📁 Project Structure

```
wvlength/
├── src/
│   ├── app/                      # Next.js app directory
│   │   ├── api/                  # API routes
│   │   │   └── discogs/          # Discogs API proxy
│   │   ├── globals.css           # Global styles
│   │   ├── layout.tsx            # Root layout
│   │   └── page.tsx              # Home page
│   ├── config/                   # Configuration
│   │   └── env.ts                # Environment variables
│   ├── features/                 # Feature modules
│   │   ├── albums/               # Album data and processing
│   │   │   ├── hooks/            # React hooks
│   │   │   ├── services/         # Business logic
│   │   │   └── types.ts          # Type definitions
│   │   ├── discogs/              # Discogs integration
│   │   │   ├── components/       # Discogs-specific components
│   │   │   └── services/         # API client and caching
│   │   └── visualizer/           # Visualization components
│   │       └── components/       # Vinyl and color queue
│   ├── shared/                   # Shared utilities
│   │   ├── components/           # Reusable components
│   │   ├── lib/                  # Utility libraries
│   │   │   └── color/            # Color manipulation
│   │   └── utils/                # Helper functions
│   └── middleware.ts             # Rate limiting middleware
├── public/                       # Static assets
├── docs/                         # Documentation
└── package.json                  # Dependencies
```

## 🏗️ Architecture

### Data Flow

1. **Album Loading** (`useAlbums` hook)
   - Attempts to load from Discogs cache
   - Falls back to Billboard API if cache is empty
   - Enriches Billboard data with Discogs metadata

2. **Color Processing** (`useAlbumColors` hook)
   - Processes albums in parallel for performance
   - Extracts dominant colors from artwork
   - Caches results to avoid reprocessing

3. **Visualization**
   - Generates gradient queue from extracted colors
   - Updates vinyl animation based on scroll position
   - Smooth transitions between color states

### Key Technologies

- **Framework**: Next.js 15 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS 4
- **Testing**: Vitest + React Testing Library
- **Validation**: Zod
- **State Management**: React Hooks

## 🛠️ Available Scripts

```bash
# Development
npm run dev          # Start dev server with Turbopack

# Building
npm run build        # Create production build
npm start           # Run production server

# Code Quality
npm run lint        # Run ESLint
npm run format      # Format code with Prettier
npm run format:check # Check code formatting

# Testing
npm test            # Run tests
npm run test:ui     # Run tests with UI
npm run test:coverage # Generate coverage report
```

## 🧪 Testing

The project includes comprehensive test coverage:

- **Unit Tests**: Hooks, utilities, and services
- **Integration Tests**: API routes and data flow
- **Component Tests**: React components with Testing Library

Run tests with:
```bash
npm test
```

Generate coverage report:
```bash
npm run test:coverage
```

## 🔒 Security Features

- **Rate Limiting**: IP-based rate limiting on all API routes (30 req/min)
- **Input Validation**: Zod schemas for all API parameters
- **Security Headers**: CSP, HSTS, and other protective headers
- **Error Boundary**: Prevents app crashes from component errors
- **Request Timeouts**: 10s timeout on all external API calls

## 🚀 Performance Optimizations

- **Parallel Processing**: Album colors extracted simultaneously
- **Color Caching**: Extracted colors cached to avoid reprocessing
- **API Caching**: Discogs responses cached (1 hour, SWR 24 hours)
- **Code Splitting**: Automatic code splitting with Next.js
- **Image Optimization**: Next.js automatic image optimization

## 📚 API Documentation

See [docs/API.md](docs/API.md) for detailed API documentation.

## 🤝 Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for contribution guidelines.

## 📄 License

This project is private and not currently licensed for public use.

## 🙏 Acknowledgments

- **Discogs API**: Album metadata and artwork
- **Billboard API**: Trending album data
- **Next.js**: Application framework
- **Tailwind CSS**: Styling framework

## 📧 Support

For issues and questions, please open an issue on GitHub.

---

**Find your frequency.** 🎵
