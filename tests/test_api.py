import asyncio
import base64
import io
import json
import tempfile
import unittest
from unittest.mock import patch
from pathlib import Path
from PIL import Image
from server.app import create_app


async def request(app, method, path, body=None):
    payload = json.dumps(body).encode() if body is not None else b''
    messages = []
    sent = False
    async def receive():
        nonlocal sent
        if not sent:
            sent = True
            return {'type': 'http.request', 'body': payload, 'more_body': False}
        await asyncio.sleep(3600)
    async def send(message):
        messages.append(message)
    scope = {'type': 'http', 'asgi': {'version': '3.0'}, 'http_version': '1.1',
             'method': method, 'scheme': 'http', 'path': path.split('?')[0],
             'raw_path': path.split('?')[0].encode(), 'query_string': path.partition('?')[2].encode(),
             'headers': [(b'content-type', b'application/json'), (b'host', b'localhost')],
             'client': ('127.0.0.1', 1234), 'server': ('localhost', 8000)}
    async def pulse():
        while True:
            await asyncio.sleep(0.01)
    ticker = asyncio.create_task(pulse())
    try:
        await asyncio.wait_for(app(scope, receive, send), timeout=20)
    finally:
        ticker.cancel()
    status = next(m['status'] for m in messages if m['type'] == 'http.response.start')
    raw = b''.join(m.get('body', b'') for m in messages if m['type'] == 'http.response.body')
    try:
        value = json.loads(raw)
    except (ValueError, UnicodeDecodeError):
        value = raw
    return status, value


class ApiTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.app = create_app(Path(self.tmp.name), demo=True)

    def tearDown(self):
        self.tmp.cleanup()

    def call(self, method, path, body=None):
        return asyncio.run(request(self.app, method, path, body))

    def task(self):
        status, item = self.call('POST', '/api/tasks', {
            'name': 'F01专项检查', 'turbine_ids': ['F01'], 'components': ['blade'],
            'scheduled_at': '2026-10-22T09:00', 'operator': '测试员', 'notes': ''})
        self.assertEqual(status, 201, item)
        return item

    def evidence(self, task):
        out = io.BytesIO()
        Image.new('RGB', (12, 12), 'white').save(out, 'PNG')
        status, item = self.call('POST', '/api/evidence', {
            'task_id': task['id'], 'turbine_id': 'F01', 'component': 'blade',
            'filename': 'blade.png', 'data_base64': base64.b64encode(out.getvalue()).decode()})
        self.assertEqual(status, 201, item)
        return item

    def test_initial_data_has_25_unknown_coordinates_and_explicit_demo(self):
        status, data = self.call('GET', '/api/bootstrap')
        self.assertEqual(status, 200)
        self.assertEqual(len(data['turbines']), 25)
        self.assertTrue(all(t['latitude'] is None for t in data['turbines']))
        self.assertFalse(data['integrations']['drone'])
        self.assertFalse(data['integrations']['ai'])
        self.assertTrue(all(d['source'] == 'demo' for d in data['defects']))

    def test_create_task_survives_restart(self):
        task = self.task()
        self.app = create_app(Path(self.tmp.name), demo=True)
        _, data = self.call('GET', '/api/bootstrap')
        self.assertIn(task['id'], [t['id'] for t in data['tasks']])
        self.assertEqual(task['status'], 'planned')

    def test_reject_unknown_turbine_and_duplicate_targets(self):
        for ids in [['F99'], ['F01', 'F01']]:
            status, _ = self.call('POST', '/api/tasks', {
                'name': '无效任务', 'turbine_ids': ids, 'components': ['blade'],
                'scheduled_at': '2026-10-22T09:00', 'operator': '测试员'})
            self.assertIn(status, [400, 422])

    def test_task_cannot_complete_without_evidence_or_missing_reason(self):
        task = self.task()
        self.assertEqual(self.call('PATCH', '/api/tasks/'+task['id'], {'status': 'completed'})[0], 409)
        self.assertEqual(self.call('PATCH', '/api/tasks/'+task['id'], {'status': 'collecting'})[0], 200)
        self.assertEqual(self.call('PATCH', '/api/tasks/'+task['id'], {'status': 'review'})[0], 200)
        self.assertEqual(self.call('PATCH', '/api/tasks/'+task['id'], {'status': 'completed'})[0], 409)
        status, result = self.call('PATCH', '/api/tasks/'+task['id'], {
            'status': 'completed', 'uninspected_reason': '现场风速超出作业条件，叶片未检'})
        self.assertEqual(status, 200)
        self.assertEqual(result['coverage'], 0)

    def test_upload_validates_image_and_task_scope(self):
        task = self.task()
        body = {'task_id': task['id'], 'turbine_id': 'F01', 'component': 'blade',
                'filename': 'fake.png', 'data_base64': base64.b64encode(b'not an image').decode()}
        self.assertEqual(self.call('POST', '/api/evidence', body)[0], 400)
        evidence = self.evidence(task)
        self.assertEqual(self.call('GET', evidence['url'])[0], 200)
        body['turbine_id'] = 'F02'
        self.assertEqual(self.call('POST', '/api/evidence', body)[0], 400)

    def test_defect_lifecycle_requires_review_and_new_reinspection_evidence(self):
        task = self.task()
        evidence = self.evidence(task)
        status, defect = self.call('POST', '/api/defects', {
            'evidence_id': evidence['id'], 'title': '叶片表面疑似裂纹',
            'location': 'A叶片中段迎风面', 'severity': 'high', 'description': '待复核'})
        self.assertEqual(status, 201)
        url = '/api/defects/'+defect['id']
        self.assertEqual(self.call('PATCH', url, {'status': 'closed', 'note': '跳过复核'})[0], 409)
        self.assertEqual(self.call('PATCH', url, {'status': 'confirmed', 'note': '人工复核确认'})[0], 200)
        self.assertEqual(self.call('PATCH', url, {'status': 'recheck', 'note': '已安排维修并提交复检'})[0], 200)
        self.assertEqual(self.call('PATCH', url, {'status': 'closed', 'note': '复检通过'})[0], 400)
        self.assertEqual(self.call('PATCH', url, {'status': 'closed', 'note': '复检通过', 'evidence_id': evidence['id']})[0], 400)
        new_evidence = self.evidence(task)
        status, result = self.call('PATCH', url, {'status': 'closed', 'note': '复检通过', 'evidence_id': new_evidence['id']})
        self.assertEqual(status, 200, result)
        self.assertEqual(len(result['history']), 4)

    def test_report_has_source_and_uninspected_coverage(self):
        status, result = self.call('GET', '/api/report')
        self.assertEqual(status, 200)
        self.assertIn('演示', result['notice'])
        self.assertEqual(len(result['turbines']), 25)
        status, csv = self.call('GET', '/api/report.csv')
        self.assertEqual(status, 200)
        self.assertIn('数据来源', csv.decode('utf-8-sig'))

    def test_reject_truncated_jpeg_even_when_header_is_readable(self):
        task = self.task()
        out = io.BytesIO()
        Image.new('RGB', (30, 30), 'white').save(out, 'JPEG')
        content = out.getvalue()[:-2]
        status, _ = self.call('POST', '/api/evidence', {
            'task_id': task['id'], 'turbine_id': 'F01', 'component': 'blade',
            'filename': 'truncated.jpg', 'data_base64': base64.b64encode(content).decode()})
        self.assertEqual(status, 400)

    def test_task_cancelled_during_image_validation_cannot_receive_upload(self):
        task = self.task()
        out = io.BytesIO()
        Image.new('RGB', (12, 12), 'white').save(out, 'PNG')
        original_open = Image.open
        def image_open(*args, **kwargs):
            image = original_open(*args, **kwargs)
            task['status'] = 'cancelled'
            self.app.state.store.put('tasks', task)
            return image
        with patch('server.app.Image.open', side_effect=image_open):
            status, _ = self.call('POST', '/api/evidence', {
                'task_id': task['id'], 'turbine_id': 'F01', 'component': 'blade',
                'filename': 'cancelled.png', 'data_base64': base64.b64encode(out.getvalue()).decode()})
        self.assertEqual(status, 409)
        self.assertEqual(self.app.state.store.list('evidence'), [])

    def test_clean_mode_has_no_demo_findings(self):
        with tempfile.TemporaryDirectory() as d:
            app = create_app(Path(d), demo=False)
            _, data = asyncio.run(request(app, 'GET', '/api/bootstrap'))
            self.assertEqual(len(data['turbines']), 25)
            self.assertEqual(data['defects'], [])
            self.assertEqual(data['tasks'], [])


if __name__ == '__main__':
    unittest.main()
