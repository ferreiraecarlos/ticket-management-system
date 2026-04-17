"""
Ticket Management System - Local Backend API
Provides a dependency-free HTTP Server interacting with SQLite3 to persist tickets.
Serves static files under `/` and handles REST logic under `/api/`.
"""
import http.server
import socketserver
import sqlite3
import json
import urllib.parse
import datetime
import logging
import hashlib
import secrets

logging.basicConfig(filename='server.log', level=logging.ERROR, format='%(asctime)s [%(levelname)s] - %(name)s - %(message)s')

PORT = 8000
try:
    with open('config.json', 'r') as f:
        conf = json.load(f)
        if 'port' in conf:
            PORT = int(conf['port'])
except Exception:
    pass

DB_FILE = "database.db"

def hash_password(password):
    if not password: return ""
    salt = secrets.token_hex(16)
    pwd_hash = hashlib.pbkdf2_hmac('sha256', password.encode('utf-8'), salt.encode('utf-8'), 100000)
    return f"{salt}${pwd_hash.hex()}"

def verify_password(password, stored_hash):
    if not stored_hash or not password: return False
    if '$' not in stored_hash:
        return password == stored_hash
    salt, hash_hex = stored_hash.split('$', 1)
    pwd_hash = hashlib.pbkdf2_hmac('sha256', password.encode('utf-8'), salt.encode('utf-8'), 100000)
    return pwd_hash.hex() == hash_hex

def get_db_connection():
    conn = sqlite3.connect(DB_FILE)
    conn.execute("PRAGMA journal_mode=WAL")
    return conn

def init_db():
    conn = get_db_connection()
    c = conn.cursor()
    c.execute('''CREATE TABLE IF NOT EXISTS users
                 (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT UNIQUE, name TEXT, password TEXT, role TEXT)''')
    c.execute('''CREATE TABLE IF NOT EXISTS tickets
                 (id TEXT PRIMARY KEY, cliente TEXT, cnpj TEXT, telefone TEXT, email TEXT, solicitacao TEXT, 
                  orcamento TEXT, status TEXT, tecnico TEXT, createdAt TEXT, closedAt TEXT, deleted INTEGER DEFAULT 0)''')
    c.execute('''CREATE TABLE IF NOT EXISTS logs
                 (id INTEGER PRIMARY KEY AUTOINCREMENT, ticket_id TEXT, date TEXT, text TEXT, type TEXT)''')
                 
    c.execute('''CREATE TABLE IF NOT EXISTS audit_logs
                 (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT, action TEXT, target_id TEXT, date TEXT)''')
                 
    c.execute('''CREATE TABLE IF NOT EXISTS clients
                 (id INTEGER PRIMARY KEY AUTOINCREMENT, empresa TEXT, contato TEXT, cnpj TEXT, telefone TEXT, whatsapp TEXT, email TEXT, observacoes TEXT)''')
    c.execute('''CREATE TABLE IF NOT EXISTS sessions
                 (token TEXT PRIMARY KEY, user_id INTEGER, expiresAt TEXT)''')
                 
    try:
        c.execute("ALTER TABLE users ADD COLUMN telefone TEXT")
    except sqlite3.OperationalError:
        pass
        
    try:
        c.execute("ALTER TABLE tickets ADD COLUMN category TEXT")
        c.execute("ALTER TABLE tickets ADD COLUMN is_paid INTEGER DEFAULT 0")
    except sqlite3.OperationalError:
        pass

    try:
        c.execute("ALTER TABLE tickets ADD COLUMN anexo TEXT")
    except sqlite3.OperationalError:
        pass

    c.execute("SELECT * FROM users WHERE username='admin'")
    if not c.fetchone():
        c.execute("INSERT INTO users (username, name, password, role) VALUES (?, ?, ?, ?)", 
                  ('admin', 'Administrador', hash_password('Admin@123*'), 'admin'))
    
    c.execute("SELECT id, password FROM users")
    users = c.fetchall()
    for u in users:
        if u[1] and '$' not in u[1]:
            c.execute("UPDATE users SET password=? WHERE id=?", (hash_password(u[1]), u[0]))
    
    conn.commit()
    conn.close()

