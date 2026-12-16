import json
import os
import urllib.error
import urllib.request

src = json.load(
    open(r"C:\Users\Subitcha SM\AppData\Local\Temp\dokploy-ssh.json", encoding="utf-8")
)
body = json.dumps(
    {
        "name": "file-uploader-github",
        "description": "Read-only deploy key for subimanickam/file-uploader",
        "privateKey": src["privateKey"],
        "publicKey": src["publicKey"],
        "organizationId": "aJld2lm0bjh2vDtEwhfkC",
    }
).encode()
request = urllib.request.Request(
    "https://dokploy.imran.codes/api/sshKey.create",
    data=body,
    method="POST",
    headers={
        "content-type": "application/json",
        "x-api-key": os.environ["DOKPLOY_API_KEY"],
    },
)
try:
    with urllib.request.urlopen(request, timeout=40) as response:
        raw = response.read().decode("utf-8", "replace")
        print("HTTP", response.status)
        print("LEN", len(raw))
        print(raw[:500])
except urllib.error.HTTPError as error:
    raw = error.read().decode("utf-8", "replace")
    print("HTTP", error.code)
    print(raw[:2000])
