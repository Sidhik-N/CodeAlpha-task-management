const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const path = require('path');
const http = require('http');
const WebSocket = require('ws');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

const PORT = 3000;
const JWT_SECRET = 'your-secret-key-change-in-production';

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(cors({ origin: true, credentials: true }));
app.use(express.static('public'));

// In-memory databases
const users = [];
const projects = [];
const tasks = [];
const comments = [];
const notifications = [];

// ID counters
let userIdCounter = 1;
let projectIdCounter = 1;
let taskIdCounter = 1;
let commentIdCounter = 1;
let notificationIdCounter = 1;

// WebSocket clients storage
const clients = new Map();

// WebSocket connection handler
wss.on('connection', (ws, req) => {
    console.log('New WebSocket connection');
    
    ws.on('message', (message) => {
        try {
            const data = JSON.parse(message);
            
            if (data.type === 'auth') {
                // Authenticate WebSocket connection
                const token = data.token;
                try {
                    const decoded = jwt.verify(token, JWT_SECRET);
                    clients.set(ws, decoded.id);
                    console.log(`User ${decoded.id} authenticated via WebSocket`);
                } catch (error) {
                    ws.send(JSON.stringify({ type: 'error', message: 'Authentication failed' }));
                }
            }
        } catch (error) {
            console.error('WebSocket message error:', error);
        }
    });
    
    ws.on('close', () => {
        clients.delete(ws);
        console.log('WebSocket connection closed');
    });
});

// Broadcast to all connected clients
function broadcast(data, excludeUserId = null) {
    wss.clients.forEach((client) => {
        if (client.readyState === WebSocket.OPEN) {
            const userId = clients.get(client);
            if (userId !== excludeUserId) {
                client.send(JSON.stringify(data));
            }
        }
    });
}

// Send notification to specific user
function sendNotificationToUser(userId, notification) {
    wss.clients.forEach((client) => {
        if (client.readyState === WebSocket.OPEN) {
            const clientUserId = clients.get(client);
            if (clientUserId === userId) {
                client.send(JSON.stringify({
                    type: 'notification',
                    notification
                }));
            }
        }
    });
}

// Authentication middleware
const authenticateToken = (req, res, next) => {
    const token = req.cookies.token || req.headers['authorization']?.split(' ')[1];
    
    if (!token) {
        return res.status(401).json({ message: 'Authentication required' });
    }

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded;
        next();
    } catch (error) {
        return res.status(403).json({ message: 'Invalid or expired token' });
    }
};

// ==================== AUTH ROUTES ====================

