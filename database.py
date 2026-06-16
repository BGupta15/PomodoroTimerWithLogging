import sqlite3
import os
from datetime import datetime

DATABASE_PATH = os.path.join(os.path.dirname(__file__), 'pomodoro.db')

def get_db_connection():
    conn = sqlite3.connect(DATABASE_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS work_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            timestamp TEXT NOT NULL,
            task_name TEXT NOT NULL,
            category TEXT NOT NULL,
            duration_minutes INTEGER NOT NULL,
            notes TEXT
        )
    ''')
    conn.commit()
    conn.close()

def add_log(task_name, category, duration_minutes, notes=None, timestamp=None):
    if not timestamp:
        timestamp = datetime.now().isoformat()
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('''
        INSERT INTO work_logs (timestamp, task_name, category, duration_minutes, notes)
        VALUES (?, ?, ?, ?, ?)
    ''', (timestamp, task_name, category, duration_minutes, notes))
    conn.commit()
    conn.close()

def get_logs():
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM work_logs ORDER BY timestamp DESC')
    rows = cursor.fetchall()
    logs = []
    for row in rows:
        logs.append({
            'id': row['id'],
            'timestamp': row['timestamp'],
            'task_name': row['task_name'],
            'category': row['category'],
            'duration_minutes': row['duration_minutes'],
            'notes': row['notes']
        })
    conn.close()
    return logs

def delete_log(log_id):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('DELETE FROM work_logs WHERE id = ?', (log_id,))
    conn.commit()
    conn.close()

def get_stats():
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Total minutes and session count
    cursor.execute('SELECT SUM(duration_minutes) as total_minutes, COUNT(*) as total_sessions FROM work_logs')
    summary = cursor.fetchone()
    total_minutes = summary['total_minutes'] or 0
    total_sessions = summary['total_sessions'] or 0
    
    # Category breakdown
    cursor.execute('SELECT category, SUM(duration_minutes) as minutes, COUNT(*) as sessions FROM work_logs GROUP BY category')
    category_rows = cursor.fetchall()
    categories = []
    for row in category_rows:
        categories.append({
            'category': row['category'],
            'minutes': row['minutes'],
            'sessions': row['sessions']
        })
        
    # Daily history (last 7 days of activity)
    cursor.execute('''
        SELECT DATE(timestamp) as log_date, SUM(duration_minutes) as minutes, COUNT(*) as sessions
        FROM work_logs 
        GROUP BY log_date 
        ORDER BY log_date DESC 
        LIMIT 7
    ''')
    daily_rows = cursor.fetchall()
    daily = []
    for row in daily_rows:
        daily.append({
            'date': row['log_date'],
            'minutes': row['minutes'],
            'sessions': row['sessions']
        })
        
    conn.close()
    return {
        'total_minutes': total_minutes,
        'total_sessions': total_sessions,
        'categories': categories,
        'daily': daily
    }
