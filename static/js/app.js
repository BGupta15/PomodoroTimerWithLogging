/* ==========================================================================
   FocusFlow Client Application Logic - Pomodoro Engine & Logger Interface
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
    // ---------------------------------------------------------
    // App State Configuration
    // ---------------------------------------------------------
    const TIMER_CONFIG = {
        pomodoro: 25 * 60, // 25 minutes in seconds
        short: 5 * 60,     // 5 minutes in seconds
        long: 15 * 60      // 15 minutes in seconds
    };

    let state = {
        currentMode: 'pomodoro',
        timeLeft: TIMER_CONFIG.pomodoro,
        totalDuration: TIMER_CONFIG.pomodoro,
        isRunning: false,
        timerInterval: null,
        logs: [], // Cached logs for filtering
        audioEnabled: false,
        audioCtx: null
    };

    // Circular SVG Progress calculation constant (r = 88)
    const CIRCUMFERENCE = 2 * Math.PI * 88;

    // ---------------------------------------------------------
    // DOM Elements
    // ---------------------------------------------------------
    // Timer controls
    const timerDigits = document.getElementById('timer-digits');
    const timerStatusLabel = document.getElementById('timer-status-label');
    const timerProgress = document.getElementById('timer-progress');
    const btnToggle = document.getElementById('btn-toggle');
    const btnToggleText = document.getElementById('btn-toggle-text');
    const playIcon = document.getElementById('play-icon');
    const pauseIcon = document.getElementById('pause-icon');
    const btnReset = document.getElementById('btn-reset');
    const btnSkip = document.getElementById('btn-skip');
    const currentTaskInput = document.getElementById('current-task-input');

    // Mode Buttons
    const modeButtons = {
        pomodoro: document.getElementById('mode-pomodoro'),
        short: document.getElementById('mode-short'),
        long: document.getElementById('mode-long')
    };

    // Stats
    const statTotalHours = document.getElementById('stat-total-hours');
    const statSessionsCount = document.getElementById('stat-sessions-count');
    const statDailyAvg = document.getElementById('stat-daily-avg');

    // Logs & Filters
    const logsTbody = document.getElementById('logs-tbody');
    const btnManualLog = document.getElementById('btn-manual-log');
    const btnExportCsv = document.getElementById('btn-export-csv');
    const searchLogs = document.getElementById('search-logs');
    const filterCategory = document.getElementById('filter-category');

    // Modal
    const logModal = document.getElementById('log-modal');
    const modalTitle = document.getElementById('modal-title');
    const logForm = document.getElementById('log-form');
    const modalLogId = document.getElementById('modal-log-id');
    const modalTaskName = document.getElementById('modal-task-name');
    const modalCategory = document.getElementById('modal-category');
    const modalDuration = document.getElementById('modal-duration');
    const modalNotes = document.getElementById('modal-notes');
    const btnCloseModal = document.getElementById('btn-close-modal');
    const btnCancelModal = document.getElementById('btn-cancel-modal');

    // Audio Alert Banner
    const audioConsentBanner = document.getElementById('audio-consent-banner');
    const btnEnableAudio = document.getElementById('btn-enable-audio');

    // ---------------------------------------------------------
    // Audio Synthesizer (Web Audio API)
    // ---------------------------------------------------------
    function initAudio() {
        if (state.audioCtx) return;
        try {
            state.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            state.audioEnabled = true;
            audioConsentBanner.classList.add('hidden');
        } catch (e) {
            console.error('Web Audio API not supported by browser:', e);
        }
    }

    // Play a beautiful synthesized professional digital chime sequence
    function playChimeAlert() {
        if (!state.audioEnabled || !state.audioCtx) return;

        const ctx = state.audioCtx;
        if (ctx.state === 'suspended') {
            ctx.resume();
        }

        const now = ctx.currentTime;

        // Sequence of chime frequencies (arpeggio: C5 -> E5 -> G5 -> C6)
        const notes = [
            { freq: 523.25, start: 0, duration: 0.25 },  // C5
            { freq: 659.25, start: 0.1, duration: 0.25 }, // E5
            { freq: 783.99, start: 0.2, duration: 0.25 }, // G5
            { freq: 1046.50, start: 0.3, duration: 0.6 }   // C6
        ];

        notes.forEach(note => {
            const osc = ctx.createOscillator();
            const gainNode = ctx.createGain();

            // Formal tone: combination of sine and triangle waves
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(note.freq, now + note.start);

            // Envelope: rapid attack, smooth exponential decay
            gainNode.gain.setValueAtTime(0, now + note.start);
            gainNode.gain.linearRampToValueAtTime(0.25, now + note.start + 0.02);
            gainNode.gain.exponentialRampToValueAtTime(0.001, now + note.start + note.duration);

            osc.connect(gainNode);
            gainNode.connect(ctx.destination);

            osc.start(now + note.start);
            osc.stop(now + note.start + note.duration);
        });
    }

    // Show banner on startup for modern browser strict autoplay blockpolicies
    setTimeout(() => {
        if (!state.audioEnabled) {
            audioConsentBanner.classList.remove('hidden');
        }
    }, 1500);

    btnEnableAudio.addEventListener('click', initAudio);

    // ---------------------------------------------------------
    // Browser Notifications API
    // ---------------------------------------------------------
    function requestNotificationPermission() {
        if ('Notification' in window) {
            if (Notification.permission === 'default') {
                Notification.requestPermission();
            }
        }
    }
    // Proactively request on first user interaction
    document.addEventListener('click', requestNotificationPermission, { once: true });

    function sendDesktopNotification(title, bodyText) {
        if ('Notification' in window && Notification.permission === 'granted') {
            new Notification(title, {
                body: bodyText,
                icon: '/static/favicon.ico' // Default, fallback
            });
        }
    }

    // ---------------------------------------------------------
    // Timer Display & Visual Updates
    // ---------------------------------------------------------
    function updateTimerDisplay() {
        const minutes = Math.floor(state.timeLeft / 60);
        const seconds = state.timeLeft % 60;
        const paddedMinutes = String(minutes).padStart(2, '0');
        const paddedSeconds = String(seconds).padStart(2, '0');
        const displayString = `${paddedMinutes}:${paddedSeconds}`;

        // Digits display
        timerDigits.textContent = displayString;

        // Browser Title Bar
        const modeLabel = state.currentMode === 'pomodoro' ? 'Focus' : 'Break';
        document.title = `(${displayString}) ${modeLabel} | FocusFlow`;

        // Circular SVG stroke-dashoffset recalculation
        const progressFraction = state.timeLeft / state.totalDuration;
        const offset = CIRCUMFERENCE * (1 - progressFraction);
        timerProgress.style.strokeDashoffset = offset;
    }

    function setMode(mode) {
        // Halt running timer
        pauseTimer();

        state.currentMode = mode;
        state.totalDuration = TIMER_CONFIG[mode];
        state.timeLeft = state.totalDuration;

        // Update active class on mode buttons
        Object.keys(modeButtons).forEach(m => {
            if (m === mode) {
                modeButtons[m].classList.add('active');
            } else {
                modeButtons[m].classList.remove('active');
            }
        });

        // Theme adjustments based on mode (Work vs Break styling)
        if (mode === 'pomodoro') {
            document.body.classList.remove('mode-break-active');
            timerStatusLabel.textContent = 'Ready to Focus';
        } else {
            document.body.classList.add('mode-break-active');
            timerStatusLabel.textContent = mode === 'short' ? 'Short Break' : 'Long Break';
        }

        updateTimerDisplay();
    }

    // Bind mode toggles
    Object.keys(modeButtons).forEach(mode => {
        modeButtons[mode].addEventListener('click', () => setMode(mode));
    });

    // Initialize stroke array
    timerProgress.style.strokeDasharray = CIRCUMFERENCE;
    updateTimerDisplay();

    // ---------------------------------------------------------
    // Timer Engine Control Functions
    // ---------------------------------------------------------
    function startTimer() {
        // Safety: enable audio context if user clicked start
        initAudio();

        if (state.isRunning) return;

        state.isRunning = true;
        btnToggleText.textContent = 'Pause';
        playIcon.classList.add('hidden');
        pauseIcon.classList.remove('hidden');
        timerStatusLabel.textContent = state.currentMode === 'pomodoro' ? 'Focusing...' : 'Resting...';

        state.timerInterval = setInterval(() => {
            if (state.timeLeft > 0) {
                state.timeLeft--;
                updateTimerDisplay();
            } else {
                // Focus time runs out!
                handleTimerCompletion();
            }
        }, 1000);
    }

    function pauseTimer() {
        if (!state.isRunning) return;

        state.isRunning = false;
        btnToggleText.textContent = 'Resume';
        playIcon.classList.remove('hidden');
        pauseIcon.classList.add('hidden');
        timerStatusLabel.textContent = 'Paused';

        if (state.timerInterval) {
            clearInterval(state.timerInterval);
            state.timerInterval = null;
        }
    }

    function toggleTimer() {
        if (state.isRunning) {
            pauseTimer();
        } else {
            startTimer();
        }
    }

    function resetTimer() {
        pauseTimer();
        state.timeLeft = state.totalDuration;
        btnToggleText.textContent = 'Start';
        playIcon.classList.remove('hidden');
        pauseIcon.classList.add('hidden');
        timerStatusLabel.textContent = state.currentMode === 'pomodoro' ? 'Ready to Focus' : 'Resting';
        updateTimerDisplay();
    }

    function skipTimer() {
        pauseTimer();
        if (confirm('Skip this current timer session?')) {
            if (state.currentMode === 'pomodoro') {
                // Transition directly to break choice
                setMode('short');
            } else {
                setMode('pomodoro');
            }
        }
    }

    function handleTimerCompletion() {
        pauseTimer();
        playChimeAlert();

        if (state.currentMode === 'pomodoro') {
            const minutesFocused = Math.round(state.totalDuration / 60);
            const taskName = currentTaskInput.value.trim() || 'Focus Session';

            sendDesktopNotification('Focus Session Complete!', `Excellent work! Let's log: "${taskName}"`);
            
            // Open logging modal automatically
            openLogModal({
                task_name: taskName,
                duration: minutesFocused,
                is_auto: true
            });
        } else {
            sendDesktopNotification('Break Over!', 'Time to get back to work!');
            setMode('pomodoro');
        }
    }

    btnToggle.addEventListener('click', toggleTimer);
    btnReset.addEventListener('click', resetTimer);
    btnSkip.addEventListener('click', skipTimer);

    // ---------------------------------------------------------
    // Logging Modal Controller
    // ---------------------------------------------------------
    function openLogModal(options = {}) {
        logForm.reset();
        
        if (options.is_auto) {
            modalTitle.textContent = 'Focus Session Complete! Log Activity';
            modalTaskName.value = options.task_name || 'Focus Session';
            modalDuration.value = options.duration || 25;
            modalCategory.value = 'Development'; // Default
            
            // Save local timestamp when it finished
            modalLogId.value = 'auto'; 
        } else {
            modalTitle.textContent = 'Add Manual Work Log';
            modalDuration.value = 25;
            modalCategory.value = 'Development';
            modalLogId.value = 'manual';
        }
        
        logModal.classList.remove('hidden');
        modalTaskName.focus();
    }

    function closeLogModal() {
        logModal.classList.add('hidden');
        // If it was auto-logged and closed without saving, we might prompt a reminder or just close
        if (modalLogId.value === 'auto') {
            // Transition timer mode to break automatically
            setMode('short');
        }
    }

    btnManualLog.addEventListener('click', () => openLogModal({ is_auto: false }));
    btnCloseModal.addEventListener('click', closeLogModal);
    btnCancelModal.addEventListener('click', closeLogModal);

    // Form submission
    logForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const payload = {
            task_name: modalTaskName.value.trim(),
            category: modalCategory.value,
            duration_minutes: parseInt(modalDuration.value),
            notes: modalNotes.value.trim(),
            timestamp: new Date().toISOString() // Server records in local context
        };

        try {
            const response = await fetch('/api/logs', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || 'Failed to save log');
            }

            // Successfully saved!
            logModal.classList.add('hidden');
            
            // Fetch fresh logs and stats
            await loadLogs();
            await loadStats();

            // If it was auto-logged, automatically set up the next break mode
            if (modalLogId.value === 'auto') {
                setMode('short');
            }
        } catch (err) {
            alert(`Error saving log: ${err.message}`);
        }
    });

    // ---------------------------------------------------------
    // API Data Integration & Logs Display
    // ---------------------------------------------------------
    async function loadLogs() {
        try {
            const response = await fetch('/api/logs');
            if (!response.ok) throw new Error('Failed to retrieve logs');
            
            state.logs = await response.json();
            renderLogsTable(state.logs);
        } catch (err) {
            console.error('Error fetching logs:', err);
        }
    }

    async function loadStats() {
        try {
            const response = await fetch('/api/stats');
            if (!response.ok) throw new Error('Failed to retrieve stats');
            
            const stats = await response.json();
            
            // Total Hours focused (round to 1 decimal place)
            const hours = (stats.total_minutes / 60).toFixed(1);
            statTotalHours.textContent = hours;
            
            // Sessions Completed
            statSessionsCount.textContent = stats.total_sessions;
            
            // Calculate active daily average (over last 7 days)
            if (stats.daily && stats.daily.length > 0) {
                const totalMins = stats.daily.reduce((sum, d) => sum + d.minutes, 0);
                const avgHours = (totalMins / stats.daily.length / 60).toFixed(1);
                statDailyAvg.textContent = `${avgHours} h/day`;
            } else {
                statDailyAvg.textContent = '0.0 h/day';
            }
        } catch (err) {
            console.error('Error loading stats:', err);
        }
    }

    function renderLogsTable(logsToRender) {
        // Clear current table contents except empty row
        logsTbody.innerHTML = '';

        if (logsToRender.length === 0) {
            const emptyRow = document.createElement('tr');
            emptyRow.className = 'empty-state';
            emptyRow.innerHTML = `
                <td colspan="6">
                    <div class="empty-message">
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                        <p>No work logs match your filter criteria.</p>
                    </div>
                </td>
            `;
            logsTbody.appendChild(emptyRow);
            return;
        }

        logsToRender.forEach(log => {
            const tr = document.createElement('tr');
            
            // Format time cleanly (Local Date and Time)
            const dateObj = new Date(log.timestamp);
            const timeStr = dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            const dateStr = dateObj.toLocaleDateString([], { month: 'short', day: 'numeric' });
            
            // Assign class badge category
            let badgeClass = 'other';
            const cat = log.category.toLowerCase();
            if (cat.includes('dev')) badgeClass = 'dev';
            else if (cat.includes('des')) badgeClass = 'design';
            else if (cat.includes('writ')) badgeClass = 'writing';
            else if (cat.includes('meet')) badgeClass = 'meetings';

            tr.innerHTML = `
                <td class="time-cell">
                    <div>${timeStr}</div>
                    <div style="font-size: 0.72rem; color: var(--text-muted);">${dateStr}</div>
                </td>
                <td style="font-weight: 500;">${escapeHTML(log.task_name)}</td>
                <td><span class="badge ${badgeClass}">${log.category}</span></td>
                <td class="duration-cell">${log.duration_minutes} min</td>
                <td class="notes-cell" title="${escapeHTML(log.notes || '')}">${escapeHTML(log.notes || '—')}</td>
                <td class="actions-col">
                    <button class="delete-row-btn" data-id="${log.id}" title="Delete Log Entry">
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>
                    </button>
                </td>
            `;
            logsTbody.appendChild(tr);
        });

        // Bind delete buttons
        document.querySelectorAll('.delete-row-btn').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                const logId = btn.getAttribute('data-id');
                if (confirm('Are you sure you want to delete this focus log?')) {
                    try {
                        const response = await fetch(`/api/logs/${logId}`, {
                            method: 'DELETE'
                        });
                        if (!response.ok) throw new Error('Deletion failed');

                        // Refresh logs & stats
                        await loadLogs();
                        await loadStats();
                    } catch (err) {
                        alert(`Error deleting log: ${err.message}`);
                    }
                }
            });
        });
    }

    // Helper to prevent script injections
    function escapeHTML(str) {
        if (!str) return '';
        return str
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    // ---------------------------------------------------------
    // Log Filtering System
    // ---------------------------------------------------------
    function applyFilters() {
        const query = searchLogs.value.toLowerCase().trim();
        const selectedCategory = filterCategory.value;

        const filtered = state.logs.filter(log => {
            // Category check
            const matchesCategory = selectedCategory === 'all' || log.category === selectedCategory;

            // Search query check (task_name or notes)
            const taskMatch = log.task_name.toLowerCase().includes(query);
            const notesMatch = log.notes && log.notes.toLowerCase().includes(query);
            const matchesSearch = query === '' || taskMatch || notesMatch;

            return matchesCategory && matchesSearch;
        });

        renderLogsTable(filtered);
    }

    searchLogs.addEventListener('input', applyFilters);
    filterCategory.addEventListener('change', applyFilters);

    // ---------------------------------------------------------
    // Export Data to CSV Module
    // ---------------------------------------------------------
    btnExportCsv.addEventListener('click', () => {
        if (state.logs.length === 0) {
            alert('There are no focus logs available to export.');
            return;
        }

        // CSV Header
        let csvContent = "data:text/csv;charset=utf-8,";
        csvContent += "ID,Timestamp,Activity,Category,Duration (Minutes),Notes\n";

        // Append rows
        state.logs.forEach(log => {
            const row = [
                log.id,
                log.timestamp,
                `"${log.task_name.replace(/"/g, '""')}"`,
                log.category,
                log.duration_minutes,
                `"${(log.notes || '').replace(/"/g, '""')}"`
            ].join(",");
            csvContent += row + "\n";
        });

        // Trigger Client download
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", `focusflow_work_logs_${new Date().toISOString().slice(0,10)}.csv`);
        document.body.appendChild(link); // Required for FF
        
        link.click();
        document.body.removeChild(link);
    });

    // ---------------------------------------------------------
    // App Initialization
    // ---------------------------------------------------------
    async function initApp() {
        await loadLogs();
        await loadStats();
    }

    initApp();
});