app.post('/api/auth/register', async (req, res) => {
    try {
        const { email, password, name } = req.body;

        if (!email || !password || !name) {
            return res.status(400).json({ message: 'All fields are required' });
        }

        const existingUser = users.find(u => u.email === email);
        if (existingUser) {
            return res.status(400).json({ message: 'User already exists' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const newUser = {
            id: userIdCounter++,
            email,
            password: hashedPassword,
            name,
            avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=random&size=200`,
            createdAt: new Date()
        };

        users.push(newUser);

        const token = jwt.sign({ id: newUser.id, email: newUser.email }, JWT_SECRET, {
            expiresIn: '7d'
        });

        res.cookie('token', token, { httpOnly: true, maxAge: 7 * 24 * 60 * 60 * 1000 });
        res.status(201).json({
            message: 'User registered successfully',
            user: {
                id: newUser.id,
                email: newUser.email,
                name: newUser.name,
                avatar: newUser.avatar
            },
            token
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

app.post('/api/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        const user = users.find(u => u.email === email);
        if (!user) {
            return res.status(400).json({ message: 'Invalid credentials' });
        }

        const isPasswordValid = await bcrypt.compare(password, user.password);
        if (!isPasswordValid) {
            return res.status(400).json({ message: 'Invalid credentials' });
        }

        const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, {
            expiresIn: '7d'
        });

        res.cookie('token', token, { httpOnly: true, maxAge: 7 * 24 * 60 * 60 * 1000 });
        res.json({
            message: 'Login successful',
            user: {
                id: user.id,
                email: user.email,
                name: user.name,
                avatar: user.avatar
            },
            token
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

app.post('/api/auth/logout', (req, res) => {
    res.clearCookie('token');
    res.json({ message: 'Logged out successfully' });
});

app.get('/api/auth/me', authenticateToken, (req, res) => {
    const user = users.find(u => u.id === req.user.id);
    if (!user) {
        return res.status(404).json({ message: 'User not found' });
    }
    res.json({
        id: user.id,
        email: user.email,
        name: user.name,
        avatar: user.avatar
    });
});

// ==================== PROJECT ROUTES ====================

app.post('/api/projects', authenticateToken, (req, res) => {
    try {
        const { name, description } = req.body;

        if (!name) {
            return res.status(400).json({ message: 'Project name is required' });
        }

        const user = users.find(u => u.id === req.user.id);
        const newProject = {
            id: projectIdCounter++,
            name,
            description: description || '',
            ownerId: req.user.id,
            members: [
                {
                    id: user.id,
                    name: user.name,
                    email: user.email,
                    avatar: user.avatar,
                    role: 'owner'
                }
            ],
            createdAt: new Date(),
            updatedAt: new Date()
        };

        projects.push(newProject);

        // Broadcast project creation
        broadcast({
            type: 'project_created',
            project: newProject
        }, req.user.id);

        res.status(201).json({
            message: 'Project created successfully',
            project: newProject
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

app.get('/api/projects', authenticateToken, (req, res) => {
    const userProjects = projects.filter(p => 
        p.members.some(m => m.id === req.user.id)
    );
    res.json(userProjects);
});

app.get('/api/projects/:id', authenticateToken, (req, res) => {
    const project = projects.find(p => p.id === parseInt(req.params.id));
    
    if (!project) {
        return res.status(404).json({ message: 'Project not found' });
    }

    if (!project.members.some(m => m.id === req.user.id)) {
        return res.status(403).json({ message: 'Access denied' });
    }

    res.json(project);
});

app.put('/api/projects/:id', authenticateToken, (req, res) => {
    try {
        const { name, description } = req.body;
        const project = projects.find(p => p.id === parseInt(req.params.id));
        
        if (!project) {
            return res.status(404).json({ message: 'Project not found' });
        }

        if (project.ownerId !== req.user.id) {
            return res.status(403).json({ message: 'Only project owner can edit' });
        }

        if (name) project.name = name;
        if (description !== undefined) project.description = description;
        project.updatedAt = new Date();

        // Broadcast project update
        broadcast({
            type: 'project_updated',
            project
        }, req.user.id);

        res.json({
            message: 'Project updated successfully',
            project
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

app.delete('/api/projects/:id', authenticateToken, (req, res) => {
    const projectIndex = projects.findIndex(
        p => p.id === parseInt(req.params.id) && p.ownerId === req.user.id
    );
    
    if (projectIndex === -1) {
        return res.status(404).json({ message: 'Project not found or unauthorized' });
    }

    const projectId = parseInt(req.params.id);
    projects.splice(projectIndex, 1);
    
    // Delete associated tasks and comments
    tasks.filter(t => t.projectId !== projectId);
    comments.filter(c => {
        const task = tasks.find(t => t.id === c.taskId);
        return !task || task.projectId !== projectId;
    });

    // Broadcast project deletion
    broadcast({
        type: 'project_deleted',
        projectId
    }, req.user.id);

    res.json({ message: 'Project deleted successfully' });
});

// Add member to project
app.post('/api/projects/:id/members', authenticateToken, (req, res) => {
    try {
        const { email } = req.body;
        const project = projects.find(p => p.id === parseInt(req.params.id));
        
        if (!project) {
            return res.status(404).json({ message: 'Project not found' });
        }

        if (project.ownerId !== req.user.id) {
            return res.status(403).json({ message: 'Only project owner can add members' });
        }

        const userToAdd = users.find(u => u.email === email);
        if (!userToAdd) {
            return res.status(404).json({ message: 'User not found' });
        }

        if (project.members.some(m => m.id === userToAdd.id)) {
            return res.status(400).json({ message: 'User already a member' });
        }

        const newMember = {
            id: userToAdd.id,
            name: userToAdd.name,
            email: userToAdd.email,
            avatar: userToAdd.avatar,
            role: 'member'
        };

        project.members.push(newMember);
        project.updatedAt = new Date();

        // Create notification
        const notification = {
            id: notificationIdCounter++,
            userId: userToAdd.id,
            type: 'member_added',
            message: `You were added to project "${project.name}"`,
            projectId: project.id,
            read: false,
            createdAt: new Date()
        };
        notifications.push(notification);
        sendNotificationToUser(userToAdd.id, notification);

        // Broadcast member addition
        broadcast({
            type: 'member_added',
            projectId: project.id,
            member: newMember
        }, req.user.id);

        res.json({
            message: 'Member added successfully',
            member: newMember
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// ==================== TASK ROUTES ====================

app.post('/api/projects/:projectId/tasks', authenticateToken, (req, res) => {
    try {
        const { title, description, assignedTo, status, priority } = req.body;
        const projectId = parseInt(req.params.projectId);
        
        const project = projects.find(p => p.id === projectId);
        if (!project) {
            return res.status(404).json({ message: 'Project not found' });
        }

        if (!project.members.some(m => m.id === req.user.id)) {
            return res.status(403).json({ message: 'Access denied' });
        }

        if (!title) {
            return res.status(400).json({ message: 'Task title is required' });
        }

        const user = users.find(u => u.id === req.user.id);
        const newTask = {
            id: taskIdCounter++,
            projectId,
            title,
            description: description || '',
            status: status || 'todo',
            priority: priority || 'medium',
            assignedTo: assignedTo || null,
            createdBy: {
                id: user.id,
                name: user.name,
                avatar: user.avatar
            },
            createdAt: new Date(),
            updatedAt: new Date()
        };

        tasks.push(newTask);

        // Create notification if assigned
        if (assignedTo && assignedTo !== req.user.id) {
            const notification = {
                id: notificationIdCounter++,
                userId: assignedTo,
                type: 'task_assigned',
                message: `${user.name} assigned you a task: "${title}"`,
                projectId,
                taskId: newTask.id,
                read: false,
                createdAt: new Date()
            };
            notifications.push(notification);
            sendNotificationToUser(assignedTo, notification);
        }

        // Broadcast task creation
        broadcast({
            type: 'task_created',
            task: newTask
        }, req.user.id);

        res.status(201).json({
            message: 'Task created successfully',
            task: newTask
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

app.get('/api/projects/:projectId/tasks', authenticateToken, (req, res) => {
    const projectId = parseInt(req.params.projectId);
    const project = projects.find(p => p.id === projectId);
    
    if (!project) {
        return res.status(404).json({ message: 'Project not found' });
    }

    if (!project.members.some(m => m.id === req.user.id)) {
        return res.status(403).json({ message: 'Access denied' });
    }

    const projectTasks = tasks.filter(t => t.projectId === projectId);
    res.json(projectTasks);
});

app.put('/api/tasks/:id', authenticateToken, (req, res) => {
    try {
        const { title, description, status, priority, assignedTo } = req.body;
        const task = tasks.find(t => t.id === parseInt(req.params.id));
        
        if (!task) {
            return res.status(404).json({ message: 'Task not found' });
        }

        const project = projects.find(p => p.id === task.projectId);
        if (!project.members.some(m => m.id === req.user.id)) {
            return res.status(403).json({ message: 'Access denied' });
        }

        const oldAssignedTo = task.assignedTo;

        if (title) task.title = title;
        if (description !== undefined) task.description = description;
        if (status) task.status = status;
        if (priority) task.priority = priority;
        if (assignedTo !== undefined) task.assignedTo = assignedTo;
        task.updatedAt = new Date();

        // Notification for assignment change
        if (assignedTo && assignedTo !== oldAssignedTo && assignedTo !== req.user.id) {
            const user = users.find(u => u.id === req.user.id);
            const notification = {
                id: notificationIdCounter++,
                userId: assignedTo,
                type: 'task_assigned',
                message: `${user.name} assigned you a task: "${task.title}"`,
                projectId: task.projectId,
                taskId: task.id,
                read: false,
                createdAt: new Date()
            };
            notifications.push(notification);
            sendNotificationToUser(assignedTo, notification);
        }

        // Broadcast task update
        broadcast({
            type: 'task_updated',
            task
        }, req.user.id);

        res.json({
            message: 'Task updated successfully',
            task
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

app.delete('/api/tasks/:id', authenticateToken, (req, res) => {
    const taskIndex = tasks.findIndex(t => t.id === parseInt(req.params.id));
    
    if (taskIndex === -1) {
        return res.status(404).json({ message: 'Task not found' });
    }

    const task = tasks[taskIndex];
    const project = projects.find(p => p.id === task.projectId);
    
    if (!project.members.some(m => m.id === req.user.id)) {
        return res.status(403).json({ message: 'Access denied' });
    }

    const taskId = parseInt(req.params.id);
    tasks.splice(taskIndex, 1);
    comments.filter(c => c.taskId !== taskId);

    // Broadcast task deletion
    broadcast({
        type: 'task_deleted',
        taskId
    }, req.user.id);

    res.json({ message: 'Task deleted successfully' });
});

// ==================== COMMENT ROUTES ====================

app.post('/api/tasks/:taskId/comments', authenticateToken, (req, res) => {
    try {
        const { content } = req.body;
        const taskId = parseInt(req.params.taskId);

        if (!content) {
            return res.status(400).json({ message: 'Comment content is required' });
        }

        const task = tasks.find(t => t.id === taskId);
        if (!task) {
            return res.status(404).json({ message: 'Task not found' });
        }

        const project = projects.find(p => p.id === task.projectId);
        if (!project.members.some(m => m.id === req.user.id)) {
            return res.status(403).json({ message: 'Access denied' });
        }

        const user = users.find(u => u.id === req.user.id);
        const newComment = {
            id: commentIdCounter++,
            taskId,
            userId: req.user.id,
            author: {
                id: user.id,
                name: user.name,
                avatar: user.avatar
            },
            content,
            createdAt: new Date()
        };

        comments.push(newComment);

        // Notify task creator if different
        if (task.createdBy.id !== req.user.id) {
            const notification = {
                id: notificationIdCounter++,
                userId: task.createdBy.id,
                type: 'comment_added',
                message: `${user.name} commented on "${task.title}"`,
                projectId: task.projectId,
                taskId: task.id,
                read: false,
                createdAt: new Date()
            };
            notifications.push(notification);
            sendNotificationToUser(task.createdBy.id, notification);
        }

        // Broadcast comment addition
        broadcast({
            type: 'comment_added',
            comment: newComment
        }, req.user.id);

        res.status(201).json({
            message: 'Comment added successfully',
            comment: newComment
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

app.get('/api/tasks/:taskId/comments', authenticateToken, (req, res) => {
    const taskId = parseInt(req.params.taskId);
    const task = tasks.find(t => t.id === taskId);
    
    if (!task) {
        return res.status(404).json({ message: 'Task not found' });
    }

    const project = projects.find(p => p.id === task.projectId);
    if (!project.members.some(m => m.id === req.user.id)) {
        return res.status(403).json({ message: 'Access denied' });
    }

    const taskComments = comments.filter(c => c.taskId === taskId);
    res.json(taskComments);
});

app.delete('/api/comments/:id', authenticateToken, (req, res) => {
    const commentIndex = comments.findIndex(
        c => c.id === parseInt(req.params.id) && c.userId === req.user.id
    );
    
    if (commentIndex === -1) {
        return res.status(404).json({ message: 'Comment not found or unauthorized' });
    }

    const commentId = parseInt(req.params.id);
    comments.splice(commentIndex, 1);

    // Broadcast comment deletion
    broadcast({
        type: 'comment_deleted',
        commentId
    }, req.user.id);

    res.json({ message: 'Comment deleted successfully' });
});

// ==================== NOTIFICATION ROUTES ====================

app.get('/api/notifications', authenticateToken, (req, res) => {
    const userNotifications = notifications
        .filter(n => n.userId === req.user.id)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    
    res.json(userNotifications);
});

app.put('/api/notifications/:id/read', authenticateToken, (req, res) => {
    const notification = notifications.find(
        n => n.id === parseInt(req.params.id) && n.userId === req.user.id
    );
    
    if (!notification) {
        return res.status(404).json({ message: 'Notification not found' });
    }

    notification.read = true;
    res.json({ message: 'Notification marked as read' });
});

// Serve frontend
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

server.listen(PORT, () => {
    console.log(`Project Management Tool running on http://localhost:${PORT}`);
    console.log(`WebSocket server running`);
});
