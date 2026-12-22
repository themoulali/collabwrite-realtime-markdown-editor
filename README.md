# CollabWrite - Real-Time Collaborative Markdown Editor

CollabWrite is a full-stack, real-time collaborative Markdown editor that allows multiple users to create, edit, share, and manage documents together. It provides live collaboration, role-based access control, document version history, and HTML/PDF export.

## Live Application

- **Frontend:** https://collabwrite-realtime-markdown-edito.vercel.app/
- **Backend:** https://collabwrite-realtime-markdown-editor.onrender.com
- **Backend Health:** https://collabwrite-realtime-markdown-editor.onrender.com/api/health
- **GitHub:** https://github.com/themoulali/collabwrite-realtime-markdown-editor

## Key Features

### Authentication and Security
- User registration and login.
- JWT-based authentication.
- Password hashing with bcrypt.
- Protected API endpoints.
- Role-based document permissions.

### Document Management
- Create, view, edit, and delete documents.
- Organize and manage collaborative documents.
- Share documents with other registered users.

### Real-Time Collaboration
- Real-time communication using Socket.IO.
- Collaborative document synchronization.
- Incremental document updates.
- Conflict handling.
- Collaborator presence and live cursor tracking.

### Markdown Editor
- CodeMirror-powered Markdown editor.
- Live Markdown preview.
- Markdown editing experience.

### Sharing and Permissions
- Document owner, editor, and viewer roles.
- Share documents with collaborators.
- Update collaborator permissions.
- Restrict editing for viewer accounts.

### Version History
- Document snapshots.
- Version history.
- Restore previous document versions.

### Export
- Export documents as HTML.
- Export documents as PDF.

## Technology Stack

| Area | Technologies |
|---|---|
| Frontend | React 18, Vite |
| Styling | Existing project frontend styling |
| Markdown Editor | CodeMirror |
| Markdown Processing | Marked, React Markdown, Remark GFM |
| Backend | Node.js, Express |
| Database | MongoDB Atlas, Mongoose |
| Authentication | JWT, bcryptjs |
| Real-Time Communication | Socket.IO |
| HTTP Client | Axios |
| HTML Sanitization | DOMPurify |
| PDF Export | html2pdf.js |
| Frontend Deployment | Vercel |
| Backend Deployment | Render |
| Version Control | Git, GitHub |
| CI/CD | GitHub Actions |

## Project Architecture

```text
CollabWrite/
â”œâ”€â”€ backend/
â”‚   â”œâ”€â”€ config/
â”‚   â”œâ”€â”€ controllers/
â”‚   â”œâ”€â”€ middleware/
â”‚   â”œâ”€â”€ models/
â”‚   â”œâ”€â”€ routes/
â”‚   â”œâ”€â”€ services/
â”‚   â”œâ”€â”€ socket/
â”‚   â”œâ”€â”€ server.js
â”‚   â”œâ”€â”€ package.json
â”‚   â””â”€â”€ package-lock.json
â”‚
â”œâ”€â”€ frontend/
â”‚   â”œâ”€â”€ public/
â”‚   â”œâ”€â”€ src/
â”‚   â”œâ”€â”€ index.html
â”‚   â”œâ”€â”€ package.json
â”‚   â””â”€â”€ package-lock.json
â”‚
â”œâ”€â”€ docs/
â”œâ”€â”€ .github/
â”‚   â””â”€â”€ workflows/
â””â”€â”€ README.md
```

## Getting Started

### Prerequisites

- Node.js
- npm
- MongoDB Atlas account or accessible MongoDB database
- Git

### 1. Clone the repository

```bash
git clone https://github.com/themoulali/collabwrite-realtime-markdown-editor.git
cd collabwrite-realtime-markdown-editor
```

### 2. Install backend dependencies

```bash
cd backend
npm ci
```

### 3. Configure backend environment variables

Create a `.env` file inside the backend folder.

```env
PORT=5000
CLIENT_URL=http://localhost:5173
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_secure_jwt_secret
JWT_EXPIRES_IN=your_token_expiration
```

Replace the example values with your own configuration. Never commit real credentials or secrets.

### 4. Start the backend

```bash
npm run dev
```

Backend runs locally at:

`http://localhost:5000`

### 5. Install frontend dependencies

Open another terminal:

```bash
cd frontend
npm ci
```

### 6. Configure frontend environment variables

Create a `.env` file inside the frontend folder.

```env
VITE_API_URL=http://localhost:5000
VITE_SOCKET_URL=http://localhost:5000
```

### 7. Start the frontend

```bash
npm run dev
```

Frontend runs locally at:

`http://localhost:5173`

## Verification Commands

### Backend syntax verification

```bash
cd backend
npm run check
```

### Frontend lint

```bash
cd frontend
npm run lint
```

### Frontend production build

```bash
npm run build
```

## Deployment

### Backend â€“ Render

The Express and Socket.IO backend is deployed on Render.

Configure the backend environment variables in Render, including:

- NODE_ENV
- PORT (provided by Render)
- MONGODB_URI
- JWT_SECRET
- JWT_EXPIRES_IN
- CLIENT_URL

### Frontend â€“ Vercel

The React and Vite frontend is deployed on Vercel.

Configure:

- VITE_API_URL
- VITE_SOCKET_URL

Both frontend variables must point to the deployed backend URL.

## Testing and Quality Assurance

The project was verified through development and production checks, including:

- User registration and login.
- Document CRUD operations.
- Document sharing and role management.
- Editor and viewer permissions.
- Real-time collaboration.
- Collaborator presence and live cursors.
- Document snapshots and version restoration.
- HTML and PDF export.
- Backend syntax checks.
- Frontend lint and production build.
- Dependency vulnerability audits.
- GitHub Actions CI configuration.
- Production frontend and backend verification.

## Security

- Password hashing using bcryptjs.
- JWT authentication for protected operations.
- Server-side authorization and role checks.
- Environment variables for sensitive configuration.
- Environment files excluded from Git tracking.
- HTML sanitization using DOMPurify.

## Author

**Shaik Moulali**

GitHub: https://github.com/themoulali

## License

This project is currently maintained as a portfolio project.
