# FocusFlow | Premium Pomodoro Focus Timer & Work Logger

A formal, professional-grade desktop-responsive web application that combines an elegant Pomodoro focus timer with a persistent work logging database. Built using **Python Flask** for the backend (with SQLite storage) and **vanilla HTML5, CSS3, and JavaScript** for a lightweight, performant, and premium client experience.

## Features

1. **Focus Timer**:
   - Customizable focus periods (25m Focus, 5m Short Break, 15m Long Break).
   - Animated SVG circular progress ring matching the timer state.
   - Page title countdown (`(24:45) Focus | FocusFlow`) for background tab visibility.
   - Elegant, offline-capable sound notification synthesized locally via **Web Audio API** (avoiding external asset dependencies).
   - Desktop system notifications support.

2. **Work Logging & Analytics**:
   - **Auto-Prompting**: When a work session successfully finishes, the user is prompted with an elegant modal to log what they accomplished.
   - **Categorization**: Group tasks by category (Development, Design, Writing, Meetings, Other) for better reporting.
   - **Dashboard Stats**: Real-time tracking of *Total Time Focused (hours)*, *Sessions Completed*, and *Daily Productive Stream (hours/day)*.
   - **Filter & Search**: Real-time keypress filter for activities and category picker.
   - **Data Export**: Export productivity logs into a standard format `.csv` sheet with a single click.

---

## Directory Structure

```text
pomodoro_app/
├── app.py                 # Flask server and API endpoints
├── database.py            # SQLite table initialization and data helpers
├── pomodoro.db            # SQLite database file (created automatically on startup)
├── templates/
│   └── index.html         # Main dashboard layout
└── static/
    ├── css/
    │   └── style.css      # Custom design tokens, dark theme, and grid system
    └── js/
        └── app.js         # Timer core, Web Audio synthesizer, database connection
```

---

## Getting Started

### Prerequisites
Make sure you have Python 3 installed.

### 1. Install Dependencies
You only need to install `Flask` as SQLite is built into Python's standard library. Run the following command in your terminal:
```bash
pip install Flask
```

### 2. Start the Server
Navigate to the project directory and start the Flask development server:
```bash
cd pomodoro_app
python app.py
```

### 3. Open the App
Open your browser and navigate to:
```text
http://127.0.0.1:5000
```
