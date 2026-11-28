"""SQLite repository. Each mutation is committed before it is returned to the UI."""
import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4


def now():
    return datetime.now(timezone.utc).isoformat()


def identifier(prefix):
    return prefix + '-' + uuid4().hex[:12]


class Store:
    def __init__(self, directory: Path, demo: bool):
        directory.mkdir(parents=True, exist_ok=True)
        self.path = directory / 'inspection.sqlite3'
        with self.connection() as db:
            db.execute('PRAGMA journal_mode=WAL')
            db.execute('CREATE TABLE IF NOT EXISTS records (id TEXT PRIMARY KEY, kind TEXT NOT NULL, payload TEXT NOT NULL)')
            db.execute('CREATE TABLE IF NOT EXISTS images (id TEXT PRIMARY KEY, mime TEXT NOT NULL, content BLOB NOT NULL)')
            db.execute('CREATE INDEX IF NOT EXISTS records_kind ON records(kind)')
            if not db.execute("SELECT 1 FROM records WHERE kind='turbines' LIMIT 1").fetchone():
                for n in range(1, 26):
                    self.put('turbines', {'id': f'F{n:02}', 'name': f'{n:02}号风机',
                        'latitude': None, 'longitude': None, 'model': None,
                        'hub_height': None, 'source': 'configured'}, db)
                if demo:
                    self.seed(db)

    @contextmanager
    def connection(self):
        db = sqlite3.connect(self.path, timeout=15)
        try:
            with db:
                yield db
        finally:
            db.close()

    def put(self, kind, value, db=None):
        if db is None:
            with self.connection() as connection:
                return self.put(kind, value, connection)
        db.execute('INSERT INTO records VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload',
                   (value['id'], kind, json.dumps(value, ensure_ascii=False)))
        return value

    def get(self, kind, record_id, db=None):
        if db is None:
            with self.connection() as connection:
                return self.get(kind, record_id, connection)
        row = db.execute('SELECT payload FROM records WHERE kind=? AND id=?', (kind, record_id)).fetchone()
        return json.loads(row[0]) if row else None

    def list(self, kind, db=None):
        if db is None:
            with self.connection() as connection:
                return self.list(kind, connection)
        return [json.loads(row[0]) for row in db.execute('SELECT payload FROM records WHERE kind=? ORDER BY rowid DESC', (kind,))]

    def seed(self, db):
        stamp = now()
        tasks = [
            ('DEMO-T01', '北侧机组叶片专项巡检', ['F01','F02','F03','F04','F05'], ['blade'], 'review'),
            ('DEMO-T02', '机舱与塔筒外观检查', ['F06','F07','F08','F09'], ['tower','nacelle'], 'planned'),
            ('DEMO-T03', '南侧机组全部件精检', ['F16','F17','F18','F19','F20'], ['blade','tower','nacelle'], 'planned')]
        for tid, name, turbines, components, status in tasks:
            self.put('tasks', {'id': tid, 'name': name, 'turbine_ids': turbines, 'components': components,
                'status': status, 'scheduled_at': '2026-10-22T09:00', 'operator': '演示巡检组',
                'notes': '仅用于展示工作流，未执行真实飞行', 'source': 'demo',
                'created_at': stamp, 'updated_at': stamp, 'uninspected_reason': ''}, db)
        rows = [
            ('F03','blade','叶片前缘疑似侵蚀','A叶片 · 中段 · 前缘','high','pending'),
            ('F08','tower','塔筒涂层局部剥落','塔筒外壁 · 中段 · 东侧','medium','confirmed'),
            ('F17','nacelle','机舱接缝油污痕迹','机舱右侧 · 后部接缝','medium','pending'),
            ('F05','blade','叶片表面涂层异常','B叶片 · 叶尖区域','low','recheck')]
        for i, (turbine, component, title, location, severity, status) in enumerate(rows):
            self.put('defects', {'id': f'DEMO-D{i+1:02}', 'turbine_id': turbine, 'component': component,
                'title': title, 'location': location, 'severity': severity, 'status': status,
                'description': '示例问题，用于演示复核流程，不代表风场实际设备状态。',
                'evidence_id': None, 'source': 'demo', 'created_at': stamp, 'updated_at': stamp,
                'history': [{'status': status, 'note': '初始化演示记录', 'at': stamp}]}, db)
