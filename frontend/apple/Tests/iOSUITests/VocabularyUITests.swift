import XCTest
#if os(iOS)
import UIKit
#endif

final class VocabularyUITests: XCTestCase {
    @MainActor private func library(_ app: XCUIApplication) {
        let button = app.buttons["studio-library"]
        XCTAssertTrue(button.waitForExistence(timeout: 12))
        button.activateControl()
    }

    @MainActor func testDictationAndReading() {
        let app = XCUIApplication()
        app.launchArguments = ["-rememberme-test-store", "ui-" + UUID().uuidString, "-rememberme-test-review-context"]
        app.launch()
        defer { app.terminate() }
        XCTAssertTrue(app.buttons["start-today"].waitForExistence(timeout: 15))
        app.buttons["studio-dictate"].activateControl()
        let field = app.textFields["dictation-input"]
        XCTAssertTrue(field.waitForExistence(timeout: 6))
        field.activateControl()
        field.typeText("ban")
        app.buttons["检查拼写"].activateControl()
        XCTAssertTrue(app.staticTexts["bank"].firstMatch.waitForExistence(timeout: 6))
        app.buttons["查看小结"].activateControl()
        XCTAssertTrue(app.buttons["只练待巩固的词"].waitForExistence(timeout: 6))
        #if os(macOS)
        app.buttons["studio-home"].activateControl()
        app.buttons["studio-reading"].activateControl()
        XCTAssertTrue(app.staticTexts["The Art of Stillness"].firstMatch.waitForExistence(timeout: 6))
        #endif
    }

    #if os(macOS)
    @MainActor func testMacSettingsStaysInVocabularyWindow() {
        let app = XCUIApplication()
        app.launchArguments = ["-rememberme-test-store", "ui-" + UUID().uuidString, "-rememberme-test-import-recovery"]
        app.launch()
        defer { app.terminate() }
        library(app)
        let word = app.buttons["word-ui-recovery-original"]
        XCTAssertTrue(word.waitForExistence(timeout: 15))
        word.click()
        XCTAssertTrue(app.staticTexts["Forgotten: 3"].waitForExistence(timeout: 5))
        let windowCount = app.windows.count

        app.buttons["open-settings"].click()
        XCTAssertTrue(app.buttons["Sign in with GitHub"].waitForExistence(timeout: 5))
        XCTAssertEqual(app.windows.count, windowCount)
        XCTAssertEqual(app.sheets.count, 0)
        app.buttons["通用"].click()
        XCTAssertTrue(app.checkBoxes["在本机提醒我"].waitForExistence(timeout: 5))
        app.buttons["隐私"].click()
        XCTAssertTrue(app.staticTexts["完整备份包含保存的原句与完整网址，不含登录凭据和待发送的请求。"].waitForExistence(timeout: 5))
        app.buttons["更新"].click()
        XCTAssertTrue(app.staticTexts["Installed version"].waitForExistence(timeout: 5))
        XCTAssertEqual(app.windows.count, windowCount)
        let screenshot = XCTAttachment(screenshot: app.windows.firstMatch.screenshot())
        screenshot.name = "Settings inside vocabulary window"; screenshot.lifetime = .keepAlways; add(screenshot)
        app.buttons["back-to-vocabulary"].click()
        XCTAssertTrue(app.staticTexts["Forgotten: 3"].waitForExistence(timeout: 5))

        app.typeKey(",", modifierFlags: .command)
        XCTAssertTrue(app.buttons["Sign in with GitHub"].waitForExistence(timeout: 5))
        XCTAssertEqual(app.windows.count, windowCount)
        XCTAssertFalse(app.searchFields["Search vocabulary"].exists)
        app.buttons["back-to-vocabulary"].click()
        XCTAssertTrue(app.staticTexts["Forgotten: 3"].waitForExistence(timeout: 5))
        XCTAssertFalse(app.buttons["back-to-vocabulary"].exists)
    }
    #endif

