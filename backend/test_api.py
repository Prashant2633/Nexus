import urllib.request

req = urllib.request.Request(
    'http://localhost:8000/api/session/start',
    data=b'{"url":"about:blank"}',
    headers={'Content-Type': 'application/json'},
    method='POST'
)
try:
    r = urllib.request.urlopen(req)
    print(r.read())
except urllib.error.HTTPError as e:
    print("Status:", e.code)
    print("Body:", e.read().decode())
except Exception as e:
    import traceback
    traceback.print_exc()