class APIHandler(http.server.SimpleHTTPRequestHandler):
    
    def get_user_from_session(self):
        token = self.headers.get('X-Session-ID')
        if not token: return None
        conn = get_db_connection()
        conn.row_factory = sqlite3.Row
        c = conn.cursor()
        try:
            c.execute("SELECT user_id, expiresAt FROM sessions WHERE token=?", (token,))
            row = c.fetchone()
            if row:
                expires = datetime.datetime.fromisoformat(row['expiresAt'])
                if datetime.datetime.now() > expires:
                    c.execute("DELETE FROM sessions WHERE token=?", (token,))
                    conn.commit()
                    return None
                new_expires = (datetime.datetime.now() + datetime.timedelta(minutes=15)).isoformat()
                c.execute("UPDATE sessions SET expiresAt=? WHERE token=?", (new_expires, token))
                c.execute("SELECT id, username, name, role FROM users WHERE id=?", (row['user_id'],))
                u = c.fetchone()
                conn.commit()
                if u:
                    return dict(u)
        except Exception as e:
            logging.error(f"Session Error: {e}", exc_info=True)
        finally:
            conn.close()
        return None

    def send_json(self, data, status=200):
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self.end_headers()
        self.wfile.write(json.dumps(data).encode('utf-8'))
        
    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        
        if path.startswith('/api/'):
            user = self.get_user_from_session() if path not in ['/api/login', '/api/recover'] else True
            if not user:
                return self.send_json({"error": "Unauthorized"}, 401)
                
            conn = get_db_connection()
            conn.row_factory = sqlite3.Row
            c = conn.cursor()
            
            try:
                if path == '/api/me':
                    self.send_json({"success": True, "user": user})
                    
                elif path == '/api/tickets':
                    c.execute("SELECT * FROM tickets")
                    tickets = [dict(row) for row in c.fetchall()]
                    
                    for t in tickets:
                        c.execute("SELECT * FROM logs WHERE ticket_id=? ORDER BY id ASC", (t['id'],))
                        t['logs'] = [dict(row) for row in c.fetchall()]
                        t['deleted'] = bool(t['deleted'])
                        t['is_paid'] = bool(t.get('is_paid', 0))
                    self.send_json(tickets)
                
                elif path == '/api/audit':
                    c.execute("SELECT id, username, action, target_id, date FROM audit_logs ORDER BY id DESC")
                    logs = [dict(row) for row in c.fetchall()]
                    self.send_json(logs)
                
                elif path == '/api/technicians':
                    c.execute("SELECT id, username, name, role, telefone FROM users WHERE role='tech'")
                    techs = [{"id": row['id'], "email": row['username'], "nome": row['name'], "telefone": row['telefone'] or ""} for row in c.fetchall()]
                    self.send_json(techs)
                    
                elif path == '/api/clients':
                    c.execute("SELECT * FROM clients")
                    clients = [dict(row) for row in c.fetchall()]
                    self.send_json(clients)
                    
                elif path == '/api/export':
                    export_data = {}
                    
                    c.execute("SELECT * FROM tickets")
                    tickets = [dict(row) for row in c.fetchall()]
                    for t in tickets:
                        c.execute("SELECT * FROM logs WHERE ticket_id=?", (t['id'],))
                        t['logs'] = [dict(row) for row in c.fetchall()]
                    export_data['tickets'] = tickets
                    
                    c.execute("SELECT * FROM users")
                    export_data['users'] = [dict(row) for row in c.fetchall()]
                    
                    c.execute("SELECT * FROM clients")
                    export_data['clients'] = [dict(row) for row in c.fetchall()]
                    
                    c.execute("SELECT * FROM audit_logs")
                    export_data['audit_logs'] = [dict(row) for row in c.fetchall()]
                    
                    self.send_json(export_data)
                    
                else:
                    self.send_json({"error": "Not Found"}, 404)
            except Exception as e:
                logging.error(f"Error GET: {str(e)}", exc_info=True)
                self.send_json({"error": "Internal Server Error"}, 500)
            finally:
                conn.close()
        else:
            if path == '/':
                self.path = '/index.html'
            super().do_GET()

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        
        if path.startswith('/api/'):
            user = self.get_user_from_session() if path not in ['/api/login', '/api/recover', '/api/import'] else True
            if not user:
                return self.send_json({"error": "Unauthorized"}, 401)
                
            content_length = int(self.headers.get('Content-Length', 0))
            body = self.rfile.read(content_length).decode('utf-8') if content_length > 0 else "{}"
            try:
                data = json.loads(body)
            except json.JSONDecodeError:
                data = {}
            
            conn = get_db_connection()
            conn.row_factory = sqlite3.Row
            c = conn.cursor()
            try:
                if path == '/api/login':
                    username = data.get('username')
                    password = data.get('password')
                    c.execute("SELECT id, username, name, role, password FROM users WHERE username=?", (username,))
                    user_row = c.fetchone()
                    if user_row and verify_password(password, user_row['password']):
                        token = secrets.token_hex(32)
                        expires = (datetime.datetime.now() + datetime.timedelta(minutes=15)).isoformat()
                        c.execute("INSERT INTO sessions (token, user_id, expiresAt) VALUES (?, ?, ?)", (token, user_row['id'], expires))
                        conn.commit()
                        self.send_json({"success": True, "token": token, "user": {"id": user_row['id'], "username": user_row['username'], "name": user_row['name'], "role": user_row['role']}})
                    else:
                        self.send_json({"success": False, "error": "Credenciais inválidas"}, 401)
                        
                elif path == '/api/recover':
                    username = data.get('username')
                    new_password = data.get('new_password')
                    c.execute("SELECT id FROM users WHERE username=?", (username,))
                    if c.fetchone():
                        c.execute("UPDATE users SET password=? WHERE username=?", (hash_password(new_password), username))
                        conn.commit()
                        self.send_json({"success": True})
                    else:
                        self.send_json({"success": False, "error": "Usuário/E-mail não encontrado na base de dados."}, 404)
                
                elif path == '/api/audit':
                    username_audit = user['username'] if isinstance(user, dict) else 'unknown'
                    action = data.get('action', 'Visualizou')
                    target_id = data.get('target_id', '')
                    date_iso = datetime.datetime.now().isoformat()
                    c.execute("INSERT INTO audit_logs (username, action, target_id, date) VALUES (?, ?, ?, ?)",
                              (username_audit, action, target_id, date_iso))
                    conn.commit()
                    self.send_json({"success": True})
                
                elif path == '/api/tickets':
                    t = data
                    username_audit = user['username'] if isinstance(user, dict) else 'unknown'
                    c.execute("""INSERT INTO tickets 
                                 (id, cliente, cnpj, telefone, email, solicitacao, orcamento, status, tecnico, createdAt, closedAt, deleted, category, is_paid, anexo) 
                                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""", 
                                 (t['id'], t.get('cliente',''), t.get('cnpj',''), t.get('telefone',''), t.get('email',''),
                                  t.get('solicitacao',''), t.get('orcamento',''), t.get('status','Em Aberto'), t.get('tecnico',''),
                                  t.get('createdAt',''), t.get('closedAt',None), 0, t.get('category', ''), 1 if t.get('is_paid') else 0, t.get('anexo', '')))
                    
                    date_iso = datetime.datetime.now().isoformat()
                    c.execute("INSERT INTO audit_logs (username, action, target_id, date) VALUES (?, ?, ?, ?)",
                              (username_audit, 'Criou Ticket', t['id'], date_iso))
                              
                    if 'logs' in t:
                        for log in t['logs']:
                            c.execute("INSERT INTO logs (ticket_id, date, text, type) VALUES (?, ?, ?, ?)",
                                      (t['id'], log['date'], log['text'], log['type']))
                    conn.commit()
                    self.send_json({"success": True})
                
                elif path == '/api/technicians':
                    username_tech = data.get('email')
                    telefone = data.get('telefone', '')
                    role = data.get('role', 'tech')
                    c.execute("INSERT INTO users (username, name, password, role, telefone) VALUES (?, ?, ?, ?, ?)",
                              (username_tech, data.get('nome'), hash_password(data.get('senha')), role, telefone))
                    new_id = c.lastrowid
                    conn.commit()
                    self.send_json({"success": True, "id": new_id})
                    
                elif path == '/api/config':
                    new_port = data.get('port')
                    conf = {}
                    try:
                        with open('config.json', 'r') as f:
                            conf = json.load(f)
                    except Exception:
                        pass
                    conf['port'] = int(new_port)
                    with open('config.json', 'w') as f:
                        json.dump(conf, f)
                    self.send_json({"success": True})

                elif path == '/api/clients':
                    empresa = data.get('empresa', '')
                    contato = data.get('contato', '')
                    cnpj = data.get('cnpj', '')
                    telefone = data.get('telefone', '')
                    whatsapp = data.get('whatsapp', '')
                    email = data.get('email', '')
                    observacoes = data.get('observacoes', '')
                    username_audit = user['username'] if isinstance(user, dict) else 'unknown'
                    
                    if not empresa:
                        self.send_json({"error": "Campo empresa é obrigatório."}, 400)
                        return
                    
                    c.execute('''INSERT INTO clients (empresa, contato, cnpj, telefone, whatsapp, email, observacoes) 
                                 VALUES (?, ?, ?, ?, ?, ?, ?)''', (empresa, contato, cnpj, telefone, whatsapp, email, observacoes))
                    new_id = c.lastrowid
                    date_iso = datetime.datetime.now().isoformat()
                    c.execute("INSERT INTO audit_logs (username, action, target_id, date) VALUES (?, ?, ?, ?)", (username_audit, 'Criou Cliente', f'Cliente_{new_id}', date_iso))
                    conn.commit()
                    self.send_json({"success": True, "id": new_id})

                elif path == '/api/import':
                    payload = data
                    
                    c.execute("DELETE FROM tickets")
                    c.execute("DELETE FROM logs")
                    
                    if isinstance(payload, dict):
                        c.execute("DELETE FROM users WHERE username != 'admin'") 
                        c.execute("DELETE FROM clients")
                        c.execute("DELETE FROM audit_logs")
                        
                        tickets_list = payload.get('tickets', [])
                        users_list = payload.get('users', [])
                        clients_list = payload.get('clients', [])
                        audit_list = payload.get('audit_logs', [])
                    else:
                        tickets_list = payload
                        users_list = []
                        clients_list = []
                        audit_list = []

                    for t in tickets_list:
                         c.execute("""INSERT INTO tickets 
                                 (id, cliente, cnpj, telefone, email, solicitacao, orcamento, status, tecnico, createdAt, closedAt, deleted, category, is_paid) 
                                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""", 
                                 (t.get('id'), t.get('cliente',''), t.get('cnpj',''), t.get('telefone',''), t.get('email',''),
                                  t.get('solicitacao',''), t.get('orcamento',''), t.get('status','Em Aberto'), t.get('tecnico',''),
                                  t.get('createdAt',''), t.get('closedAt',None), t.get('deleted', 0), t.get('category', ''), 1 if t.get('is_paid') else 0))
                         if 'logs' in t:
                             for log in t['logs']:
                                 c.execute("INSERT INTO logs (ticket_id, date, text, type) VALUES (?, ?, ?, ?)",
                                           (t.get('id'), log.get('date'), log.get('text'), log.get('type')))
                    
                    for u in users_list:
                        if u.get('username') == 'admin': continue
                        c.execute("INSERT INTO users (username, name, password, role, telefone) VALUES (?, ?, ?, ?, ?)",
                                  (u.get('username'), u.get('name'), u.get('password'), u.get('role'), u.get('telefone')))
                                  
                    for cl in clients_list:
                        c.execute('''INSERT INTO clients (empresa, contato, cnpj, telefone, whatsapp, email, observacoes) 
                                     VALUES (?, ?, ?, ?, ?, ?, ?)''', 
                                  (cl.get('empresa'), cl.get('contato'), cl.get('cnpj'), cl.get('telefone'), cl.get('whatsapp'), cl.get('email'), cl.get('observacoes')))
                                  
                    for al in audit_list:
                        c.execute("INSERT INTO audit_logs (username, action, target_id, date) VALUES (?, ?, ?, ?)",
                                  (al.get('username'), al.get('action'), al.get('target_id'), al.get('date')))
                                  
                    conn.commit()
                    self.send_json({"success": True})

                else:
                    self.send_json({"error": "Not Found"}, 404)
            except sqlite3.IntegrityError:
                self.send_json({"error": "Usuário/email já cadastrado ou erro de integridade."}, 400)
            except Exception as e:
                logging.error(f"Error POST: {str(e)}", exc_info=True)
                self.send_json({"error": "Internal Server Error"}, 500)
            finally:
                conn.close()
        else:
            self.send_json({"error": "Method not allowed"}, 405)

    def do_PUT(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        
        user = self.get_user_from_session()
        if not user:
            return self.send_json({"error": "Unauthorized"}, 401)
            
        if path.startswith('/api/tickets/'):
            ticket_id = path.split('/')[-1]
            content_length = int(self.headers.get('Content-Length', 0))
            body = self.rfile.read(content_length).decode('utf-8') if content_length > 0 else "{}"
            data = json.loads(body)
            
            conn = get_db_connection()
            c = conn.cursor()
            try:
                username_audit = user['username'] if isinstance(user, dict) else 'unknown'
                updates = []
                params = []
                for k in ['status', 'tecnico', 'closedAt', 'deleted', 'category', 'is_paid', 'anexo']:
                    if k in data:
                        updates.append(f"{k}=?")
                        val = data[k]
                        if k == 'is_paid': val = 1 if val else 0
                        params.append(val)
                
                if updates:
                    params.append(ticket_id)
                    c.execute(f"UPDATE tickets SET {', '.join(updates)} WHERE id=?", params)
                    
                    date_iso = datetime.datetime.now().isoformat()
                    action = 'Excluiu Ticket' if data.get('deleted') == 1 else 'Editou Ticket'
                    if 'status' in data: action = f"Alterou Status ({data['status']})"
                    
                    c.execute("INSERT INTO audit_logs (username, action, target_id, date) VALUES (?, ?, ?, ?)",
                              (username_audit, action, ticket_id, date_iso))
                
                if 'newLogs' in data:
                    for log in data['newLogs']:
                        c.execute("INSERT INTO logs (ticket_id, date, text, type) VALUES (?, ?, ?, ?)",
                                  (ticket_id, log['date'], log['text'], log['type']))
                conn.commit()
                self.send_json({"success": True})
            except Exception as e:
                logging.error(f"Error PUT: {str(e)}", exc_info=True)
                self.send_json({"error": "Internal Server Error"}, 500)
            finally:
                conn.close()
                
        elif path.startswith('/api/technicians/'):
            tech_id = path.split('/')[-1]
            content_length = int(self.headers.get('Content-Length', 0))
            body = self.rfile.read(content_length).decode('utf-8') if content_length > 0 else "{}"
            data = json.loads(body)
            
            conn = get_db_connection()
            c = conn.cursor()
            try:
                username_tech = data.get('email')
                name = data.get('nome')
                password = data.get('senha')
                telefone = data.get('telefone', '')
                
                if password:
                    c.execute("UPDATE users SET username=?, name=?, password=?, telefone=? WHERE id=? AND role='tech'",
                              (username_tech, name, hash_password(password), telefone, tech_id))
                else:
                    c.execute("UPDATE users SET username=?, name=?, telefone=? WHERE id=? AND role='tech'",
                              (username_tech, name, telefone, tech_id))
                conn.commit()
                self.send_json({"success": True})
            except Exception as e:
                logging.error(f"Error PUT Tech: {str(e)}", exc_info=True)
                self.send_json({"error": "Internal Server Error"}, 500)
            finally:
                conn.close()
                
        elif path.startswith('/api/clients/'):
            client_id = path.split('/')[-1]
            content_length = int(self.headers.get('Content-Length', 0))
            body = self.rfile.read(content_length).decode('utf-8') if content_length > 0 else "{}"
            data = json.loads(body)
            username_audit = user['username'] if isinstance(user, dict) else 'unknown'
            
            conn = get_db_connection()
            c = conn.cursor()
            try:
                empresa = data.get('empresa')
                contato = data.get('contato')
                cnpj = data.get('cnpj')
                telefone = data.get('telefone')
                whatsapp = data.get('whatsapp')
                email = data.get('email')
                observacoes = data.get('observacoes')
                
                c.execute('''UPDATE clients SET empresa=?, contato=?, cnpj=?, telefone=?, whatsapp=?, email=?, observacoes=? WHERE id=?''',
                          (empresa, contato, cnpj, telefone, whatsapp, email, observacoes, client_id))
                
                date_iso = datetime.datetime.now().isoformat()
                c.execute("INSERT INTO audit_logs (username, action, target_id, date) VALUES (?, ?, ?, ?)", (username_audit, 'Editou Cliente', f'Cliente_{client_id}', date_iso))
                conn.commit()
                self.send_json({"success": True})
            except Exception as e:
                logging.error(f"Error PUT Client: {str(e)}", exc_info=True)
                self.send_json({"error": "Internal Server Error"}, 500)
            finally:
                conn.close()
        else:
            self.send_json({"error": "Method not allowed"}, 405)

    def do_DELETE(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        
        user = self.get_user_from_session()
        if not user:
            return self.send_json({"error": "Unauthorized"}, 401)
            
        conn = get_db_connection()
        c = conn.cursor()
        try:
            if path.startswith('/api/tickets/'):
                parts = path.split('/')
                ticket_id = parts[3]
                
                if len(parts) > 4 and parts[4] == 'hard':
                    c.execute("DELETE FROM tickets WHERE id=?", (ticket_id,))
                    c.execute("DELETE FROM logs WHERE ticket_id=?", (ticket_id,))
                else:
                    c.execute("UPDATE tickets SET deleted=1 WHERE id=?", (ticket_id,))
                    
                conn.commit()
                self.send_json({"success": True})
            
            elif path.startswith('/api/technicians/'):
                tech_id = path.split('/')[-1]
                c.execute("DELETE FROM users WHERE id=? AND role='tech'", (tech_id,))
                conn.commit()
                self.send_json({"success": True})
                
            elif path.startswith('/api/clients/'):
                client_id = path.split('/')[-1]
                username_audit = user['username'] if isinstance(user, dict) else 'unknown'
                c.execute("DELETE FROM clients WHERE id=?", (client_id,))
                date_iso = datetime.datetime.now().isoformat()
                c.execute("INSERT INTO audit_logs (username, action, target_id, date) VALUES (?, ?, ?, ?)", (username_audit, 'Excluiu Cliente', f'Cliente_{client_id}', date_iso))
                conn.commit()
                self.send_json({"success": True})
                
            else:
                self.send_json({"error": "Not Found"}, 404)
        except Exception as e:
            logging.error(f"Error DELETE: {str(e)}", exc_info=True)
            self.send_json({"error": "Internal Server Error"}, 500)
        finally:
            conn.close()

if __name__ == '__main__':
    init_db()
    with socketserver.TCPServer(("", PORT), APIHandler) as httpd:
        print(f"Servidor API e Estático iniciando na porta {PORT}...")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\\nServidor encerrado.")
