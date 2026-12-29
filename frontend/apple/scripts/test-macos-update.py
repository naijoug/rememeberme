import base64
from importlib.util import module_from_spec, spec_from_file_location
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import Mock, patch
import xml.etree.ElementTree as ET
from zipfile import ZipFile
import macos_signing as apple

spec = spec_from_file_location("mac_package", Path(__file__).with_name("package-macos-update.py"))
package = module_from_spec(spec)
spec.loader.exec_module(package)
spec = spec_from_file_location("mac_publish", Path(__file__).with_name("publish-macos-update.py"))
publish = module_from_spec(spec)
spec.loader.exec_module(publish)


class UpdatePolicyTests(unittest.TestCase):
    def setUp(self):
        self.info = {"CFBundleIdentifier": "com.rememberme.app.mac", "CFBundleVersion": "2",
                     "CFBundleShortVersionString": "0.2.0", "SUFeedURL": package.FEED_URL,
                     "SUPublicEDKey": base64.b64encode(bytes(32)).decode(),
                     "SUEnableAutomaticChecks": True, "SUAutomaticallyUpdate": False,
                     "SURequireSignedFeed": True, "SUVerifyUpdateBeforeExtraction": True,
                     "SUSignedFeedFailureExpirationInterval": 0}

    def test_valid_personal_update_configuration(self):
        package.validate(self.info)

    def test_check_by_default_and_download_by_consent(self):
        for key in ("SUEnableAutomaticChecks", "SUAutomaticallyUpdate"):
            with self.assertRaises(ValueError):
                package.validate({**self.info, key: not self.info[key]})

    def test_other_bundle_or_feed_is_rejected(self):
        for key, value in [("CFBundleIdentifier", "com.other.app"), ("SUFeedURL", "https://example.test/update.xml")]:
            info = {**self.info, key: value}
            with self.assertRaises(ValueError):
                package.validate(info)

    def test_unsigned_or_expiring_feed_policy_is_rejected(self):
        for key, value in [("SURequireSignedFeed", False), ("SUVerifyUpdateBeforeExtraction", False),
                           ("SUSignedFeedFailureExpirationInterval", 1)]:
            with self.assertRaises(ValueError):
                package.validate({**self.info, key: value})

    def test_missing_or_malformed_public_key_is_rejected(self):
        for value in ["", "invalid!", base64.b64encode(bytes(31)).decode()]:
            with self.assertRaises(ValueError):
                package.validate({**self.info, "SUPublicEDKey": value})

    def test_invalid_build_identifiers_are_rejected(self):
        for value in ["0", "-1", "1.2", "deadbeef", "02"]:
            with self.assertRaises(ValueError):
                package.validate({**self.info, "CFBundleVersion": value})

    def test_appcast_keeps_version_size_and_literal_notes(self):
        with tempfile.TemporaryDirectory() as temporary:
            archive = Path(temporary) / "fixture.zip"
            archive.write_bytes(b"fixture")
            notes = "Literal <script> & release note"
            tree = package.make_appcast(self.info, archive, "synthetic-signature", "https://example.test/update.zip", notes)
            item = ET.fromstring(ET.tostring(tree.getroot())).find("channel/item")
            self.assertEqual(item.findtext(f"{{{package.SPARKLE}}}version"), "2")
            self.assertEqual(item.findtext("description"), notes)
            self.assertEqual(item.find("enclosure").get("length"), "7")


class SigningTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.config = self.root / "iCloud fixture.env"
        self.team = "T" * 10
        self.identity = f"Developer ID Application: Fixture ({self.team})"
        self.settings = f'DEVELOPER_ID_APPLICATION="{self.identity}"\nDEVELOPMENT_TEAM={self.team}\n'
        env = patch.dict(os.environ, APPLE_RELEASE_CONFIG=str(self.config),
                         DEVELOPER_ID_APPLICATION=self.identity, DEVELOPMENT_TEAM=self.team,
                         NOTARY_PROFILE="inherited")
        env.start()
        self.addCleanup(env.stop)

    def test_no_fallback_to_inherited_credentials(self):
        with self.assertRaisesRegex(ValueError, "Missing Apple"):
            apple.load_signing()
        for text in ("", self.settings + "DEVELOPMENT_TEAM=wrong\n"):
            self.config.write_text(text)
            with self.assertRaisesRegex(ValueError, "matching team"):
                apple.load_signing()
        self.config.write_text(self.settings)
        with self.assertRaisesRegex(ValueError, "NOTARY_PROFILE"):
            apple.load_signing(notarize=True)

    def test_archive_rejects_private_material_without_printing_it(self):
        archive = self.root / "test.zip"
        for name, data in [
            ("binary", b"prefix\x00/Users/fixture/work/project.o"),
            ("binary", "/Users/fixture".encode("utf-16le")),
            ("assets/fixture.p12", b""),
            ("file", b"SQLite format 3\x00"),
            ("readme", b"fixture@example.test"),
            ("readme", b"-----BEGIN " + b"PRIVATE KEY-----"),
        ]:
            with self.subTest(name=name), ZipFile(archive, "w") as z:
                z.writestr(name, data)
            with self.assertRaises(ValueError) as error:
                package.check_public_zip(archive)
            self.assertNotIn("fixture", str(error.exception))

    def test_metadata_rejects_signing_information(self):
        signing = apple.Signing(self.identity, self.team, "fixture-profile")
        for name in ("release-notes.md", "release.json", "appcast.xml"):
            (self.root / name).write_text("RememberMe")
        package.check_public_metadata(self.root, signing)
        for value in (signing.identity, signing.team, signing.profile):
            (self.root / "release-notes.md").write_text(value)
            with self.assertRaisesRegex(ValueError, "signing details"):
                package.check_public_metadata(self.root, signing)

    @patch.object(apple.subprocess, "run")
    def test_rejected_zip_never_reaches_notarytool(self, run):
        signing = apple.Signing(self.identity, self.team, "fixture-profile")
        reject = Mock(side_effect=ValueError("private material"))
        with self.assertRaisesRegex(ValueError, "private material"):
            apple.notarize_app(self.root / "Fixture.app", signing, self.root, reject)
        self.assertEqual(run.call_count, 1)
        self.assertEqual(run.call_args.args[0][0], "ditto")

    @patch.object(apple.subprocess, "check_output")
    def test_exact_identity_and_private_config(self, keychain):
        self.config.write_text(self.settings + 'NOTARY_PROFILE="test profile"\n')
        keychain.return_value = f'"{self.identity}"\n'
        signing = apple.load_signing(notarize=True)
        self.assertEqual(signing.profile, "test profile")
        self.assertNotIn(signing.identity, repr(signing))
        for listing in ("", keychain.return_value * 2):
            keychain.return_value = listing
            with self.assertRaisesRegex(ValueError, "one matching"):
                apple.load_signing()

    @patch.object(apple.subprocess, "run")
    def test_stapling_requires_acceptance(self, run):
        signing = apple.Signing(self.identity, self.team, "fixture")
        for status in ("Invalid", "Accepted"):
            run.reset_mock()
            run.side_effect = [Mock(), Mock(returncode=0, stdout='{"id":"fixture"}'),
                               Mock(returncode=0, stdout=json.dumps({"status": status})), Mock()]
            app = self.root / "Fixture.app"
            if status == "Invalid":
                with self.assertRaisesRegex(ValueError, "not accepted"):
                    apple.notarize_app(app, signing, self.root, Mock())
                self.assertEqual(run.call_count, 3)
            else:
                apple.notarize_app(app, signing, self.root, Mock())
                run.assert_called_with(["xcrun", "stapler", "staple", app], check=True)
            self.assertEqual((self.root / "notary-id.txt").read_text().strip(), "fixture")

    @patch.object(publish, "gh")
    def test_local_build_cannot_be_published(self, github):
        with patch("sys.argv", ["publish", str(self.root)]):
            for flag in (False, "true", None):
                (self.root / "release.json").write_text(json.dumps({
                    "signing": "Developer ID Application", "notarized": flag}))
                with self.assertRaisesRegex(ValueError, "--notarize"):
                    publish.main()
        github.assert_not_called()


if __name__ == "__main__":
    unittest.main()
