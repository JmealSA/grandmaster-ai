"""Build a source-only ZIP, excluding games, caches, executables and environments."""

from zipfile import ZipFile, ZIP_DEFLATED
from pathlib import Path

root = Path(__file__).resolve().parents[1]
dest = root.parent / "Grandmaster-AI.zip"
files = [
    root / path
    for path in [
        "README.md",
        "AGENTS.md",
        "LICENSE",
        "launch.py",
        "setup-macos.command",
        "launch-macos.command",
        "setup-windows.ps1",
        "launch-windows.ps1",
        "requirements.txt",
        "package.json",
        "package-lock.json",
        "tsconfig.json",
        "vite.config.ts",
        "index.html",
        ".gitignore",
        ".prettierrc",
    ]
]
for folder in ["docs", "public", "server", "scripts", "src", "tests"]:
    files.extend(
        p
        for p in sorted((root / folder).glob("*"))
        if p.is_file()
        and p.suffix
        in {".txt", ".md", ".webp", ".svg", ".py", ".tsx", ".ts", ".mjs", ".css"}
    )
with ZipFile(dest, "w", ZIP_DEFLATED) as z:
    for f in files:
        z.write(f, "grandmaster-ai/" + str(f.relative_to(root)))
with ZipFile(dest) as z:
    assert not z.testzip()
    assert len(files) == len(z.namelist())
    assert b"Grandmaster AI" in z.read("grandmaster-ai/README.md")
    print(dest, len(files), "files", dest.stat().st_size, "bytes")
