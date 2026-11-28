import base64
import binascii
import csv
import io
import os
import warnings
from pathlib import Path
from urllib.parse import urlparse

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from PIL import Image, UnidentifiedImageError

from server.models import TaskInput, TaskUpdate, EvidenceInput, DefectInput, DefectUpdate
from server.store import Store, now, identifier

ROOT = Path(__file__).resolve().parent.parent
COMPONENTS = {'blade': '叶片', 'tower': '塔筒', 'nacelle': '机舱'}
STATUSES = {'pending': '待复核', 'confirmed': '已确认', 'recheck': '待复检', 'closed': '已关闭', 'dismissed': '已驳回'}


class RequestGuard:
    """Bound request bodies before JSON decoding; reject cross-origin writes."""
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope['type'] != 'http' or scope['method'] not in ('POST', 'PATCH', 'PUT', 'DELETE'):
            return await self.app(scope, receive, send)
        headers = dict(scope.get('headers', []))
        origin = headers.get(b'origin', b'').decode()
        host = headers.get(b'host', b'').decode().split(':')[0]
        if origin and urlparse(origin).hostname not in (host, 'localhost', '127.0.0.1'):
            return await JSONResponse({'detail': '不允许跨站写入'}, status_code=403)(scope, receive, send)
        body = bytearray()
        while True:
            message = await receive()
            if message['type'] == 'http.disconnect':
                return
            body.extend(message.get('body', b''))
            if len(body) > 12 * 1024 * 1024:
                return await JSONResponse({'detail': '上传请求过大，单张图片最大8MB'}, status_code=413)(scope, receive, send)
            if not message.get('more_body', False):
                break
        async def replay():
            return {'type': 'http.request', 'body': bytes(body), 'more_body': False}
        await self.app(scope, replay, send)


