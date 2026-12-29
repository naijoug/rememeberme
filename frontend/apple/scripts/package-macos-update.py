"""Build and sign a universal Developer ID update for the personal macOS channel.

Private signing material remains in Keychain. This script never publishes.
"""
import argparse
import base64
from datetime import datetime, timezone
from email.utils import format_datetime
import hashlib
import json
from pathlib import Path
import plistlib
import re
import shutil
import subprocess
import tempfile
import xml.etree.ElementTree as ET
from zipfile import ZipFile

import macos_signing as apple

ROOT = Path(__file__).resolve().parents[1]
DERIVED = ROOT / ".qa/mac-release"
TOOLS = DERIVED / "SourcePackages/artifacts/sparkle/Sparkle/bin"
REPOSITORY = "naijoug/rememeberme"
KEY_ACCOUNT = "naijoug.rememberme"
FEED_URL = f"https://github.com/{REPOSITORY}/releases/download/macos-stable/appcast.xml"
SPARKLE = "http://www.andymatuschak.org/xml-namespaces/sparkle"
ET.register_namespace("sparkle", SPARKLE)


def run(*args, capture=False):
    return subprocess.run([str(arg) for arg in args], check=True, text=True,
                          stdout=subprocess.PIPE if capture else None).stdout


def read_plist(app):
    with (app / "Contents/Info.plist").open("rb") as stream:
        return plistlib.load(stream)


def validate(info):
    if info.get("CFBundleIdentifier") != "com.rememberme.app.mac" or info.get("SUFeedURL") != FEED_URL:
        raise ValueError("Unexpected application identity or update channel")
    if not re.fullmatch(r"[1-9][0-9]*", info.get("CFBundleVersion", "")):
        raise ValueError("Use a positive, monotonically increasing numeric build number")
    if not re.fullmatch(r"\d+\.\d+\.\d+", info.get("CFBundleShortVersionString", "")):
        raise ValueError("Use a three-part release version")
    if len(base64.b64decode(info.get("SUPublicEDKey", ""), validate=True)) != 32:
        raise ValueError("Missing Ed25519 public key")
    if info.get("SUEnableAutomaticChecks") is not True or info.get("SUAutomaticallyUpdate") is not False:
        raise ValueError("Enable automatic checks and leave automatic downloads opt-in")
    for key in ("SUVerifyUpdateBeforeExtraction", "SURequireSignedFeed"):
        if info.get(key) is not True:
            raise ValueError(f"{key} must remain enabled")
    if info.get("SUSignedFeedFailureExpirationInterval") != 0:
        raise ValueError("Signed feed failures must fail closed")


def make_appcast(info, archive, signature, download_url, notes):
    rss = ET.Element("rss", version="2.0")
    channel = ET.SubElement(rss, "channel")
    ET.SubElement(channel, "title").text = "Remember Me for macOS"
    item = ET.SubElement(channel, "item")
    ET.SubElement(item, "title").text = f"Remember Me {info['CFBundleShortVersionString']}"
    ET.SubElement(item, "pubDate").text = format_datetime(datetime.now(timezone.utc))
    ET.SubElement(item, f"{{{SPARKLE}}}version").text = info["CFBundleVersion"]
    ET.SubElement(item, f"{{{SPARKLE}}}shortVersionString").text = info["CFBundleShortVersionString"]
    ET.SubElement(item, f"{{{SPARKLE}}}minimumSystemVersion").text = info.get("LSMinimumSystemVersion", "14.0")
    ET.SubElement(item, "description").text = notes
    ET.SubElement(item, "enclosure", {
        "url": download_url, "length": str(archive.stat().st_size),
        "type": "application/octet-stream", f"{{{SPARKLE}}}edSignature": signature,
    })
    return ET.ElementTree(rss)


def check_public_bytes(name, data):
    # Retain upstream license attribution, including its copyright contact.
    public_notice = name == "Remember Me.app/Contents/Resources/ThirdPartyNotices.txt"
    payload = name.encode() + b"\n" + data
    if (b"/Users/" in payload or b"/home/" in payload or b"\\Users\\" in payload
            or "/Users/".encode("utf-16le") in payload
            or b"apple-release.env" in payload or b"SQLite format 3\x00" in payload
            or re.search(rb"-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----|gh[pousr]_[\w]{30,}|github_pat_[\w]{55,}", payload)
            or re.search(r"(?i)(?:^|/)(?:\.env(?:\..*)?|[^/]+\.(?:p12|p8|pfx|key|pem|sqlite|sqlite3|mobileprovision))$", name)):
        raise ValueError("Private path, credential or data file in release. Refusing distribution")
    if b"@" in payload and re.search(rb"[\w.+-]@(?:[a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}\b", payload):
        if not public_notice or data != (ROOT / "Apps/macOS/ThirdPartyNotices.txt").read_bytes():
            raise ValueError("Unexpected email address in release")


def check_public_zip(archive):
    with ZipFile(archive) as contents:
        check_public_bytes("ZIP comment", contents.comment)
        for entry in contents.infolist():
            check_public_bytes(entry.filename, contents.read(entry))
            if entry.comment or entry.extra:
                check_public_bytes("ZIP metadata", entry.comment + entry.extra)


def check_public_metadata(output, signing):
    for name in ("release.json", "release-notes.md", "appcast.xml"):
        data = (output / name).read_bytes()
        check_public_bytes(name, data)
        if any(value and value.encode() in data for value in (signing.team, signing.identity, signing.profile)):
            raise ValueError("Unexpected Apple signing details in release metadata")


