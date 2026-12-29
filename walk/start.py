#!/usr/bin/env python3
"""Локальный просмотр. Отслеживает сохранение модели, без записи в исходник."""
import argparse
import json
import modules
import subprocess
import tempfile
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parent
PLAN = ROOT.parent / 'plan'
parser = argparse.ArgumentParser()
parser.add_argument('source', nargs='?', type=Path, help='Файл или каталог для локального просмотра и слежения')
parser.add_argument('--scene', default='', help='Имя сцены Blender')
parser.add_argument('--port', type=int, default=8766)
args = parser.parse_args()
source = (args.source or ROOT.parent / 'model').resolve()
published = ROOT / 'apartment.glb'
model = (published.read_bytes(), str(published.stat().st_mtime_ns), published.name)
status = dict(version=model[1], state='ready', name=published.name)


def latest():
    files = source.iterdir() if source.is_dir() else [source]
    models = [f for f in files if f.suffix.lower() in ('.blend','.glb') and f.is_file() and not f.is_symlink()]
    if not models:
        if not args.source and not args.scene:
            return None
        raise FileNotFoundError('В папке нет .blend и .glb')
    f = max(models, key=lambda p: p.stat().st_mtime_ns)
    return f, f.stat().st_mtime_ns, f.stat().st_size


def publish(key):
    global model
    f = key[0]
    status.update(state='export', name=f.name)
    print('Подготовка',f.name,flush=True)
    with tempfile.TemporaryDirectory(dir=ROOT) as tmp:
        path = f
        if f.suffix.lower() == '.blend':
            path = Path(tmp) / 'scene.glb'
            proc = subprocess.run(['blender','--online-mode','--background','--factory-startup',
                '--disable-autoexec',str(f),'--python-exit-code','1','--python',str(ROOT/'export.py'),
                '--',str(path),args.scene],stdout=subprocess.PIPE,stderr=subprocess.STDOUT,timeout=240)
            if proc.returncode:
                raise RuntimeError(proc.stdout.decode(errors='replace')[-1800:])
        data = path.read_bytes()
        if data[:8]!=b'glTF\x02\x00\x00\x00' or int.from_bytes(data[8:12],'little')!=len(data):
            raise ValueError('Нужен целый GLB 2.0')
        if key != latest():
            raise RuntimeError('Файл изменился при экспорте')
        # Локальные изменения не перезаписывают GLB, публикуемый вместе с сайтом.
        model = (data, str(time.time_ns()), f.name)
        status.update(state='ready', version=model[1])
        print('Готово',f.name,len(data),'байт',flush=True)


def watch(last=None):
    while True:
        try:
            key = latest()
            if key and key != last:
                time.sleep(.8)
                if latest() == key:
                    last = key
                    publish(key)
        except Exception as exc:
            if status['state'] != 'error':
                print(exc,flush=True)
            status.update(state='error')
        time.sleep(2)


class Local(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.headers.get('Host') not in {f'127.0.0.1:{args.port}',f'localhost:{args.port}'}:
            return self.send_error(403)
        path = self.path.split('?',1)[0]
        version = None
        if path=='/status':
            body,kind=json.dumps(status).encode(),'application/json'
        elif path=='/walk/apartment.glb':
            body, version, filename = model
            kind = 'model/gltf-binary'
        else:
            if path=='/walk':
                self.send_response(302)
                self.send_header('Location','/walk/')
                self.end_headers()
                return
            if path.startswith('/modules/'):
                # Редакцию изделия можно сменить при работающем сервере.
                assets = modules.products() if path.startswith('/modules/products/') else modules.files
                asset = assets.get(path[9:])
                if not asset:
                    return self.send_error(404)
                root, name = asset.parent, asset.name
            elif path.startswith('/game/'):
                root, name = ROOT.parent/'game', path[6:]
                if '/' not in name or name.split('/')[0] not in {'apartment','core','voxel','ui'}:
                    return self.send_error(404)
            elif path.startswith('/walk/'):
                root, name = ROOT, path[6:] or 'index.html'
                if name not in {'index.html','style.css','project.css','vendor/three.js','app.js',
                                'controls.js','navigation.js','simulation.js','solar.js','light.js',
                                'windows.js','outside.js','overhead.js','home-link.js',
                                'voxel.html'}:
                    return self.send_error(404)
            else:
                root, name = PLAN, path[1:] or 'index.html'
                if name in {'plan/language.js','plan/english.js','plan/language.css','plan/model.js','plan/rooms.js','plan/history/c9f02784018f.js'}:
                    name = name[5:]
            file = (root / name).resolve()
            types = {'.html':'text/html','.css':'text/css','.js':'text/javascript',
                     '.svg':'image/svg+xml','.webp':'image/webp'}
            if path.startswith('/modules/') or name=='products.json':
                types.update({'.json':'application/json','.LICENSE':'text/plain'})
            if not file.is_relative_to(root) or file.suffix not in types or not file.is_file():
                return self.send_error(404)
            try:
                body = file.read_bytes()
            except FileNotFoundError:
                return self.send_error(404)
            kind = types[file.suffix]
        self.send_response(200)
        if version:
            self.send_header('X-Model-Version',version)
            self.send_header('X-Model-Name',quote(filename))
        self.send_header('Content-Type',kind if kind in {'image/webp','model/gltf-binary'} else kind+'; charset=utf-8')
        self.send_header('Content-Length',str(len(body)))
        self.send_header('Cache-Control','no-store')
        self.send_header('Cross-Origin-Resource-Policy','same-origin')
        self.send_header('X-Frame-Options','DENY')
        self.end_headers()
        self.wfile.write(body)
    def log_message(self,*_):
        pass


if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',args.port),Local) as server:
        print(f'http://127.0.0.1:{args.port}/',flush=True)
        # По умолчанию сразу показываем согласованный GLB и следим за следующими сохранениями.
        last = None if args.source or args.scene else latest()
        threading.Thread(target=watch,args=(last,),daemon=True).start()
        server.serve_forever()