    @MainActor func testOriginalSentenceReviewHidesMeaningUntilRevealAndPreservesCount() {
        let app = XCUIApplication()
        app.launchArguments = ["-rememberme-test-store", "ui-" + UUID().uuidString, "-rememberme-test-review-context"]
        app.launch()
        XCTAssertTrue(app.buttons["start-today"].waitForExistence(timeout: 15))
        app.buttons["Learn words"].activateControl()
        XCTAssertTrue(app.staticTexts["The ______ is beside the park."].waitForExistence(timeout: 5))
        XCTAssertFalse(app.staticTexts["Saved fixture meaning"].exists)
        XCTAssertFalse(app.staticTexts["Current fixture meaning"].exists)
        let front = XCTAttachment(screenshot: app.screenshot()); front.name = "Original sentence front"; front.lifetime = .keepAlways; add(front)
        app.buttons["Reveal meaning"].activateControl()
        XCTAssertTrue(app.staticTexts["Saved fixture meaning"].waitForExistence(timeout: 5))
        XCTAssertFalse(app.staticTexts["Current fixture meaning"].exists)
        let back = XCTAttachment(screenshot: app.screenshot()); back.name = "Original sentence revealed"; back.lifetime = .keepAlways; add(back)
        app.buttons["Remembered"].activateControl()
        XCTAssertTrue(app.staticTexts["Review complete for now"].waitForExistence(timeout: 5))
        app.buttons["Done"].activateControl()
        library(app)
        app.buttons["word-ui-context-bank"].activateControl()
        XCTAssertTrue(app.staticTexts["Forgotten: 3"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.descendants(matching: .any)["记录 1"].firstMatch.exists)
        app.terminate()
    }
    #if os(iOS)
    @MainActor func testReviewDynamicTypeDarkModeAndAccessibility() throws {
        let app = XCUIApplication()
        let store = "ui-" + UUID().uuidString
        app.launchArguments = ["-rememberme-test-store", store, "-rememberme-test-review-context", "-rememberme.appearance", "light"]
        app.launch()
        XCTAssertTrue(app.buttons["Learn words"].waitForExistence(timeout: 15)); app.buttons["Learn words"].activateControl()
        let sentence = app.staticTexts["The ______ is beside the park."]
        XCTAssertTrue(sentence.waitForExistence(timeout: 5))
        let normalHeight = sentence.frame.height
        try app.performAccessibilityAudit(for: [.contrast, .sufficientElementDescription, .textClipped])
        app.terminate()
        app.launchArguments[app.launchArguments.firstIndex(of: "light")!] = "dark"
        app.launch()
        XCTAssertTrue(app.buttons["Learn words"].waitForExistence(timeout: 15)); app.buttons["Learn words"].activateControl()
        XCTAssertTrue(app.buttons["Reveal meaning"].waitForExistence(timeout: 5)); app.buttons["Reveal meaning"].activateControl()
        XCTAssertTrue(app.staticTexts["Saved fixture meaning"].waitForExistence(timeout: 5))
        try app.performAccessibilityAudit(for: [.contrast, .sufficientElementDescription, .textClipped])
        let dark = XCTAttachment(screenshot: app.screenshot()); dark.name = "iPhone dark contrast review"; dark.lifetime = .keepAlways; add(dark)
        app.terminate()
        app.launchArguments += ["-UIPreferredContentSizeCategoryName", UIContentSizeCategory.accessibilityExtraExtraExtraLarge.rawValue]
        app.launch()
        XCTAssertTrue(app.buttons["Learn words"].waitForExistence(timeout: 15)); app.buttons["Learn words"].activateControl()
        XCTAssertTrue(sentence.waitForExistence(timeout: 5))
        XCTAssertGreaterThan(sentence.frame.height, normalHeight)
        XCTAssertFalse(app.staticTexts["Saved fixture meaning"].exists)
        let scroll = app.scrollViews["review-scroll"]
        XCTAssertTrue(scroll.exists)
        for _ in 0..<6 {
            if app.buttons["Reveal meaning"].isHittable { break }
            scroll.swipeUp()
        }
        app.buttons["Reveal meaning"].activateControl()
        XCTAssertTrue(app.staticTexts["Saved fixture meaning"].waitForExistence(timeout: 5))
        // Colors are audited above in both schemes with the text visible. At
        // maximum size the SDK contrast scan samples offscreen text as blank;
        // retain its failure attachments and audit wrapping/names here instead.
        try app.performAccessibilityAudit(for: [.sufficientElementDescription, .textClipped])
        scroll.swipeUp()
        let evidence = XCTAttachment(screenshot: app.screenshot()); evidence.name = "iPhone maximum accessibility text review"; evidence.lifetime = .keepAlways; add(evidence)
        app.terminate()
    }

    #endif
    @MainActor func testAccountSettingsKeepsDisposableVocabularyAnonymousWithoutSigningIn() {
        let app = XCUIApplication()
        app.launchArguments = ["-rememberme-test-store", "ui-" + UUID().uuidString]
        app.launch()
        XCTAssertTrue(app.buttons["Add word"].waitForExistence(timeout: 15))
        #if os(macOS)
        app.buttons["open-settings"].activateControl()
        #else
        app.buttons["Settings"].activateControl()
        #endif
        XCTAssertTrue(app.buttons["Sign in with GitHub"].waitForExistence(timeout: 5))
        XCTAssertFalse(app.textFields["HTTPS API address"].exists)
        XCTAssertFalse(app.buttons["Open account vocabulary"].exists)
        XCTAssertFalse(app.switches["Cloud sync"].exists)
        app.terminate()
    }
    @MainActor func testInterruptedImportResumesAfterRelaunchWithoutAddingCountsTwice() {
        let app = XCUIApplication()
        app.launchArguments = ["-rememberme-test-store", "ui-" + UUID().uuidString, "-rememberme-test-import-recovery"]
        app.launch()
        library(app)
        XCTAssertTrue(app.buttons["word-ui-recovery-original"].waitForExistence(timeout: 15))
        XCTAssertFalse(app.staticTexts["recoverable"].exists)
        app.terminate(); app.launch()
        XCTAssertTrue(app.descendants(matching: .any)["Options"].firstMatch.waitForExistence(timeout: 15))
        app.descendants(matching: .any)["Options"].firstMatch.activateControl()
        let recovery = app.descendants(matching: .any)["Interrupted imports (1)"].firstMatch
        XCTAssertTrue(recovery.waitForExistence(timeout: 5)); recovery.activateControl()
        let resume = app.buttons["Resume import"]
        XCTAssertTrue(resume.waitForExistence(timeout: 5)); resume.activateControl()
        XCTAssertTrue(app.staticTexts["No interrupted imports"].waitForExistence(timeout: 10))
        app.buttons["Done"].activateControl()
        library(app)
        let word = app.buttons.matching(NSPredicate(format: "label CONTAINS %@", "recoverable")).firstMatch
        XCTAssertTrue(word.waitForExistence(timeout: 5)); word.activateControl()
        XCTAssertTrue(app.staticTexts["Forgotten: 2"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.descendants(matching: .any)["记录 0"].firstMatch.exists)
        app.terminate()
    }
    @MainActor func testManualEditAndReviewDoNotRewriteEncounterOrForgottenCount() {
        let app = XCUIApplication()
        app.launchArguments = ["-rememberme-test-store", "ui-" + UUID().uuidString]
        app.launch()
        XCTAssertTrue(app.buttons["Add word"].waitForExistence(timeout: 15))
        app.buttons["Add word"].activateControl()
        let field = app.textFields["word-editor"]
        XCTAssertTrue(field.waitForExistence(timeout: 5)); field.activateControl(); field.typeText("synthetic")
        app.buttons["Save"].activateControl()
        let row = app.staticTexts["synthetic"].firstMatch
        XCTAssertTrue(row.waitForExistence(timeout: 5))
        if !app.buttons["Record once forgotten"].exists { row.activateControl() }
        XCTAssertTrue(app.buttons["Record once forgotten"].waitForExistence(timeout: 5))
        app.buttons["Record once forgotten"].activateControl()
        XCTAssertTrue(app.staticTexts["Forgotten: 1"].waitForExistence(timeout: 5))
        app.buttons["Edit definition and notes"].activateControl()
        let manual = app.textFields["manual-meaning"]
        XCTAssertTrue(manual.waitForExistence(timeout: 5)); manual.activateControl(); manual.typeText("Literal synthetic meaning")
        app.buttons["Save"].activateControl()
        XCTAssertTrue(app.staticTexts["Literal synthetic meaning"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.descendants(matching: .any)["记录 1"].firstMatch.exists)
        if app.buttons["BackButton"].exists { app.buttons["BackButton"].activateControl() }
        XCTAssertTrue(app.buttons["Learn words"].waitForExistence(timeout: 5))
        app.buttons["Learn words"].activateControl()
        let reveal = app.buttons["Reveal meaning"]
        XCTAssertTrue(reveal.waitForExistence(timeout: 5))
        let beforeReveal = XCTAttachment(screenshot: app.screenshot())
        beforeReveal.name = "iPad review before reveal"; beforeReveal.lifetime = .keepAlways; add(beforeReveal)
        XCTAssertFalse(app.staticTexts["Literal synthetic meaning"].exists)
        reveal.activateControl(); XCTAssertTrue(app.staticTexts["Literal synthetic meaning"].waitForExistence(timeout: 5))
        let afterReveal = XCTAttachment(screenshot: app.screenshot())
        afterReveal.name = "iPad review after reveal"; afterReveal.lifetime = .keepAlways; add(afterReveal)
        app.buttons["Remembered"].activateControl()
        XCTAssertTrue(app.staticTexts["Review complete for now"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.staticTexts["This session: 1 answered"].waitForExistence(timeout: 5))
        let completed = XCTAttachment(screenshot: app.screenshot())
        completed.name = "iPad review completed"; completed.lifetime = .keepAlways; add(completed)
        app.buttons["Done"].activateControl()
        if !app.buttons["Record once forgotten"].exists { app.staticTexts["synthetic"].firstMatch.activateControl() }
        XCTAssertTrue(app.staticTexts["Forgotten: 1"].waitForExistence(timeout: 5))
        app.terminate()
    }
    @MainActor func testLocalWordSurvivesRelaunchAndResetRetainsHistory() {
        let app = XCUIApplication()
        app.launchArguments = ["-rememberme-test-store", "ui-" + UUID().uuidString]
        app.launch()
        let add = app.buttons["Add word"]
        XCTAssertTrue(add.waitForExistence(timeout: 15))
        XCTAssertTrue(add.isEnabled)
        add.activateControl()
        let field = app.textFields["word-editor"]
        XCTAssertTrue(field.waitForExistence(timeout: 5))
        field.activateControl(); field.typeText("synthetic")
        app.buttons["Save"].activateControl()
        let row = app.staticTexts["synthetic"].firstMatch
        XCTAssertTrue(row.waitForExistence(timeout: 5))
        if !app.buttons["Record once forgotten"].exists { row.activateControl() }
        let record = app.buttons["Record once forgotten"]
        XCTAssertTrue(record.waitForExistence(timeout: 5))
        record.activateControl()
        XCTAssertTrue(app.staticTexts["Forgotten: 1"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.descendants(matching: .any)["记录 1"].firstMatch.exists)
        app.terminate(); app.launch()
        library(app)
        let saved = app.buttons.matching(NSPredicate(format: "label CONTAINS %@", "synthetic")).firstMatch
        XCTAssertTrue(saved.waitForExistence(timeout: 10))
        if !app.buttons["Reset count"].exists { saved.activateControl() }
        XCTAssertTrue(app.buttons["Reset count"].waitForExistence(timeout: 5))
        app.buttons["Reset count"].activateControl()
        app.buttons["重置"].activateControl()
        XCTAssertTrue(app.staticTexts["Forgotten: 0"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.descendants(matching: .any)["记录 1"].firstMatch.exists)
        app.buttons["Delete word"].activateControl()
        let cancel = app.buttons["Cancel"].firstMatch
        XCTAssertTrue(cancel.waitForExistence(timeout: 5))
        cancel.activateControl()
        XCTAssertTrue(app.descendants(matching: .any)["记录 1"].firstMatch.exists)
        app.buttons["Delete word"].activateControl(); app.buttons["Delete"].firstMatch.activateControl()
        XCTAssertTrue(app.staticTexts["还没有单词"].waitForExistence(timeout: 5))
        app.terminate()
    }
}


private extension XCUIElement {
    @MainActor func activateControl() {
        #if os(macOS)
        click()
        #else
        tap()
        #endif
    }
}
