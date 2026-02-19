// State
let tasks = JSON.parse(localStorage.getItem('kanbanTasks')) || [];
let editingTaskId = null;
let currentStatus = 'todo';

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    loadTheme();
    renderAllTasks();
    setupEventListeners();
});

function setupEventListeners() {
    // Add task buttons
    document.querySelectorAll('.add-task-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            currentStatus = btn.dataset.status;
            openModal();
        });
    });
    
    // Modal controls
    document.querySelector('.close').addEventListener('click', closeModal);
    document.getElementById('cancelBtn').addEventListener('click', closeModal);
    document.getElementById('taskForm').addEventListener('submit', handleSubmit);
    
    // Search and filter
    document.getElementById('searchInput').addEventListener('input', renderAllTasks);
    document.getElementById('filterPriority').addEventListener('change', renderAllTasks);
    
    // Theme
    document.getElementById('themeToggle').addEventListener('click', toggleTheme);
    
    // Export/Import
    document.getElementById('exportBtn').addEventListener('click', exportTasks);
    document.getElementById('importFile').addEventListener('change', importTasks);
    
    // Drag and drop
    setupDragAndDrop();
    
    // Close modal on outside click
    window.addEventListener('click', (e) => {
        if (e.target.id === 'taskModal') closeModal();
    });
}

function openModal() {
    editingTaskId = null;
    document.getElementById('modalTitle').textContent = 'Add New Task';
    document.getElementById('taskForm').reset();
    document.getElementById('taskModal').classList.add('active');
}

function closeModal() {
    document.getElementById('taskModal').classList.remove('active');
    editingTaskId = null;
}

function handleSubmit(e) {
    e.preventDefault();
    
    const title = document.getElementById('taskTitle').value.trim();
    const description = document.getElementById('taskDescription').value.trim();
    const priority = document.getElementById('taskPriority').value;
    const dueDate = document.getElementById('taskDueDate').value;
    const tagsInput = document.getElementById('taskTags').value.trim();
    const tags = tagsInput ? tagsInput.split(',').map(t => t.trim()).filter(t => t) : [];
    
    if (editingTaskId) {
        const task = tasks.find(t => t.id === editingTaskId);
        task.title = title;
        task.description = description;
        task.priority = priority;
        task.dueDate = dueDate;
        task.tags = tags;
    } else {
        tasks.push({
            id: Date.now(),
            title,
            description,
            priority,
            dueDate,
            tags,
            status: currentStatus,
            createdAt: new Date().toISOString()
        });
    }
    
    saveTasks();
    renderAllTasks();
    closeModal();
}

function editTask(id) {
    const task = tasks.find(t => t.id === id);
    if (!task) return;
    
    editingTaskId = id;
    currentStatus = task.status;
    document.getElementById('modalTitle').textContent = 'Edit Task';
    document.getElementById('taskTitle').value = task.title;
    document.getElementById('taskDescription').value = task.description || '';
    document.getElementById('taskPriority').value = task.priority;
    document.getElementById('taskDueDate').value = task.dueDate || '';
    document.getElementById('taskTags').value = task.tags ? task.tags.join(', ') : '';
    document.getElementById('taskModal').classList.add('active');
}

function deleteTask(id) {
    if (confirm('Delete this task?')) {
        tasks = tasks.filter(t => t.id !== id);
        saveTasks();
        renderAllTasks();
    }
}

function setupDragAndDrop() {
    const containers = document.querySelectorAll('.tasks-container');
    
    containers.forEach(container => {
        container.addEventListener('dragover', (e) => {
            e.preventDefault();
            container.classList.add('drag-over');
        });
        
        container.addEventListener('dragleave', () => {
            container.classList.remove('drag-over');
        });
        
        container.addEventListener('drop', (e) => {
            e.preventDefault();
            container.classList.remove('drag-over');
            
            const taskId = parseInt(e.dataTransfer.getData('taskId'));
            const newStatus = container.dataset.status;
            
            const task = tasks.find(t => t.id === taskId);
            if (task && task.status !== newStatus) {
                task.status = newStatus;
                saveTasks();
                renderAllTasks();
            }
        });
    });
}

