import os
import zipfile

root = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
out = r"D:\file-uploader-dokploy.zip"
skip_dirs = {
    ".git",
    "node_modules",
    "dist",
    "release",
    "playwright-report",
    "test-results",
    "electron",
    "scripts",
}
allowed = set("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_./-")

if os.path.exists(out):
    os.remove(out)

with zipfile.ZipFile(out, "w", compression=zipfile.ZIP_DEFLATED) as z:
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if d not in skip_dirs and not d.startswith(".")]
        for name in filenames:
            if name.startswith(".env"):
                continue
            full = os.path.join(dirpath, name)
            rel = os.path.relpath(full, root).replace("\\", "/")
            if any(c not in allowed for c in rel):
                print("SKIP", rel)
                continue
            z.write(full, rel)

names = zipfile.ZipFile(out).namelist()
print("bytes", os.path.getsize(out))
print("entries", len(names))
print("has src", any(n.startswith("src/") for n in names))
print("has dockerfile", "Dockerfile" in names)
