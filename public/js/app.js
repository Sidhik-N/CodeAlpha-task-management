// State management
let currentUser = null;
let currentProject = null;
let projects = [];
let tasks = [];
let notifications = [];
let isLoginMode = true;
let ws = null;

const API_URL = '';

// Initialize app
document.addEventListener('DOMContentLoaded', () => {
    checkAuth();
    setupAuthForm();
    setupProjectForm();
    setupTaskForm();
    setupMemberForm();
});

// ==================== WEBSOCKET ====================

function connectWebSocket(token) {
    ws = new WebSocket(`ws://localhost:3000`);
    
    ws.onopen = () => {
        console.log('WebSocket connected');
        ws.send(JSON.stringify({ type: 'auth', token }));
    };
    
    ws.onmessage = (event) => {
        const data = JSON.parse(event.data);
        handleWebSocketMessage(data);
    };
    
    ws.onerror = (error) => {
        console.error('WebSocket error:', error);
    };
    
    ws.onclose = () => {
        console.log('WebSocket disconnected');
        // Reconnect after 3 seconds
        setTimeout(() => {
            if (currentUser) {
                const token = document.cookie.split('token=')[1]?.split(';')[0];
                if (token) connectWebSocket(token);
            }
        }, 3000);
    };
}

function handleWebSocketMessage(data) {
    console.log('WebSocket message:', data);
    
    switch(data.type) {
        case 'project_created':
        case 'project_updated':
            loadProjects();
            break;
            
        case 'project_deleted':
            loadProjects();
            if (currentProject && currentProject.id === data.projectId) {
                showView('projects');
            }
            break;
            
        case 'task_created':
        case 'task_updated':
            if (currentProject && data.task.projectId === currentProject.id) {
                loadTasks(currentProject.id);
            }
            break;
            
        case 'task_deleted':
            if (currentProject) {
                loadTasks(currentProject.id);
            }
            break;
            
        case 'comment_added':
        case 'comment_deleted':
            // Refresh if task detail is open
            break;
            
        case 'notification':
            notifications.unshift(data.notification);
            updateNotificationBadge();
            break;
            
        case 'member_added':
            if (currentProject && currentProject.id === data.projectId) {
                loadProject(currentProject.id);
            }
            break;
    }
}

// ==================== AUTHENTICATION ====================

async function checkAuth() {
    try {
        const response = await fetch(`${API_URL}/api/auth/me`, {
            credentials: 'include'
        });
        
        if (response.ok) {
            currentUser = await response.json();
            updateUIForLoggedInUser();
            
            // Connect WebSocket
            const token = document.cookie.split('token=')[1]?.split(';')[0];
            if (token) connectWebSocket(token);
            
            showView('projects');
            loadProjects();
            loadNotifications();
        } else {
            showView('auth');
        }
    } catch (error) {
        console.error('Auth check failed:', error);
        showView('auth');
    }
}

function updateUIForLoggedInUser() {
    document.getElementById('sidebar-name').textContent = currentUser.name;
    document.getElementById('sidebar-email').textContent = currentUser.email;
    document.getElementById('sidebar-avatar').src = currentUser.avatar;
}

function setupAuthForm() {
    const form = document.getElementById('auth-form');
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;
        
        if (isLoginMode) {
            await login(email, password);
        } else {
            const name = document.getElementById('name').value;
            await register(name, email, password);
        }
    });
}

async function login(email, password) {
    try {
        const response = await fetch(`${API_URL}/api/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ email, password })
        });
        
        const data = await response.json();
        
        if (response.ok) {
            currentUser = data.user;
            showMessage('auth-message', data.message, 'success');
            
            // Connect WebSocket
            connectWebSocket(data.token);
            
            setTimeout(() => {
                updateUIForLoggedInUser();
                showView('projects');
                loadProjects();
                loadNotifications();
            }, 1000);
        } else {
            showMessage('auth-message', data.message, 'error');
        }
    } catch (error) {
        showMessage('auth-message', 'An error occurred. Please try again.', 'error');
    }
}

async function register(name, email, password) {
    try {
        const response = await fetch(`${API_URL}/api/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ name, email, password })
        });
        
        const data = await response.json();
        
        if (response.ok) {
            currentUser = data.user;
            showMessage('auth-message', data.message, 'success');
            
            // Connect WebSocket
            connectWebSocket(data.token);
            
            setTimeout(() => {
                updateUIForLoggedInUser();
                showView('projects');
                loadProjects();
            }, 1000);
        } else {
            showMessage('auth-message', data.message, 'error');
        }
    } catch (error) {
        showMessage('auth-message', 'An error occurred. Please try again.', 'error');
    }
}

