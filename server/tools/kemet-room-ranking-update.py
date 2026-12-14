#!/usr/bin/env python3
import os
import subprocess
from pathlib import Path
from shutil import copy2

base = Path("/opt/kemet/repo/server/pb_hooks")
route_path = base / "pk.pb.js"
board_path = base / "pklib.js"
route_new = 'routerAdd("GET", "/api/kemet/support/board", (e) => {\n  const query = e.request.url.query()\n  const room = String(query.get("room") || "").trim()\n  if (room) {\n    const lib = require(`${__hooks}/lib.js`)\n    const vl = require(`${__hooks}/voicelib.js`)\n    const record = vl.readRoom(e.app, room).rec\n    if ((vl.isBanned(record, e.auth.id) && !vl.isStaff(e.app, e.auth.id, record)) ||\n        !vl.canEnter(e.app, e.auth.id, record)) lib.forbid("مش مسموح تشوف ترتيب الغرفة دي")\n  }\n  return e.json(200, require(`${__hooks}/pklib.js`).board(e.app, query.get("period"), room))\n}, $apis.requireAuth("users"))'
board_new = 'function board(app, period, room) {\n  const cairo = new Date(Date.now() + 7200000)\n  const today = Date.UTC(cairo.getUTCFullYear(), cairo.getUTCMonth(), cairo.getUTCDate()) - 7200000\n  const start = period === "all" ? "" : iso(period === "day" ? today : weekStart())\n  const q = (col, name) => {\n    const rows = arrayOf(new DynamicModel({ uid: "", name: "", n: 0 }))\n    const since = start ? " AND created >= {:start}" : ""\n    const inRoom = room ? " AND room = {:room}" : ""\n    const query = app.db().newQuery("SELECT [[" + col + "]] AS uid, MAX(" + name + ") AS name, SUM(price) AS n FROM gifts WHERE [[" + col + "]] != \'\'" + since + inRoom + " GROUP BY [[" + col + "]] ORDER BY n DESC, uid ASC LIMIT 10")\n    if (room || start) query.bind({ ...(room ? { room } : {}), ...(start ? { start } : {}) })\n    query.all(rows)\n    return rows.map((r) => ({ uid: r.uid, name: r.name, n: r.n }))\n  }\n  return { ...(room ? { room } : {}), givers: q("from", "fromName"), takers: q("to", "toName") }\n}'

route_old = 'routerAdd("GET", "/api/kemet/support/board", (e) => e.json(200, require(`${__hooks}/pklib.js`).board(e.app, e.request.url.query().get("period"))), $apis.requireAuth("users"))'
before_route = route_path.read_text()
before_board = board_path.read_text()

if route_new not in before_route and before_route.count(route_old) != 1:
    raise SystemExit("ROUTE VERSION DIFFERS")
after_route = before_route.replace(route_old, route_new, 1)
after_board = before_board
if board_new not in before_board:
    signature = "function board(app, period) {"
    if before_board.count(signature) != 1:
        raise SystemExit("BOARD VERSION DIFFERS")
    start = before_board.index(signature)
    end = before_board.index("\n}", start) + 2
    old = before_board[start:end]
    if 'FROM gifts' not in old or 'takers:' not in old:
        raise SystemExit("BOARD VERSION DIFFERS")
    after_board = before_board[:start] + board_new + before_board[end:]

# Stage both verified edits before replacing the active files.
staged = []
for path, before, after in [(board_path, before_board, after_board), (route_path, before_route, after_route)]:
    if before == after:
        continue
    backup = path.with_suffix(path.suffix + ".room-ranking-backup")
    pending = path.with_suffix(path.suffix + ".room-ranking-pending")
    if not backup.exists():
        copy2(path, backup)
    copy2(path, pending)
    mode = path.stat()
    os.chown(pending, mode.st_uid, mode.st_gid)
    pending.write_text(after)
    staged.append((pending, path))
for pending, path in staged:
    pending.replace(path)
subprocess.run(["systemctl", "is-active", "--quiet", "kemet"], check=True)
print("ROOM RANKING ENABLED")
