"""Browser QA transport: real ASGI application, isolated DB, no listening socket."""
import asyncio
import base64
import json
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from server.app import create_app


async def dispatch(app, item):
    body = item.get('body', '').encode()
    path, _, query = item['path'].partition('?')
    responses = []
    sent = False
    async def receive():
        nonlocal sent
        if not sent:
            sent = True
            return {'type': 'http.request', 'body': body, 'more_body': False}
        await asyncio.sleep(3600)
    async def send(message):
        responses.append(message)
    scope = {'type': 'http', 'asgi': {'version': '3.0'}, 'http_version': '1.1',
        'method': item.get('method', 'GET'), 'scheme': 'http', 'path': path, 'raw_path': path.encode(),
        'query_string': query.encode(), 'headers': [(b'content-type', b'application/json'), (b'host', b'wind.test')],
        'client': ('127.0.0.1', 1234), 'server': ('wind.test', 80)}
    # Some restricted environments suppress cross-thread socket wakeups used by
    # asyncio. A timer keeps this test loop responsive without opening a port.
    async def pulse():
        while True:
            await asyncio.sleep(0.01)
    ticker = asyncio.create_task(pulse())
    try:
        await asyncio.wait_for(app(scope, receive, send), timeout=20)
    finally:
        ticker.cancel()
    start = next(m for m in responses if m['type'] == 'http.response.start')
    content = b''.join(m.get('body', b'') for m in responses if m['type'] == 'http.response.body')
    return {'id': item['id'], 'status': start['status'], 'headers': [{'name': k.decode(), 'value': v.decode()} for k,v in start['headers']], 'body': base64.b64encode(content).decode()}


with tempfile.TemporaryDirectory(prefix='wind-browser-db-') as directory:
    app = create_app(Path(directory))
    for line in sys.stdin:
        try:
            item = json.loads(line)
            print(json.dumps(asyncio.run(dispatch(app, item))), flush=True)
        except Exception as error:
            print(json.dumps({'id': item.get('id'), 'error': str(error)}), flush=True)