async function logout() {
    try {
        await fetch(`${API_URL}/api/auth/logout`, {
            method: 'POST',
            credentials: 'include'
        });
        
        if (ws) ws.close();
        currentUser = null;
        currentProject = null;
        showView('auth');
    } catch (error) {
        console.error('Logout failed:', error);
    }
}

function toggleAuthMode() {
    isLoginMode = !isLoginMode;
    const nameGroup = document.getElementById('name-group');
    const btnText = document.getElementById('auth-btn-text');
    const toggleText = document.getElementById('auth-toggle-text');
    
    if (isLoginMode) {
        nameGroup.style.display = 'none';
        btnText.textContent = 'Login';
        toggleText.innerHTML = 'Don\'t have an account? <a onclick="toggleAuthMode()">Sign Up</a>';
    } else {
        nameGroup.style.display = 'block';
        btnText.textContent = 'Sign Up';
        toggleText.innerHTML = 'Already have an account? <a onclick="toggleAuthMode()">Login</a>';
    }
    
    document.getElementById('auth-message').innerHTML = '';
}

// ==================== PROJECTS ====================

function setupProjectForm() {
    const form = document.getElementById('create-project-form');
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        await createProject();
    });
}

async function createProject() {
    const name = document.getElementById('project-name').value;
    const description = document.getElementById('project-description').value;
    
    try {
        const response = await fetch(`${API_URL}/api/projects`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ name, description })
        });
        
        if (response.ok) {
            closeModal('create-project-modal');
            document.getElementById('create-project-form').reset();
            loadProjects();
        } else {
            const data = await response.json();
            alert(data.message);
        }
    } catch (error) {
        console.error('Failed to create project:', error);
        alert('Failed to create project');
    }
}

async function loadProjects() {
    try {
        const response = await fetch(`${API_URL}/api/projects`, {
            credentials: 'include'
        });
        
        if (response.ok) {
            projects = await response.json();
            displayProjects();
        }
    } catch (error) {
        console.error('Failed to load projects:', error);
    }
}

function displayProjects() {
    const grid = document.getElementById('projects-grid');
    
    if (projects.length === 0) {
        grid.innerHTML = `
            <div class="empty-state">
                <h3>No projects yet</h3>
                <p>Create your first project to get started</p>
            </div>
        `;
        return;
    }
    
    grid.innerHTML = projects.map(project => `
        <div class="project-card" onclick="openProject(${project.id})">
            <div class="project-header">
                <h3 class="project-name">${escapeHtml(project.name)}</h3>
            </div>
            <p class="project-description">${escapeHtml(project.description) || 'No description'}</p>
            <div class="project-meta">
                <div class="project-members">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                        <circle cx="9" cy="7" r="4"></circle>
                        <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
                        <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
                    </svg>
                    ${project.members.length} members
                </div>
                <span class="project-date">${formatDate(project.createdAt)}</span>
            </div>
        </div>
    `).join('');
}

async function openProject(projectId) {
    currentProject = projects.find(p => p.id === projectId);
    if (!currentProject) return;
    
    document.getElementById('board-title').textContent = currentProject.name;
    document.getElementById('board-description').textContent = currentProject.description || 'No description';
    
    showView('board');
    await loadTasks(projectId);
}

async function loadProject(projectId) {
    try {
        const response = await fetch(`${API_URL}/api/projects/${projectId}`, {
            credentials: 'include'
        });
        
        if (response.ok) {
            currentProject = await response.json();
        }
    } catch (error) {
        console.error('Failed to load project:', error);
    }
}

// ==================== TASKS ====================

