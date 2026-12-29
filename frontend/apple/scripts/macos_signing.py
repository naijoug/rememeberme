"""Apple signing for the personal Mac distribution. Sparkle credentials are separate."""
from dataclasses import dataclass, field
import json
import os
from pathlib import Path
import plistlib
import re
import subprocess
import tempfile


@dataclass(frozen=True)
class Signing:
    identity: str = field(repr=False)
    team: str = field(repr=False)
    profile: str = field(repr=False)


def load_signing(notarize=False):
    # The shared file uses shell assignments. Ignore inherited signing variables
    # and do not fall back to another account if an explicit override is missing.
    path = Path(os.environ.get("APPLE_RELEASE_CONFIG") or "~/.config/naijoug/apple-release.env").expanduser()
    if not path.is_file():
        raise ValueError("Missing Apple release config. Set APPLE_RELEASE_CONFIG or ~/.config/naijoug/apple-release.env")
    result = subprocess.run(
        ["/bin/bash", "-ec", r'''source "$1" >/dev/null
printf '%s\0%s\0%s' "$DEVELOPER_ID_APPLICATION" "$DEVELOPMENT_TEAM" "$NOTARY_PROFILE"''', "config", path.resolve()],
        env={"HOME": str(Path.home()), "PATH": "/usr/bin:/bin"}, capture_output=True, text=True)
    if result.returncode:
        raise ValueError("Could not read Apple release config")
    signing = Signing(*result.stdout.split("\0"))
    if not re.fullmatch(r"[A-Z0-9]{10}", signing.team) or not (
        signing.identity.startswith("Developer ID Application: ") and signing.identity.endswith(f" ({signing.team})")
    ):
        raise ValueError("Configure a Developer ID Application identity and matching team")
    if notarize and not signing.profile.strip():
        raise ValueError("Notarization requires NOTARY_PROFILE in the Apple release config")
    identities = subprocess.check_output(["security", "find-identity", "-v", "-p", "codesigning"], text=True)
    if identities.count(f'"{signing.identity}"') != 1:
        raise ValueError("Expected one matching, valid Developer ID Application identity in Keychain")
    return signing


def sign(target, signing, preserve_entitlements=False):
    options = ["--preserve-metadata=entitlements"] if preserve_entitlements else []
    result = subprocess.run(["codesign", "--force", "--sign", signing.identity, "--timestamp",
                             "--options", "runtime", *options, target], capture_output=True)
    if result.returncode:
        raise RuntimeError(f"Signing {target.name} failed. Check Keychain access and Apple timestamp connectivity")


def components(app):
    framework = app / "Contents/Frameworks/Sparkle.framework"
    version = framework / "Versions/B"
    return [version / "XPCServices/Installer.xpc", version / "XPCServices/Downloader.xpc",
            version / "Autoupdate", version / "Updater.app", framework, app]


def verify_app(app, signing, notarized=False):
    subprocess.run(["codesign", "--verify", "--deep", "--strict", app], check=True)
    for target in components(app):
        details = subprocess.run(["codesign", "-dv", "--verbose=4", target],
                                 check=True, text=True, capture_output=True).stderr.splitlines()
        if (f"Authority={signing.identity}" not in details or f"TeamIdentifier={signing.team}" not in details
                or not any(line.startswith("Timestamp=") for line in details)
                or not any("flags=" in line and "runtime" in line for line in details)):
            raise ValueError(f"Unexpected signing identity, timestamp or runtime for {target.name}")
    # Do not silently migrate the distribution's existing user Application Support store.
    data = subprocess.check_output(["codesign", "-d", "--entitlements", "-", "--xml", app], stderr=subprocess.DEVNULL)
    entitlements = plistlib.loads(data) if data else {}
    if entitlements.get("com.apple.security.app-sandbox") or entitlements.get("com.apple.security.get-task-allow"):
        raise ValueError("Unexpected sandbox or debugger entitlement in distributed application")
    if notarized:
        subprocess.run(["xcrun", "stapler", "validate", app], check=True)
        subprocess.run(["spctl", "--assess", "--type", "execute", app], check=True)


def notarize_app(app, signing, output, verify_submission):
    def notary(*args):
        result = subprocess.run(["xcrun", "notarytool", *args, "--keychain-profile", signing.profile,
                                 "--output-format", "json"], text=True, capture_output=True)
        if result.returncode:
            raise RuntimeError(f"notarytool {args[0]} failed. Check Keychain profile and submission status")
        return json.loads(result.stdout)

    with tempfile.TemporaryDirectory(dir=output) as temp:
        submission = Path(temp) / "submit.zip"
        subprocess.run(["ditto", "-c", "-k", "--keepParent", app, submission], check=True)
        verify_submission(submission)
        job = notary("submit", submission, "--no-wait")["id"]
    (output / "notary-id.txt").write_text(job + "\n")
    if notary("wait", job, "--timeout", "30m")["status"] != "Accepted":
        raise ValueError("Notarization not accepted. See notary-id.txt for the submission ID")
    subprocess.run(["xcrun", "stapler", "staple", app], check=True)
