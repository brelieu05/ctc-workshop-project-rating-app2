# Project Rating App

A real-time project rating and voting application where users can add projects, rate them on a scale of 1-10, and leave comments in real-time.

## Features

- ✅ Add new projects
- ✅ Rate projects on a scale of 1-10
- ✅ Real-time leaderboard sorted by average rating
- ✅ Real-time comments using WebSockets
- ✅ Beautiful, modern UI with gradient design
- ✅ Responsive design for mobile and desktop

## Tech Stack

- **Frontend**: React 18
- **Backend**: Node.js + Express
- **Real-time**: Socket.io
- **Database**: SQLite
- **Deployment**: Railway-ready

## Getting Started

### Prerequisites

- Node.js (v14 or higher)
- npm or yarn

### Installation

1. Install all dependencies:
```bash
npm run install-all
```

2. Start the development server:
```bash
npm run dev
```

This will start:
- Backend server on `http://localhost:5000`
- Frontend React app on `http://localhost:3000`

### Production Build

1. Build the React app:
```bash
npm run build
```

2. Start the production server:
```bash
npm start
```

## Deployment on Railway

1. Connect your GitHub repository to Railway
2. Railway will automatically detect the Node.js app
3. Set the following environment variables (optional):
   - `PORT`: Railway will set this automatically
   - `CLIENT_URL`: Your Railway app URL (for CORS)
   - `REACT_APP_API_URL`: Your Railway backend URL

4. The app will be deployed and ready to use!

## Project Structure

```
project-rating-app/
├── client/          # React frontend
│   ├── src/
│   │   ├── components/
│   │   ├── App.js
│   │   └── index.js
│   └── public/
├── server/          # Express backend
│   ├── index.js     # Main server file
│   └── ratings.db   # SQLite database (created automatically)
└── package.json     # Root package.json
```

## API Endpoints

- `GET /api/projects` - Get all projects with average ratings
- `POST /api/projects` - Add a new project
- `POST /api/ratings` - Submit a rating for a project
- `GET /api/comments/:projectId` - Get comments for a project

## Socket.io Events

- `addComment` - Emit to add a new comment
- `newComment` - Listen for new comments in real-time
- `projectAdded` - Listen for new projects
- `ratingAdded` - Listen for new ratings

## License

MIT