function setupTaskForm() {
    const form = document.getElementById('create-task-form');
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        await createTask();
    });
}

async function createTask() {
    const title = document.getElementById('task-title').value;
    const description = document.getElementById('task-description').value;
    const status = document.getElementById('task-status').value;
    const priority = document.getElementById('task-priority').value;
    const assignedTo = document.getElementById('task-assign').value;
    
    try {
        const response = await fetch(`${API_URL}/api/projects/${currentProject.id}/tasks`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({
                title,
                description,
                status,
                priority,
                assignedTo: assignedTo ? parseInt(assignedTo) : null
            })
        });
        
        if (response.ok) {
            closeModal('create-task-modal');
            document.getElementById('create-task-form').reset();
            loadTasks(currentProject.id);
        } else {
            const data = await response.json();
            alert(data.message);
        }
    } catch (error) {
        console.error('Failed to create task:', error);
        alert('Failed to create task');
    }
}

async function loadTasks(projectId) {
    try {
        const response = await fetch(`${API_URL}/api/projects/${projectId}/tasks`, {
            credentials: 'include'
        });
        
        if (response.ok) {
            tasks = await response.json();
            displayTasks();
        }
    } catch (error) {
        console.error('Failed to load tasks:', error);
    }
}

function displayTasks() {
    const todoList = document.getElementById('todo-list');
    const inprogressList = document.getElementById('inprogress-list');
    const doneList = document.getElementById('done-list');
    
    const todoTasks = tasks.filter(t => t.status === 'todo');
    const inprogressTasks = tasks.filter(t => t.status === 'inprogress');
    const doneTasks = tasks.filter(t => t.status === 'done');
    
    document.getElementById('todo-count').textContent = todoTasks.length;
    document.getElementById('inprogress-count').textContent = inprogressTasks.length;
    document.getElementById('done-count').textContent = doneTasks.length;
    
    todoList.innerHTML = renderTaskCards(todoTasks);
    inprogressList.innerHTML = renderTaskCards(inprogressTasks);
    doneList.innerHTML = renderTaskCards(doneTasks);
}

function renderTaskCards(taskList) {
    if (taskList.length === 0) {
        return '<div class="empty-state"><p style="font-size: 0.9rem;">No tasks</p></div>';
    }
    
    return taskList.map(task => {
        const assignee = task.assignedTo ? currentProject.members.find(m => m.id === task.assignedTo) : null;
        
        return `
            <div class="task-card priority-${task.priority}" onclick="showTaskDetail(${task.id})">
                <h4 class="task-title">${escapeHtml(task.title)}</h4>
                ${task.description ? `<p class="task-description">${escapeHtml(task.description)}</p>` : ''}
                <div class="task-footer">
                    ${assignee ? `
                        <div class="task-assignee">
                            <img src="${assignee.avatar}" alt="${assignee.name}">
                            <span class="task-assignee-name">${assignee.name}</span>
                        </div>
                    ` : '<div></div>'}
                    <div class="task-meta">
                        <span class="priority-badge ${task.priority}">${task.priority}</span>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

async function showTaskDetail(taskId) {
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;
    
    const assignee = task.assignedTo ? currentProject.members.find(m => m.id === task.assignedTo) : null;
    
    document.getElementById('task-detail-title').textContent = task.title;
    
    const content = document.getElementById('task-detail-content');
    content.innerHTML = `
        <div class="task-detail-info">
            <div class="task-detail-meta">
                <span class="status-badge ${task.status}">${getStatusLabel(task.status)}</span>
                <span class="priority-badge ${task.priority}">${task.priority}</span>
            </div>
            
            ${task.description ? `
                <div class="task-detail-section">
                    <h4>Description</h4>
                    <p>${escapeHtml(task.description)}</p>
                </div>
            ` : ''}
            
            <div class="task-detail-section">
                <h4>Details</h4>
                <p><strong>Created by:</strong> ${task.createdBy.name}</p>
                ${assignee ? `<p><strong>Assigned to:</strong> ${assignee.name}</p>` : ''}
                <p><strong>Created:</strong> ${formatDateTime(task.createdAt)}</p>
            </div>
            
            <div class="task-detail-section">
                <h4>Comments</h4>
                <div id="task-comments"></div>
                <form class="add-comment-form" onsubmit="addComment(event, ${task.id})">
                    <input type="text" placeholder="Add a comment..." required>
                    <button type="submit" class="btn btn-primary btn-sm">Post</button>
                </form>
            </div>
            
            <div class="task-actions">
                <select onchange="updateTaskStatus(${task.id}, this.value)" class="form-group" style="margin:0;">
                    <option value="todo" ${task.status === 'todo' ? 'selected' : ''}>To Do</option>
                    <option value="inprogress" ${task.status === 'inprogress' ? 'selected' : ''}>In Progress</option>
                    <option value="done" ${task.status === 'done' ? 'selected' : ''}>Done</option>
                </select>
                <button class="btn btn-danger btn-sm" onclick="deleteTask(${task.id})">Delete Task</button>
            </div>
        </div>
    `;
    
    loadComments(task.id);
    openModal('task-detail-modal');
}

async function updateTaskStatus(taskId, newStatus) {
    try {
        const response = await fetch(`${API_URL}/api/tasks/${taskId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ status: newStatus })
        });
        
        if (response.ok) {
            loadTasks(currentProject.id);
            closeModal('task-detail-modal');
        }
    } catch (error) {
        console.error('Failed to update task:', error);
    }
}

