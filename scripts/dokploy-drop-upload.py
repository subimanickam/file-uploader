import json
import os
import urllib.request
import uuid

boundary = "----DokployBoundary" + uuid.uuid4().hex
zip_path = r"D:\file-uploader-dokploy.zip"
app_id = "WcIQHUq8aDt2LA5P41_FL"
key = os.environ["DOKPLOY_API_KEY"]

with open(zip_path, "rb") as handle:
    zip_bytes = handle.read()

parts = []
parts.append(f"--{boundary}\r\n".encode())
parts.append(b'Content-Disposition: form-data; name="applicationId"\r\n\r\n')
parts.append(app_id.encode() + b"\r\n")
parts.append(f"--{boundary}\r\n".encode())
parts.append(
    b'Content-Disposition: form-data; name="zip"; filename="file-uploader.zip"\r\n'
)
parts.append(b"Content-Type: application/zip\r\n\r\n")
parts.append(zip_bytes)
parts.append(b"\r\n")
parts.append(f"--{boundary}--\r\n".encode())
body = b"".join(parts)

request = urllib.request.Request(
    "https://dokploy.imran.codes/api/application.dropDeployment",
    data=body,
    method="POST",
    headers={
        "x-api-key": key,
        "Content-Type": f"multipart/form-data; boundary={boundary}",
        "Accept": "application/json",
    },
)

try:
    with urllib.request.urlopen(request, timeout=180) as response:
        payload = response.read().decode("utf-8", "replace")
        print("HTTP", response.status)
        print(payload[:2000])
except urllib.error.HTTPError as error:
    payload = error.read().decode("utf-8", "replace")
    print("HTTP", error.code)
    print(payload[:4000])
