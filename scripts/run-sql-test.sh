#!/usr/bin/env bash
# 在 amas-staging 上把「迁移（可选）+ 测试 SQL」放进一个事务跑完即 rollback，不留数据。
# 用法：scripts/run-sql-test.sh <test.sql> [先套用的迁移.sql]
set -euo pipefail
TEST=$1; MIG=${2:-}
T=$(cat ~/.config/amas/supabase-token)
BODY=$(python3 - "$TEST" "$MIG" <<'PY'
import json,sys
mig=open(sys.argv[2]).read() if sys.argv[2] else ''
print(json.dumps({"query":"begin;\n"+mig+"\n"+open(sys.argv[1]).read()+"\n"}))
PY
)
OUT=$(curl -s -X POST "https://api.supabase.com/v1/projects/sdrwyebizfdwldlfjyim/database/query" -H "Authorization: Bearer $T" -H "Content-Type: application/json" --data "$BODY")
# 事务没有 commit，连接结束即回滚；再确认一遍
python3 -c '
import json,sys
d=json.loads(sys.argv[1])
if isinstance(d,dict): print("ERROR",d); sys.exit(2)
f=0
for r in d:
  print(("  PASS  " if r["ok"] else "  FAIL  ")+r["name"]+("" if r["ok"] else "  ← "+str(r["detail"])))
  f+=0 if r["ok"] else 1
print(f"\nSQL: {len(d)-f} PASS / {f} FAIL"); sys.exit(1 if f else 0)' "$OUT"
