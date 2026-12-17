from datetime import datetime
from pathlib import Path
import os
import re
from zoneinfo import ZoneInfo

version = datetime.now(ZoneInfo("Asia/Seoul")).strftime("%Y%m%d%H%M%S")
version += f"-{os.environ['GITHUB_RUN_ID']}-{os.environ['GITHUB_RUN_ATTEMPT']}"
index = Path("index.html")
content, replacements = re.subn(
    r"js/main\.js\?v=[^\"']+",
    f"js/main.js?v={version}",
    index.read_text(encoding="utf-8"),
    count=1,
)
if replacements != 1:
    raise SystemExit("Could not find the main.js version in index.html")
index.write_text(content, encoding="utf-8")
print(f"Using JavaScript cache version: {version}")