function renderAllTasks() {
    const searchTerm = document.getElementById('searchInput').value.toLowerCase();
    const priorityFilter = document.getElementById('filterPriority').value;
    
    const filtered = tasks.filter(task => {
        const matchesSearch = task.title.toLowerCase().includes(searchTerm) ||
                            (task.description && task.description.toLowerCase().includes(searchTerm)) ||
                            (task.tags && task.tags.some(tag => tag.toLowerCase().includes(searchTerm)));
        
        const matchesPriority = priorityFilter === 'all' || task.priority === priorityFilter;
        
        return matchesSearch && matchesPriority;
    });
    
    // Clear containers
    document.getElementById('todoTasks').innerHTML = '';
    document.getElementById('inprogressTasks').innerHTML = '';
    document.getElementById('doneTasks').innerHTML = '';
    
    // Render tasks
    filtered.forEach(task => {
        const container = document.getElementById(task.status + 'Tasks');
        if (container) {
            container.appendChild(createTaskCard(task));
        }
    });
    
    // Update counters
    document.getElementById('todoCount').textContent = tasks.filter(t => t.status === 'todo').length;
    document.getElementById('inprogressCount').textContent = tasks.filter(t => t.status === 'inprogress').length;
    document.getElementById('doneCount').textContent = tasks.filter(t => t.status === 'done').length;
    document.getElementById('totalTasks').textContent = tasks.length;
}

function createTaskCard(task) {
    const card = document.createElement('div');
    card.className = `task-card ${task.priority}`;
    card.draggable = true;
    card.dataset.id = task.id;
    
    card.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData('taskId', task.id);
        card.classList.add('dragging');
    });
    
    card.addEventListener('dragend', () => {
        card.classList.remove('dragging');
    });
    
    const isOverdue = task.dueDate && new Date(task.dueDate) < new Date() && task.status !== 'done';
    
    card.innerHTML = `
        <div class="task-header">
            <div class="task-title">${escapeHtml(task.title)}</div>
            <div class="task-actions">
                <button class="task-action-btn" onclick="editTask(${task.id})">✏️</button>
                <button class="task-action-btn" onclick="deleteTask(${task.id})">🗑️</button>
            </div>
        </div>
        ${task.description ? `<div class="task-description">${escapeHtml(task.description)}</div>` : ''}
        <div class="task-meta">
            <span class="priority-badge ${task.priority}">${task.priority}</span>
            ${task.dueDate ? `<span class="due-date ${isOverdue ? 'overdue' : ''}">📅 ${formatDate(task.dueDate)}</span>` : ''}
        </div>
        ${task.tags && task.tags.length ? `
            <div class="task-tags">
                ${task.tags.map(tag => `<span class="tag">#${escapeHtml(tag)}</span>`).join('')}
            </div>
        ` : ''}
    `;
    
    return card;
}

function saveTasks() {
    localStorage.setItem('kanbanTasks', JSON.stringify(tasks));
}

function exportTasks() {
    const dataStr = JSON.stringify(tasks, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `kanban-${new Date().toISOString().split('T')[0]}.json`;
    link.click();
    URL.revokeObjectURL(url);
}

function importTasks(e) {
    const file = e.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (event) => {
        try {
            const imported = JSON.parse(event.target.result);
            if (confirm('Replace all tasks?')) {
                tasks = imported;
                saveTasks();
                renderAllTasks();
            }
        } catch (error) {
            alert('Invalid file format');
        }
    };
    reader.readAsText(file);
    e.target.value = '';
}

function toggleTheme() {
    document.body.classList.toggle('dark-mode');
    const isDark = document.body.classList.contains('dark-mode');
    document.getElementById('themeToggle').textContent = isDark ? '☀️' : '🌙';
    localStorage.setItem('kanbanTheme', isDark ? 'dark' : 'light');
}

function loadTheme() {
    if (localStorage.getItem('kanbanTheme') === 'dark') {
        document.body.classList.add('dark-mode');
        document.getElementById('themeToggle').textContent = '☀️';
    }
}

function formatDate(dateStr) {
    const date = new Date(dateStr);
    const today = new Date();
    const diff = Math.ceil((date - today) / (1000 * 60 * 60 * 24));
    
    if (diff < 0) return 'Overdue';
    if (diff === 0) return 'Today';
    if (diff === 1) return 'Tomorrow';
    
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
