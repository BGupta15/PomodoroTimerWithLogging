from flask import Flask, render_template, request, jsonify
import database

app = Flask(__name__, template_folder='templates', static_folder='static')

# Initialize database
database.init_db()

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/logs', methods=['GET'])
def get_logs():
    try:
        logs = database.get_logs()
        return jsonify(logs), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/logs', methods=['POST'])
def add_log():
    try:
        data = request.get_json()
        if not data:
            return jsonify({'error': 'No data provided'}), 400
        
        task_name = data.get('task_name')
        category = data.get('category')
        duration_minutes = data.get('duration_minutes')
        notes = data.get('notes', '')
        timestamp = data.get('timestamp') # Optional: client-provided local timestamp
        
        if not task_name or not category or duration_minutes is None:
            return jsonify({'error': 'Missing required fields (task_name, category, duration_minutes)'}), 400
            
        try:
            duration_minutes = int(duration_minutes)
        except ValueError:
            return jsonify({'error': 'duration_minutes must be an integer'}), 400
            
        database.add_log(task_name, category, duration_minutes, notes, timestamp)
        return jsonify({'message': 'Log added successfully'}), 201
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/logs/<int:log_id>', methods=['DELETE'])
def delete_log(log_id):
    try:
        database.delete_log(log_id)
        return jsonify({'message': f'Log {log_id} deleted successfully'}), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/stats', methods=['GET'])
def get_stats():
    try:
        stats = database.get_stats()
        return jsonify(stats), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    # Running locally on port 5000
    app.run(debug=True, port=5000)
