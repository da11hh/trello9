# Notion-like Workspace Application

## Overview
This is a full-stack TypeScript application that provides a Notion-like workspace management system with pages, boards (Kanban), databases, and collaborative features. Built with React, Express, PostgreSQL, and modern web technologies.

## Architecture
- **Frontend**: React with TypeScript, Vite build system, Tailwind CSS, Radix UI components
- **Backend**: Express.js with TypeScript, RESTful APIs
- **Database**: PostgreSQL with Drizzle ORM for schema management
- **Authentication**: Built-in user authentication system
- **Real-time**: WebSocket support for collaborative features

## Key Features
- **Pages**: Rich text editor with blocks (text, headings, lists, callouts, code, etc.)
- **Boards**: Kanban-style board management with cards, lists, and drag-and-drop
- **Databases**: Structured data management with custom properties
- **Workspaces**: Multi-tenant workspace support with member management
- **Comments**: Commenting system for pages, blocks, and cards
- **File Attachments**: Support for file uploads and attachments
- **Activity Tracking**: Comprehensive activity logging

## Recent Changes
- **September 26, 2025**: Successfully configured fresh GitHub import for Replit environment
  - ✅ **Dependencies**: All npm dependencies (547 packages) installed and working
  - ✅ **Database**: PostgreSQL database connected with schema deployed via Drizzle
  - ✅ **Database Schema**: Successfully pushed database schema using `npm run db:push`
  - ✅ **Development Seeding**: Automatic database seeding creates development user and workspace
  - ✅ **Frontend**: React/Vite development server running on port 5000 with hot reload
  - ✅ **Backend**: Express server running on port 3001 with API endpoints functional
  - ✅ **Development Workflow**: Full-stack development environment configured and running
  - ✅ **Authentication**: AUTH_DISABLED mode enabled for local development
  - ✅ **Deployment**: Autoscale deployment configuration set up for production
  - ✅ **API Testing**: Health endpoints (/health) and workspace API (/api/workspaces) verified
  - ✅ **Import Status**: Fresh GitHub import successfully configured and fully operational
  - ✅ **Frontend Configuration**: Properly configured for Replit proxy environment with allowedHosts
  - ✅ **Bug Fixes**: Resolved critical UI issues - "Anexo Local" and "Campos Personalizados" now working
  - ✅ **Project Ready**: Application is fully functional and ready for development/use

- **Bug Resolution (September 26, 2025)**: Fixed non-functional "Anexo Local" and "Campos Personalizados" features
  - ✅ **MemberSelector Loop Fix**: Resolved infinite re-render loop using useMemo for stable dependencies
  - ✅ **AttachmentManager Modal**: Properly wrapped in Dialog component to function as modal
  - ✅ **CustomFieldsManager**: Created complete component for managing custom fields (text, number, date, checkbox, dropdown)
  - ✅ **Modal Integration**: Both modals now properly render and respond to UI interactions
  - ✅ **TypeScript Fixes**: Resolved all compilation errors and type mismatches
  - ✅ **User Interface**: All kanban card features now fully operational

## Project Structure
```
├── client/           # React frontend application
│   ├── src/
│   │   ├── components/  # UI components (editor, kanban, database, etc.)
│   │   ├── pages/       # Main application pages
│   │   ├── hooks/       # Custom React hooks
│   │   ├── lib/         # Utility libraries and configurations
│   │   └── types/       # TypeScript type definitions
│   └── index.html       # HTML entry point
├── server/           # Express backend
│   ├── index.ts         # Main server entry point
│   ├── routes.ts        # API route definitions
│   ├── vite.ts          # Vite middleware setup
│   ├── db.ts            # Database connection
│   └── replitAuth.ts    # Authentication setup
├── shared/           # Shared code between client and server
│   └── schema.ts        # Database schema definitions
├── package.json      # Dependencies and scripts
├── vite.config.ts    # Vite configuration
├── drizzle.config.ts # Database configuration
└── tsconfig.json     # TypeScript configuration
```

## Development Workflow
- **Port**: Application runs on port 5000 (frontend and backend combined)
- **Database**: PostgreSQL with environment variables configured
- **Hot Reload**: Vite provides fast hot module replacement
- **TypeScript**: Full TypeScript support with strict type checking

## Database Schema
The application uses a comprehensive PostgreSQL schema with:
- User management and authentication
- Workspace and member management
- Page and block system for rich content
- Board and card system for Kanban functionality
- Database and entry system for structured data
- Comment and attachment systems
- Activity logging

## Environment Configuration
- NODE_ENV: Set to 'development' for dev mode
- DATABASE_URL: PostgreSQL connection string (configured)
- PORT: Server port (defaults to 5000)

## Deployment
- **Target**: Autoscale deployment for serverless scaling
- **Build**: npm run build (Vite + esbuild)
- **Start**: npm start for production mode