async function deleteTask(taskId) {
    if (!confirm('Are you sure you want to delete this task?')) return;
    
    try {
        const response = await fetch(`${API_URL}/api/tasks/${taskId}`, {
            method: 'DELETE',
            credentials: 'include'
        });
        
        if (response.ok) {
            loadTasks(currentProject.id);
            closeModal('task-detail-modal');
        }
    } catch (error) {
        console.error('Failed to delete task:', error);
    }
}

// ==================== COMMENTS ====================

async function loadComments(taskId) {
    try {
        const response = await fetch(`${API_URL}/api/tasks/${taskId}/comments`, {
            credentials: 'include'
        });
        
        if (response.ok) {
            const comments = await response.json();
            displayComments(comments);
        }
    } catch (error) {
        console.error('Failed to load comments:', error);
    }
}

function displayComments(comments) {
    const container = document.getElementById('task-comments');
    
    if (comments.length === 0) {
        container.innerHTML = '<p style="color: var(--color-text-secondary); font-size: 0.9rem;">No comments yet</p>';
        return;
    }
    
    container.innerHTML = `
        <div class="comments-list">
            ${comments.map(comment => `
                <div class="comment">
                    <img src="${comment.author.avatar}" alt="${comment.author.name}" class="avatar-sm">
                    <div class="comment-content">
                        <div class="comment-author">${comment.author.name}</div>
                        <div class="comment-text">${escapeHtml(comment.content)}</div>
                        <div class="comment-time">${formatDateTime(comment.createdAt)}</div>
                    </div>
                </div>
            `).join('')}
        </div>
    `;
}

async function addComment(event, taskId) {
    event.preventDefault();
    
    const input = event.target.querySelector('input');
    const content = input.value.trim();
    
    if (!content) return;
    
    try {
        const response = await fetch(`${API_URL}/api/tasks/${taskId}/comments`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ content })
        });
        
        if (response.ok) {
            input.value = '';
            loadComments(taskId);
        }
    } catch (error) {
        console.error('Failed to add comment:', error);
    }
}

// ==================== MEMBERS ====================

function setupMemberForm() {
    const form = document.getElementById('add-member-form');
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        await addMember();
    });
}

async function addMember() {
    const email = document.getElementById('member-email').value;
    
    try {
        const response = await fetch(`${API_URL}/api/projects/${currentProject.id}/members`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ email })
        });
        
        if (response.ok) {
            document.getElementById('member-email').value = '';
            await loadProject(currentProject.id);
            displayMembers();
        } else {
            const data = await response.json();
            alert(data.message);
        }
    } catch (error) {
        console.error('Failed to add member:', error);
        alert('Failed to add member');
    }
}

