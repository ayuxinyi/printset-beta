from pathlib import Path
import re

root = Path(__file__).resolve().parents[1]
page = root / "app" / "index.html"
text = page.read_text(encoding="utf-8")
checks = {
    "doctype": text.lower().startswith("<!doctype html>"),
    "title": bool(re.search(r"<title>[^<]+</title>", text, re.I)),
    "viewport": 'name="viewport"' in text,
    "csp": 'Content-Security-Policy' in text,
    "privacy_copy": "Images and filenames" in text,
    "zip_export": "generateAsync" in text and "Download bundle" in text,
    "local_limits": "150 MB" in text and "20 MB" in text,
    "language_switch": 'id="lang"' in text and "localize()" in text,
    "file_input": 'type="file"' in text and 'accept=".jpg,.jpeg,.png"' in text,
    "manifest": "manifest.webmanifest" in text,
    "service_worker_registration": "serviceWorker.register" in text,
    "privacy_page": (root / "privacy.html").exists(),
    "no_external_runtime": "https://" not in text.split("<script", 1)[0],
}
failed = [name for name, passed in checks.items() if not passed]
print(f"Printset build checks: {sum(checks.values())}/{len(checks)} passed")
for name, passed in checks.items():
    print(f"  {'PASS' if passed else 'FAIL'} {name}")
if failed:
    raise SystemExit("failed checks: " + ", ".join(failed))
