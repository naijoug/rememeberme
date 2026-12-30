#!/usr/bin/env python3
"""Build and run Remember Me from this checkout using the selected Xcode."""
import argparse
import fcntl
import json
import os
import platform
import plistlib
import subprocess
import time
import uuid
from pathlib import Path

APPLE = Path(__file__).resolve().parents[1]
MAC_ID = 'com.rememberme.app.mac.local'


def run(*args):
    subprocess.run(args, cwd=APPLE, check=True)


def output(*args):
    return subprocess.check_output(args, cwd=APPLE, text=True).strip()


def build(target, scheme, destination, *settings):
    derived = APPLE / '.qa' / target
    run('xcodebuild', '-quiet', '-project', 'RememberMe.xcodeproj', '-scheme', scheme,
        '-configuration', 'Debug', '-destination', destination, '-derivedDataPath', derived,
        *settings, 'build')
    return derived / 'Build/Products'


def fixture_args(enabled):
    return ['-rememberme-test-store', 'ui-' + str(uuid.uuid4()), '-rememberme-test-review-context'] if enabled else []


def mac(fixture=False):
    identifier = MAC_ID + '.fixture' if fixture else MAC_ID
    products = build('mac-fixture' if fixture else 'mac', 'RememberMeMac', f'platform=macOS,arch={platform.machine()}',
                     'CODE_SIGN_IDENTITY=-', 'REMEMBERME_MAC_BUNDLE_ID=' + identifier)
    app = products / 'Debug/RememberMe.app'
    # Ask only this development app to quit normally before opening the new binary.
    stopped = output('osascript', '-l', 'JavaScript', '-e', '''function run([identifier, path]) {
        ObjC.import('AppKit');
        const apps = $.NSRunningApplication.runningApplicationsWithBundleIdentifier(identifier);
        const pids = [];
        for (let i = 0; i < apps.count; ++i) {
            const app = apps.objectAtIndex(i);
            if (ObjC.unwrap(app.bundleURL.path) !== path) throw Error('Close the local build in the other checkout first.');
            pids.push(app.processIdentifier);
            app.terminate;
        }
        return pids.join(' ');
    }''', identifier, app)
    for pid in stopped.split():
        for _ in range(100):
            try:
                os.kill(int(pid), 0)
            except ProcessLookupError:
                break
            time.sleep(0.1)
        else:
            raise SystemExit('Close the local RememberMe app and retry.')
    run('open', '-n', app, *(['--args'] + fixture_args(True) if fixture else []))
    print('Opened', app, flush=True)


def mac_sources():
    files = output('git', 'ls-files', '-co', '--exclude-standard', '-z', '--', 'Apps/macOS',
                   'Configuration', 'Packages', 'RememberMe.xcodeproj', '../../backend/resources/dictionaries/wordnet')
    return {name: (APPLE / name).stat().st_mtime_ns for name in files.split('\0')
            if name and (APPLE / name).is_file()}


def watch_mac():
    directory = APPLE / '.qa'
    directory.mkdir(exist_ok=True)
    with (directory / 'mac-watch.lock').open('a') as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            raise SystemExit('This checkout already has a Mac watcher.')
        try:
            rebuild_on_changes()
        except KeyboardInterrupt:
            print('Stopped watching.')


def rebuild_on_changes():
    previous = None
    while True:
        current = mac_sources()
        if current != previous:
            previous = current
            try:
                mac()
            except subprocess.CalledProcessError:
                print('Build or launch failed. Waiting for another edit.', flush=True)
        time.sleep(2)


def simulator(udid, fixture=False):
    devices = json.loads(output('xcrun', 'simctl', 'list', 'devices', 'available', '-j'))['devices']
    phones = [device for runtime, group in devices.items() if '.iOS-' in runtime
              for device in group if device['name'].startswith('iPhone')]
    if not udid:
        if not phones:
            raise SystemExit('Install an iPhone simulator runtime in Xcode Settings.')
        udid = next((d['udid'] for d in phones if d['state'] == 'Booted'), phones[-1]['udid'])
    products = build('ios', 'RememberMeiOS', 'id=' + udid)
    run('xcrun', 'simctl', 'bootstatus', udid, '-b')
    app = products / 'Debug-iphonesimulator/RememberMeiOS.app'
    run('xcrun', 'simctl', 'install', udid, app)
    run('xcrun', 'simctl', 'launch', '--terminate-running-process', udid, 'com.rememberme.app.ios', *fixture_args(fixture))
    developer = Path(output('xcode-select', '-p'))
    viewers = [developer / 'Applications/Simulator.app', developer.parent / 'Applications/DeviceHub.app']
    for viewer in viewers:
        if viewer.exists():
            run('open', '-a', viewer, '--args', '-CurrentDeviceUDID', udid)
            break


def device(udid, config):
    if not config.is_file():
        raise SystemExit(f'Configure your Apple team, registered app ID and App Group in {config}.')
    products = build('device', 'RememberMeiOS', 'id=' + udid, '-xcconfig', config.resolve())
    app = products / 'Debug-iphoneos/RememberMeiOS.app'
    with (app / 'Info.plist').open('rb') as info:
        identifier = plistlib.load(info)['CFBundleIdentifier']
    run('xcrun', 'devicectl', 'device', 'install', 'app', '--device', udid, app)
    run('xcrun', 'devicectl', 'device', 'process', 'launch', '--device', udid, '--terminate-existing', identifier)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    targets = parser.add_subparsers(dest='target', required=True)
    mac_options = targets.add_parser('mac').add_mutually_exclusive_group()
    mac_options.add_argument('--watch', action='store_true')
    mac_options.add_argument('--fixture', action='store_true')
    ios = targets.add_parser('ios')
    ios.add_argument('--udid', help='iPhone Simulator UDID')
    ios.add_argument('--fixture', action='store_true')
    physical = targets.add_parser('device')
    physical.add_argument('--udid', required=True, help='physical iPhone UDID')
    physical.add_argument('--config', type=Path, default=APPLE / 'Configuration/Signing.local.xcconfig')
    options = parser.parse_args()
    if options.target == 'mac':
        if options.watch:
            watch_mac()
        else:
            mac(options.fixture)
    elif options.target == 'ios':
        simulator(options.udid, options.fixture)
    else:
        device(options.udid, options.config)