function displayMembers() {
    const list = document.getElementById('members-list');
    
    list.innerHTML = currentProject.members.map(member => `
        <div class="member-item">
            <img src="${member.avatar}" alt="${member.name}" class="avatar-sm">
            <div class="member-info">
                <div class="member-name">${member.name}</div>
                <div class="member-email">${member.email}</div>
            </div>
            <span class="member-role">${member.role}</span>
        </div>
    `).join('');
}

// ==================== NOTIFICATIONS ====================

async function loadNotifications() {
    try {
        const response = await fetch(`${API_URL}/api/notifications`, {
            credentials: 'include'
        });
        
        if (response.ok) {
            notifications = await response.json();
            updateNotificationBadge();
        }
    } catch (error) {
        console.error('Failed to load notifications:', error);
    }
}

function updateNotificationBadge() {
    const unreadCount = notifications.filter(n => !n.read).length;
    const badge = document.getElementById('notification-badge');
    
    if (unreadCount > 0) {
        badge.textContent = unreadCount;
        badge.style.display = 'block';
    } else {
        badge.style.display = 'none';
    }
}

function showNotifications() {
    const list = document.getElementById('notifications-list');
    
    if (notifications.length === 0) {
        list.innerHTML = '<div class="empty-state"><p>No notifications</p></div>';
    } else {
        list.innerHTML = notifications.map(notif => `
            <div class="notification-item ${notif.read ? '' : 'unread'}" onclick="markNotificationRead(${notif.id})">
                <div class="notification-message">${notif.message}</div>
                <div class="notification-time">${formatDateTime(notif.createdAt)}</div>
            </div>
        `).join('');
    }
    
    openModal('notifications-modal');
}

async function markNotificationRead(notifId) {
    try {
        await fetch(`${API_URL}/api/notifications/${notifId}/read`, {
            method: 'PUT',
            credentials: 'include'
        });
        
        const notif = notifications.find(n => n.id === notifId);
        if (notif) notif.read = true;
        updateNotificationBadge();
        showNotifications();
    } catch (error) {
        console.error('Failed to mark notification as read:', error);
    }
}

// ==================== UI HELPERS ====================

function showView(viewName) {
    document.querySelectorAll('.view').forEach(view => {
        view.classList.add('hidden');
    });
    
    document.getElementById(`${viewName}-view`).classList.remove('hidden');
    
    // Update nav active state
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.remove('active');
    });
}

function openModal(modalId) {
    if (modalId === 'create-task-modal') {
        populateAssignSelect();
    }
    if (modalId === 'members-modal') {
        displayMembers();
    }
    
    document.getElementById(modalId).classList.add('active');
}

function closeModal(modalId) {
    document.getElementById(modalId).classList.remove('active');
}

function openCreateProjectModal() {
    openModal('create-project-modal');
}

function openCreateTaskModal() {
    if (!currentProject) {
        alert('Please open a project first');
        return;
    }
    openModal('create-task-modal');
}

function openMembersModal() {
    if (!currentProject) {
        alert('Please open a project first');
        return;
    }
    openModal('members-modal');
}

function populateAssignSelect() {
    const select = document.getElementById('task-assign');
    select.innerHTML = '<option value="">Unassigned</option>' +
        currentProject.members.map(member => 
            `<option value="${member.id}">${member.name}</option>`
        ).join('');
}

function showMessage(elementId, message, type) {
    const element = document.getElementById(elementId);
    element.innerHTML = `<div class="${type}-message">${message}</div>`;
    setTimeout(() => {
        element.innerHTML = '';
    }, 5000);
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function formatDate(date) {
    return new Date(date).toLocaleDateString();
}

function formatDateTime(date) {
    const d = new Date(date);
    const now = new Date();
    const diff = Math.floor((now - d) / 1000);
    
    if (diff < 60) return 'Just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
    
    return d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function getStatusLabel(status) {
    const labels = {
        'todo': 'To Do',
        'inprogress': 'In Progress',
        'done': 'Done'
    };
    return labels[status] || status;
}

// Close modals when clicking overlay
window.onclick = function(event) {
    if (event.target.classList.contains('modal-overlay')) {
        const modal = event.target.parentElement;
        modal.classList.remove('active');
    }
}
