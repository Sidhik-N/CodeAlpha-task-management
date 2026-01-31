# TaskFlow - Project Management Tool

A modern, collaborative project management tool similar to Trello and Asana, built with Node.js and WebSockets for real-time updates.

## ✨ Features

### ✅ Fully Implemented

1. **User Authentication**
   - Secure registration and login
   - JWT token authentication
   - Session management with HTTP-only cookies
   - Password hashing with bcrypt

2. **Project Management**
   - Create group projects
   - Add project descriptions
   - Invite team members by email
   - View all your projects
   - Delete projects (owner only)

3. **Task Management**
   - Create tasks within projects
   - Assign tasks to team members
   - Set task priority (low, medium, high)
   - Set task status (To Do, In Progress, Done)
   - Add task descriptions
   - Kanban board view (3 columns)
   - Drag-and-drop style workflow

4. **Comments & Communication**
   - Comment on tasks
   - View all task comments
   - Real-time comment updates
   - Task activity tracking

5. **Real-Time Updates (WebSocket)**
   - Live project updates
   - Real-time task changes
   - Instant notifications
   - Collaborative editing experience

6. **Notifications System**
   - Task assignment notifications
   - New comment notifications
   - Member addition notifications
   - Unread notification counter
   - Mark notifications as read

7. **Team Collaboration**
   - Add members to projects
   - View all project members
   - Role-based access (owner/member)
   - Member avatars

## 🛠️ Technology Stack

### Backend
- **Node.js** - JavaScript runtime
- **Express.js** - Web framework
- **WebSocket (ws)** - Real-time communication
- **bcryptjs** - Password hashing
- **jsonwebtoken** - JWT authentication
- **cookie-parser** - Cookie management

### Frontend
- **HTML5** - Structure
- **CSS3** - Modern styling
- **Vanilla JavaScript** - No frameworks
- **WebSocket API** - Real-time updates
- **Manrope & IBM Plex Sans** - Typography

### Features
- **RESTful API** - 25+ endpoints
- **Real-time collaboration** - WebSocket integration
- **Responsive design** - Works on all devices
- **In-memory database** - Easy to replace with MongoDB/PostgreSQL

## 📁 Project Structure

```
project-management-tool/
├── server.js                   # Express + WebSocket server (710 lines)
├── package.json               # Dependencies
├── .gitignore                # Git exclusions
├── public/
│   ├── index.html            # Main HTML (292 lines)
│   ├── css/
│   │   └── styles.css        # Styles (981 lines)
│   └── js/
│       └── app.js            # Frontend logic (838 lines)
├── README.md                  # This file
├── QUICKSTART.md             # Quick start guide
├── SETUP_GUIDE.md            # VS Code setup
└── GITHUB_GUIDE.md           # GitHub upload guide

Total: 2,821 lines of code
```

## 🚀 Quick Start

### Prerequisites
- Node.js (v14 or higher)
- npm

### Installation

1. **Navigate to project folder**
   ```bash
   cd project-management-tool
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Start the server**
   ```bash
   npm start
   ```

4. **Open in browser**
   ```
   http://localhost:3000
   ```

## 📖 Usage Guide

### Getting Started

1. **Create Account**
   - Click "Sign Up"
   - Enter name, email, and password
   - Click "Sign Up"

2. **Create Your First Project**
   - Click "New Project"
   - Enter project name and description
   - Click "Create Project"

3. **Add Team Members**
   - Open a project
   - Click "Members"
   - Enter team member's email
   - Click "Add"

4. **Create Tasks**
   - Click "New Task"
   - Fill in task details:
     - Title (required)
     - Description
     - Status (To Do/In Progress/Done)
     - Priority (Low/Medium/High)
     - Assign to team member
   - Click "Create Task"

5. **Manage Tasks**
   - Click on any task to view details
   - Add comments
   - Change status
   - Delete if needed

6. **Real-Time Collaboration**
   - Changes appear instantly for all team members
   - Receive notifications for assignments and comments
   - See live updates without refreshing

## 📊 API Documentation

### Authentication

#### Register
```http
POST /api/auth/register
Content-Type: application/json

{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "password123"
}
```

#### Login
```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "john@example.com",
  "password": "password123"
}
```

#### Get Current User
```http
GET /api/auth/me
Authorization: Bearer {token}
```

### Projects

#### Create Project
```http
POST /api/projects
Authorization: Bearer {token}
Content-Type: application/json

{
  "name": "Website Redesign",
  "description": "Q1 2024 website redesign project"
}
```

#### Get All Projects
```http
GET /api/projects
Authorization: Bearer {token}
```

#### Get Single Project
```http
GET /api/projects/:id
Authorization: Bearer {token}
```

#### Update Project
```http
PUT /api/projects/:id
Authorization: Bearer {token}
Content-Type: application/json

{
  "name": "Updated Name",
  "description": "Updated description"
}
```

#### Delete Project
```http
DELETE /api/projects/:id
Authorization: Bearer {token}
```

#### Add Member to Project
```http
POST /api/projects/:id/members
Authorization: Bearer {token}
Content-Type: application/json