def create_app(directory: Path | None = None, demo=True):
    app = FastAPI(title='大别山风机巡检 API', version='0.1.0', docs_url='/api/docs', redoc_url=None, openapi_url='/api/openapi.json')
    app.add_middleware(RequestGuard)
    store = Store(directory or ROOT / 'data', demo)
    app.state.store = store

    def require(kind, record_id, db=None):
        item = store.get(kind, record_id, db)
        if item is None:
            raise HTTPException(404, '记录不存在')
        return item

    def enrich(task, evidence=None):
        evidence = evidence if evidence is not None else store.list('evidence')
        pairs = {(e['turbine_id'], e['component']) for e in evidence if e['task_id'] == task['id']}
        missing = [{'turbine_id': t, 'component': c} for t in task['turbine_ids'] for c in task['components'] if (t, c) not in pairs]
        total = len(task['turbine_ids']) * len(task['components'])
        return {**task, 'coverage': round((total-len(missing))/total*100), 'missing': missing,
                'evidence_count': sum(e['task_id'] == task['id'] for e in evidence)}

    def bootstrap():
        evidence = store.list('evidence')
        return {'turbines': sorted(store.list('turbines'), key=lambda t: t['id']),
                'tasks': [enrich(t, evidence) for t in store.list('tasks')],
                'defects': store.list('defects'), 'evidence': evidence,
                'integrations': {'drone': False, 'ai': False, 'coordinates': False},
                'site': {'name': '大别山风电场', 'count': 25, 'terrain': '山地',
                         'notice': '示意机位，无真实坐标；演示记录不代表现场检测结果'}}

    @app.get('/api/health')
    def health():
        return {'status': 'ok', 'service': 'wind-inspection', 'version': '0.1.0'}

    app.get('/api/bootstrap')(bootstrap)

    @app.post('/api/tasks', status_code=201)
    def create_task(value: TaskInput):
        if any(store.get('turbines', t) is None for t in value.turbine_ids):
            raise HTTPException(400, '存在未知风机编号')
        stamp = now()
        task = {**value.model_dump(mode='json'), 'id': identifier('TASK'), 'status': 'planned',
                'source': 'manual', 'created_at': stamp, 'updated_at': stamp, 'uninspected_reason': ''}
        store.put('tasks', task)
        return enrich(task)

    @app.patch('/api/tasks/{task_id}')
    def update_task(task_id: str, value: TaskUpdate):
        with store.connection() as db:
            db.execute('BEGIN IMMEDIATE')
            task = require('tasks', task_id, db)
            allowed = {'planned': ['collecting', 'cancelled'], 'collecting': ['review', 'cancelled'], 'review': ['completed', 'collecting', 'cancelled']}
            if value.status not in allowed.get(task['status'], []):
                raise HTTPException(409, '任务状态不允许此操作')
            task_view = enrich(task, store.list('evidence', db))
            if value.status == 'completed' and task_view['missing'] and not value.uninspected_reason:
                raise HTTPException(409, '仍有未检部位，请补充影像或填写未检原因')
            task.update(status=value.status, updated_at=now(), uninspected_reason=value.uninspected_reason)
            store.put('tasks', task, db)
        return enrich(task)

    @app.post('/api/evidence', status_code=201)
    def upload(value: EvidenceInput):
        task = require('tasks', value.task_id)
        if value.turbine_id not in task['turbine_ids'] or value.component not in task['components']:
            raise HTTPException(400, '影像对象不在任务检测范围内')
        if task['status'] in ('completed', 'cancelled'):
            raise HTTPException(409, '已结束任务不能追加影像，请新建复检任务')
        try:
            content = base64.b64decode(value.data_base64, validate=True)
            if not content or len(content) > 8 * 1024 * 1024:
                raise ValueError('图片体积超限')
            with warnings.catch_warnings():
                warnings.simplefilter('error', Image.DecompressionBombWarning)
                with Image.open(io.BytesIO(content)) as img:
                    fmt, width, height = img.format, img.width, img.height
                    if fmt not in ('JPEG', 'PNG', 'WEBP') or width * height > 40_000_000:
                        raise ValueError('不支持的图片格式或像素尺寸')
                    img.verify()
                # verify() checks headers/checksums but does not fully decode JPEG pixels.
                with Image.open(io.BytesIO(content)) as decoded:
                    decoded.load()
        except (ValueError, binascii.Error, OSError, UnidentifiedImageError, Image.DecompressionBombError, Image.DecompressionBombWarning):
            raise HTTPException(400, '请上传有效的JPEG、PNG或WebP图片，最大8MB、4000万像素')
        mime = {'JPEG': 'image/jpeg', 'PNG': 'image/png', 'WEBP': 'image/webp'}[fmt]
        eid = identifier('IMG')
        item = {'id': eid, 'task_id': value.task_id, 'turbine_id': value.turbine_id,
                'component': value.component, 'filename': value.filename, 'url': '/api/media/'+eid,
                'width': width, 'height': height, 'size': len(content), 'created_at': now(), 'source': 'manual'}
        with store.connection() as db:
            db.execute('BEGIN IMMEDIATE')
            current = require('tasks', value.task_id, db)
            if current['status'] in ('completed', 'cancelled'):
                raise HTTPException(409, '任务已结束，本次影像未保存，请创建复检任务')
            db.execute('INSERT INTO images VALUES (?, ?, ?)', (eid, mime, content))
            store.put('evidence', item, db)
        return item

    @app.get('/api/media/{evidence_id}')
    def image(evidence_id: str):
        with store.connection() as db:
            row = db.execute('SELECT mime, content FROM images WHERE id=?', (evidence_id,)).fetchone()
        if not row:
            raise HTTPException(404, '影像不存在')
        return Response(row[1], media_type=row[0], headers={'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, max-age=3600'})

    @app.post('/api/defects', status_code=201)
    def create_defect(value: DefectInput):
        evidence = require('evidence', value.evidence_id)
        stamp = now()
        item = {**value.model_dump(), 'id': identifier('DEF'), 'turbine_id': evidence['turbine_id'],
                'component': evidence['component'], 'status': 'pending', 'source': 'manual',
                'created_at': stamp, 'updated_at': stamp,
                'history': [{'status': 'pending', 'note': '人工登记疑似问题，等待复核', 'at': stamp}]}
        return store.put('defects', item)

    @app.patch('/api/defects/{defect_id}')
    def update_defect(defect_id: str, value: DefectUpdate):
        with store.connection() as db:
            db.execute('BEGIN IMMEDIATE')
            defect = require('defects', defect_id, db)
            allowed = {'pending': ['confirmed', 'dismissed'], 'confirmed': ['recheck'], 'recheck': ['closed', 'confirmed']}
            if value.status not in allowed.get(defect['status'], []):
                raise HTTPException(409, '请按复核、处置、复检的顺序操作')
            if value.status == 'closed':
                evidence = store.get('evidence', value.evidence_id, db) if value.evidence_id else None
                if not evidence or evidence['turbine_id'] != defect['turbine_id'] or evidence['component'] != defect['component'] or evidence['id'] == defect['evidence_id'] or evidence['created_at'] < defect['updated_at']:
                    raise HTTPException(400, '关闭前请上传该部件的新增复检影像，并填写复检结论')
            stamp = now()
            defect.update(status=value.status, updated_at=stamp)
            defect['history'].append({'status': value.status, 'note': value.note, 'at': stamp, 'evidence_id': value.evidence_id})
            store.put('defects', defect, db)
        return defect

    @app.get('/api/report')
    def report():
        data = bootstrap()
        return {**data, 'generated_at': now(), 'notice': '包含演示记录时须单独辨识；影像覆盖仅表示部件有上传记录，不表示全部表面已检合格。无影像部位为未检。'}

    @app.get('/api/report.csv')
    def csv_report():
        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow(['风机编号', '部件', '问题', '位置', '等级', '状态', '数据来源', '原始证据', '登记时间'])
        for d in store.list('defects'):
            values = [d['turbine_id'], COMPONENTS[d['component']], d['title'], d['location'],
                {'high':'高','medium':'中','low':'低'}[d['severity']], STATUSES[d['status']],
                '演示数据' if d['source'] == 'demo' else '人工登记', d['evidence_id'] or '无实拍证据', d['created_at']]
            writer.writerow(["'"+v if isinstance(v, str) and v.startswith(('=', '+', '-', '@', '\t', '\r')) else v for v in values])
        return Response('\ufeff'+output.getvalue(), media_type='text/csv; charset=utf-8',
                        headers={'Content-Disposition': 'attachment; filename="wind-defects.csv"'})

    assets = ROOT / 'dist' / 'assets'
    if assets.is_dir():
        app.mount('/assets', StaticFiles(directory=assets), name='assets')

    @app.get('/')
    def index():
        path = ROOT / 'dist' / 'index.html'
        if path.exists():
            return FileResponse(path)
        return JSONResponse({'message': '请先执行 npm run build，开发模式访问 Vite 端口5173'})

    return app


# Factory avoids touching the default database when tests import this module.
def production_app():
    return create_app(Path(os.getenv('WIND_DATA_DIR', str(ROOT / 'data'))), demo=os.getenv('WIND_DEMO', '1') == '1')
