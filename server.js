#!/usr/bin/env python3
"""
Servidor HTTP simples para servir a aplicação CRUD Airtable
"""

import http.server
import socketserver
import os
import json
import urllib.parse
from pathlib import Path

PORT = 5000
DIRECTORY = Path(__file__).parent

class CustomHTTPRequestHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(DIRECTORY), **kwargs)
    
    def do_GET(self):
        # Verificar se é uma requisição para a API key
        if self.path == '/api/airtable-key':
            self.send_api_key()
        else:
            # Servir arquivos estáticos normalmente
            super().do_GET()
    
    def send_api_key(self):
        """Endpoint para fornecer a API key do Airtable"""
        try:
            api_key = os.environ.get('AIRTABLE_API_KEY')
            if api_key and api_key != 'SIMULATED_API_KEY':
                response_data = {
                    'apiKey': api_key,
                    'hasKey': True
                }
            else:
                response_data = {
                    'apiKey': 'SIMULATED_API_KEY',
                    'hasKey': False
                }
            
            # Enviar resposta JSON
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.end_headers()
            
            response_json = json.dumps(response_data)
            self.wfile.write(response_json.encode())
            
        except Exception as e:
            self.send_error(500, f"Erro interno: {str(e)}")
    
    def end_headers(self):
        # Adicionar headers para evitar cache
        self.send_header('Cache-Control', 'no-cache, no-store, must-revalidate')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        super().end_headers()
    
    def log_message(self, format, *args):
        # Log personalizado
        print(f"[SERVER] {format % args}")

def main():
    port = PORT
    max_attempts = 5
    
    for attempt in range(max_attempts):
        try:
            print(f"🚀 Iniciando servidor na porta {port}")
            print(f"📁 Servindo arquivos de: {DIRECTORY}")
            print(f"🌐 Acesse: http://localhost:{port}")
            print("Press Ctrl+C to stop the server")
            
            with socketserver.TCPServer(("0.0.0.0", port), CustomHTTPRequestHandler) as httpd:
                httpd.serve_forever()
                break
        except OSError as e:
            if e.errno == 98 and attempt < max_attempts - 1:  # Address already in use
                port += 1
                print(f"⚠️ Porta {port-1} ocupada, tentando porta {port}")
                continue
            else:
                print(f"❌ Erro no servidor: {e}")
                break
        except KeyboardInterrupt:
            print("\n🛑 Servidor interrompido")
            break
        except Exception as e:
            print(f"❌ Erro no servidor: {e}")
            break

if __name__ == "__main__":
    main()