{
  "email": "member@example.com"
}
```

### Tasks

#### Create Task
```http
POST /api/projects/:projectId/tasks
Authorization: Bearer {token}
Content-Type: application/json

{
  "title": "Design homepage",
  "description": "Create new homepage design",
  "status": "todo",
  "priority": "high",
  "assignedTo": 2
}
```

#### Get Project Tasks
```http
GET /api/projects/:projectId/tasks
Authorization: Bearer {token}
```

#### Update Task
```http
PUT /api/tasks/:id
Authorization: Bearer {token}
Content-Type: application/json

{
  "title": "Updated title",
  "status": "inprogress",
  "priority": "high"
}
```

#### Delete Task
```http
DELETE /api/tasks/:id
Authorization: Bearer {token}
```

### Comments

#### Add Comment
```http
POST /api/tasks/:taskId/comments
Authorization: Bearer {token}
Content-Type: application/json

{
  "content": "Great progress on this task!"
}
```

#### Get Task Comments
```http
GET /api/tasks/:taskId/comments
Authorization: Bearer {token}
```

#### Delete Comment
```http
DELETE /api/comments/:id
Authorization: Bearer {token}
```

### Notifications

#### Get Notifications
```http
GET /api/notifications
Authorization: Bearer {token}
```

#### Mark Notification as Read
```http
PUT /api/notifications/:id/read
Authorization: Bearer {token}
```

## 🔌 WebSocket Events

The application uses WebSocket for real-time updates. Connect to `ws://localhost:3000`.

### Client → Server

```javascript
// Authenticate WebSocket connection
{
  type: 'auth',
  token: 'your-jwt-token'
}
```

### Server → Client

```javascript
// Project created
{
  type: 'project_created',
  project: { /* project object */ }
}

// Task updated
{
  type: 'task_updated',
  task: { /* task object */ }
}

// New notification
{
  type: 'notification',
  notification: { /* notification object */ }
}

// Member added
{
  type: 'member_added',
  projectId: 1,
  member: { /* member object */ }
}
```

## 🎨 Design System

### Color Palette
```css
Primary Blue:    #2563EB
Success Green:   #10B981
Warning Orange:  #F59E0B
Danger Red:      #EF4444
Background:      #F8FAFC
Surface:         #FFFFFF
Text:            #0F172A
```

### Typography
- **Display**: Manrope (700-800 weight)
- **Body**: IBM Plex Sans (400-600 weight)

### Components
- Cards with subtle shadows
- Rounded corners (6-12px)
- Clean, professional aesthetic
- Kanban board layout
- Modal dialogs
- Toast notifications

## 🔒 Security Features

- Password hashing with bcrypt (10 rounds)
- JWT token authentication
- HTTP-only cookies
- Protected API routes
- Role-based access control
- Input validation
- XSS protection

## ⚙️ Configuration

### Change Port
Edit `server.js`, line 10:
```javascript
const PORT = 3000; // Change to your port
```

### Change JWT Secret
Edit `server.js`, line 11:
```javascript
const JWT_SECRET = 'your-production-secret';
```

### WebSocket Configuration
WebSocket automatically connects to the same host as the HTTP server.

## 🚀 Deployment

### Environment Variables
```env
PORT=3000
JWT_SECRET=your-secret-key
NODE_ENV=production
```

### Recommended Platforms
- **Heroku** - Easy deployment
- **Railway** - Modern platform
- **DigitalOcean** - VPS hosting
- **AWS EC2** - Scalable infrastructure

### WebSocket Considerations
Ensure your hosting platform supports WebSocket connections. Most modern platforms do, but check documentation.

## 📈 Future Enhancements

- [ ] File attachments on tasks
- [ ] Task due dates and reminders
- [ ] Task labels/tags
- [ ] Project templates
- [ ] Activity timeline
- [ ] Task search and filters
- [ ] Export projects/tasks
- [ ] Email notifications
- [ ] Calendar view
- [ ] Time tracking
- [ ] Recurring tasks
- [ ] Sub-tasks
- [ ] Task dependencies
- [ ] Burndown charts
- [ ] Team performance analytics

## 🐛 Troubleshooting

### WebSocket Connection Failed
- Check if server is running
- Verify port 3000 is not blocked
- Check browser console for errors

### Notifications Not Appearing
- Ensure WebSocket connection is active
- Check notification permissions
- Verify JWT token is valid

### Tasks Not Updating
- Refresh the page
- Check WebSocket connection status
- Verify you're a project member

## 📝 License

MIT License - Free to use for personal and commercial projects.

## 🤝 Contributing

Contributions welcome! Please feel free to submit a Pull Request.

## 📧 Support

For issues or questions, please check:
1. README troubleshooting section
2. QUICKSTART.md for setup help
3. Open a GitHub issue

---

**Built with ❤️ using Node.js, Express, and WebSockets**

Total Lines: 2,821 lines of production code
Features: 25+ API endpoints, Real-time collaboration, Full authentication
