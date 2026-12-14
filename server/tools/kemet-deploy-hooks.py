#!/usr/bin/python3
"""Restricted PocketBase release command for the Chat Kemet Actions key."""

import fcntl
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.request

REPO = "kimoamr2027-cloud/chat-kemet"
BRANCH = "pocketbase-releases"
ROOT = Path("/opt/kemet/repo/server/pb_hooks")
HEALTH = "https://158-101-231-239.sslip.io/api/health"
HEX = re.compile(r"[0-9a-f]{64}")
FILENAME = re.compile(r"[A-Za-z0-9][A-Za-z0-9_.-]*\.js")

def read_url(url, limit):
    with urllib.request.urlopen(url, timeout=15) as response:
        data = response.read(limit + 1)
    if len(data) > limit:
        raise ValueError("Release file exceeds the allowed size")
    return data

def health():
    subprocess.run(["/usr/bin/systemctl", "is-active", "--quiet", "kemet"], check=True)
    if json.loads(read_url(HEALTH, 4096)).get("code") != 200:
        raise ValueError("PocketBase health check failed")

def digest(data):
    return hashlib.sha256(data).hexdigest()

def replace(target, data):
    with tempfile.NamedTemporaryFile(dir=ROOT, prefix=".release-", delete=False) as f:
        temp = Path(f.name)
        try:
            f.write(data)
            f.flush()
            shutil.copystat(target, temp)
            original = target.stat()
            os.chown(temp, original.st_uid, original.st_gid)
            temp.replace(target)
        finally:
            temp.unlink(missing_ok=True)

def deploy(sha):
    remote = subprocess.check_output(
        ["/usr/bin/git", "ls-remote", f"https://github.com/{REPO}.git", f"refs/heads/{BRANCH}"],
        timeout=20, text=True,
    ).split()
    if not remote or remote[0] != sha:
        raise ValueError("Commit is not the head of the server release branch")
    prefix = f"https://raw.githubusercontent.com/{REPO}/{sha}/server"
    manifest = json.loads(read_url(f"{prefix}/pocketbase-release.json", 8192))
    files = manifest["hooks"]
    if not isinstance(files, list) or not 1 <= len(files) <= 12:
        raise ValueError("Invalid release manifest")

    changes = {}
    for entry in files:
        name, before, after = entry["name"], entry["before"], entry["after"]
        if not FILENAME.fullmatch(name) or not HEX.fullmatch(before) or not HEX.fullmatch(after):
            raise ValueError("Invalid hook path or checksum")
        target = ROOT / name
        if target in changes or target.is_symlink() or not target.is_file():
            raise ValueError(f"Cannot update {name}")
        old = target.read_bytes()
        if digest(old) == after:
            continue
        if digest(old) != before:
            raise ValueError(f"Production version changed for {name}")
        new = read_url(f"{prefix}/pb_hooks/{name}", 524288)
        if digest(new) != after:
            raise ValueError(f"Checksum mismatch for {name}")
        changes[target] = old, new

    health()
    backup = Path("/var/backups/kemet-hook-releases") / sha
    backup.mkdir(mode=0o700, parents=True, exist_ok=True)
    applied = []
    try:
        for target, (old, new) in changes.items():
            previous = backup / target.name
            if not previous.exists():
                previous.write_bytes(old)
            replace(target, new)
            applied.append(target)
        if applied:
            time.sleep(2)
        health()
    except Exception:
        for target in reversed(applied):
            replace(target, changes[target][0])
        raise
    print(f"POCKETBASE RELEASE VERIFIED {sha} ({len(applied)} updates)")

def main():
    request = sys.stdin.readline(80).strip()
    if request == "check":
        health()
        print("KEMET DEPLOY CONNECTION OK")
    elif re.fullmatch(r"[0-9a-f]{40}", request):
        with open("/run/lock/kemet-hook-release.lock", "w") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX)
            deploy(request)
    else:
        raise ValueError("Unknown deployment request")

try:
    main()
except Exception as error:
    sys.exit(str(error))