def verify_archive(archive, info, signing, notarized):
    check_public_zip(archive)
    with tempfile.TemporaryDirectory(prefix="rememberme-update-archive-") as temporary:
        run("ditto", "-x", "-k", archive, temporary)
        extracted = Path(temporary) / "Remember Me.app"
        apple.verify_app(extracted, signing, notarized)
        if read_plist(extracted) != info:
            raise ValueError("Extracted archive metadata differs from the staged app")
        if not (extracted / "Contents/Resources/ThirdPartyNotices.txt").is_file():
            raise ValueError("Missing bundled third-party license notices")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--app", type=Path, help="Use an existing unsigned universal Release build")
    parser.add_argument("--notarize", action="store_true", help="Submit to Apple and staple before creating the update")
    parser.add_argument("--sparkle-tools", type=Path, default=TOOLS, help="Pinned Sparkle distribution bin directory")
    parser.add_argument("--output", type=Path, help="New, empty release directory")
    parser.add_argument("--notes", type=Path)
    args = parser.parse_args()
    signing = apple.load_signing(args.notarize)
    if args.app is None:
        home = Path.home()
        run("xcodebuild", "-quiet", "-project", ROOT / "RememberMe.xcodeproj", "-scheme", "RememberMeMac",
            "-configuration", "Release", "-destination", "generic/platform=macOS", "-derivedDataPath", DERIVED,
            "ARCHS=arm64 x86_64", "ONLY_ACTIVE_ARCH=NO", "CODE_SIGNING_ALLOWED=NO",
            "DEBUG_INFORMATION_FORMAT=dwarf", "GCC_GENERATE_DEBUGGING_SYMBOLS=NO",
            f'OTHER_SWIFT_FLAGS=$(inherited) -file-prefix-map "{home}=." -debug-prefix-map "{home}=."', "build")
        args.app = DERIVED / "Build/Products/Release/RememberMe.app"
    info = read_plist(args.app)
    validate(info)
    public_key = run(args.sparkle_tools / "generate_keys", "--account", KEY_ACCOUNT, "-p", capture=True).strip()
    if public_key != info["SUPublicEDKey"]:
        raise ValueError("The embedded public key does not match the personal Keychain signing key")
    architectures = set(run("lipo", "-archs", args.app / "Contents/MacOS" / info["CFBundleExecutable"], capture=True).split())
    if architectures != {"arm64", "x86_64"}:
        raise ValueError("This release channel requires a universal Apple silicon/Intel app")
    version = info["CFBundleShortVersionString"]
    args.notes = args.notes or ROOT / f"docs/releases/{version}.md"
    notes = args.notes.read_text()
    check_public_bytes("release-notes.md", notes.encode())
    variant = "notarized" if args.notarize else "local"
    args.output = args.output or ROOT / f".output/macos-{version}-{variant}"
    args.output.mkdir(parents=True, exist_ok=False)
    staged = args.output / "stage/Remember Me.app"
    shutil.copytree(args.app, staged, symlinks=True)
    # Keep the existing unsandboxed distribution and user Application Support path.
    info["SUEnableInstallerLauncherService"] = False
    with (staged / "Contents/Info.plist").open("wb") as stream:
        plistlib.dump(info, stream, sort_keys=False)
    for component in apple.components(staged):
        apple.sign(component, signing, preserve_entitlements=component.name == "Downloader.xpc")
    apple.verify_app(staged, signing)
    if args.notarize:
        apple.notarize_app(staged, signing, args.output, check_public_zip)
        apple.verify_app(staged, signing, notarized=True)
    archive = args.output / f"RememberMe-{version}-macOS.zip"
    run("ditto", "-c", "-k", "--sequesterRsrc", "--keepParent", staged, archive)
    verify_archive(archive, info, signing, args.notarize)
    signature = run(args.sparkle_tools / "sign_update", "--account", KEY_ACCOUNT, "-p", archive, capture=True).strip()
    if len(base64.b64decode(signature, validate=True)) != 64:
        raise ValueError("Invalid update signature returned by Sparkle")
    run(args.sparkle_tools / "sign_update", "--account", KEY_ACCOUNT, "--verify", archive, signature)
    appcast = args.output / "appcast.xml"
    url = f"https://github.com/{REPOSITORY}/releases/download/macos-v{version}/{archive.name}"
    make_appcast(info, archive, signature, url, notes).write(appcast, encoding="utf-8", xml_declaration=True)
    run(args.sparkle_tools / "sign_update", "--account", KEY_ACCOUNT, appcast)
    run(args.sparkle_tools / "sign_update", "--account", KEY_ACCOUNT, "--verify", appcast)
    manifest = {"version": version, "build": info["CFBundleVersion"], "repository": REPOSITORY,
                "publicKey": public_key, "feedURL": FEED_URL, "downloadURL": url, "architectures": sorted(architectures),
                "signing": "Developer ID Application", "notarized": args.notarize,
                "files": {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in (archive, appcast)}}
    (args.output / "release.json").write_text(json.dumps(manifest, indent=2) + "\n")
    (args.output / "release-notes.md").write_text(notes)
    check_public_metadata(args.output, signing)
    print(f"Verified {version} ({info['CFBundleVersion']}) [{variant}] in {args.output}")


if __name__ == "__main__":
    main()
