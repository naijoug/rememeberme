import SwiftUI
import UserNotifications
import RememberMeCore

extension Notification.Name {
    static let rememberMeReminderSelectionChanged = Notification.Name("RememberMeReminderSelectionChanged")
    static let rememberMeOpenReview = Notification.Name("RememberMeOpenReview")
}

private final class ReminderDelegate: NSObject, UNUserNotificationCenterDelegate, @unchecked Sendable {
    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse) async {
        guard response.notification.request.identifier.hasPrefix("rememberme-review-") else { return }
        await MainActor.run { NotificationCenter.default.post(name: .rememberMeOpenReview, object: nil) }
    }
    func userNotificationCenter(_ center: UNUserNotificationCenter,
                                willPresent notification: UNNotification) async -> UNNotificationPresentationOptions { [.banner, .sound] }
}

@MainActor final class ReminderSettings: ObservableObject {
    static let shared = ReminderSettings()
    @Published private(set) var enabled: Bool
    @Published var time: Date
    @Published var message: String?
    @Published private(set) var scheduling = false
    private let defaults: UserDefaults
    private let center: UNUserNotificationCenter
    private let delegate = ReminderDelegate()
    private var scheduleID = UUID()
    private init() {
        defaults = .standard; center = .current()
        enabled = defaults.bool(forKey: "rememberme.reminders.enabled")
        let hour = defaults.object(forKey: "rememberme.reminders.hour") as? Int ?? 20
        let minute = defaults.integer(forKey: "rememberme.reminders.minute")
        time = Calendar.current.date(bySettingHour: hour, minute: minute, second: 0, of: Date()) ?? Date()
        center.delegate = delegate
    }
    func setEnabled(_ value: Bool, repository: LocalRepository) async {
        guard !ProcessInfo.processInfo.arguments.contains("-rememberme-test-store") else {
            message = "System notifications are not requested from disposable UI test sessions."; return
        }
        if value {
            do {
                let allowed: Bool = try await withCheckedThrowingContinuation { continuation in
                    center.requestAuthorization(options: [.alert, .sound]) { @Sendable granted, error in
                        if let error { continuation.resume(throwing: error) }
                        else { continuation.resume(returning: granted) }
                    }
                }
                guard allowed else {
                    enabled = false; message = "Notifications are disabled in system settings. Review remains available in the app."
                    defaults.set(false, forKey: "rememberme.reminders.enabled"); await reschedule(repository); return
                }
                enabled = true; message = nil
            } catch { message = error.localizedDescription; return }
        } else { enabled = false; message = nil }
        defaults.set(enabled, forKey: "rememberme.reminders.enabled")
        await reschedule(repository)
    }
    func saveTime(_ repository: LocalRepository) async {
        let parts = Calendar.current.dateComponents([.hour, .minute], from: time)
        defaults.set(parts.hour ?? 20, forKey: "rememberme.reminders.hour")
        defaults.set(parts.minute ?? 0, forKey: "rememberme.reminders.minute")
        await reschedule(repository)
    }
    private func deliveredReviewIDs() async -> [String] {
        await withCheckedContinuation { continuation in
            center.getDeliveredNotifications { @Sendable notifications in
                continuation.resume(returning: notifications.map { $0.request.identifier }.filter { $0.hasPrefix("rememberme-review-") })
            }
        }
    }

    func switchVocabulary(_ repository: LocalRepository) async {
        guard !ProcessInfo.processInfo.arguments.contains("-rememberme-test-store") else { return }
        let token = UUID(); scheduleID = token
        let delivered = await deliveredReviewIDs()
        guard scheduleID == token else { return }
        center.removeDeliveredNotifications(withIdentifiers: delivered)
        await reschedule(repository)
    }
    func reschedule(_ repository: LocalRepository) async {
        guard !ProcessInfo.processInfo.arguments.contains("-rememberme-test-store") else { return }
        let token = UUID(); scheduleID = token; scheduling = true
        defer { if scheduleID == token { scheduling = false } }
        let pending: [String] = await withCheckedContinuation { continuation in
            center.getPendingNotificationRequests { @Sendable requests in
                continuation.resume(returning: requests.map(\.identifier).filter { $0.hasPrefix("rememberme-review-") })
            }
        }
        guard scheduleID == token else { return }
        center.removePendingNotificationRequests(withIdentifiers: pending)
        guard enabled else {
            let delivered = await deliveredReviewIDs()
            if scheduleID == token { center.removeDeliveredNotifications(withIdentifiers: delivered) }
            return
        }
        if repository.owner != "anonymous" {
            guard let configuration = try? await repository.syncConfiguration(),
                  configuration.capabilities?.contains("reminder-device-v1") == true,
                  configuration.reminderDevice?.deviceId == configuration.deviceId else {
                let delivered = await deliveredReviewIDs()
                guard scheduleID == token else { return }
                center.removeDeliveredNotifications(withIdentifiers: delivered)
                message = "Choose this device for account reminders while online. Other selected devices cancel when they reconnect."
                return
            }
        }
        let authorized: Bool = await withCheckedContinuation { continuation in
            center.getNotificationSettings { @Sendable settings in
                continuation.resume(returning: settings.authorizationStatus == .authorized || settings.authorizationStatus == .provisional)
            }
        }
        guard scheduleID == token else { return }
        guard authorized else {
            message = "Allow notifications in system settings to receive reminders."; return
        }
        do {
            let now = Date(), zone = TimeZone.current.identifier
            let parts = Calendar.current.dateComponents([.hour, .minute], from: time)
            let dates = try ReminderPlan.dates(after: now, hour: parts.hour ?? 20, minute: parts.minute ?? 0, timeZoneID: zone)
            for date in dates {
                guard scheduleID == token, enabled else { return }
                let queue = try await repository.reviewQueue(at: date.timeIntervalSince1970 * 1000, timeZoneID: zone, limit: 1)
                guard scheduleID == token else { return }
                guard !queue.entries.isEmpty else { continue }
                var calendar = Calendar(identifier: .gregorian); calendar.timeZone = TimeZone(identifier: zone)!
                var components = calendar.dateComponents([.year, .month, .day, .hour, .minute], from: date); components.timeZone = calendar.timeZone
                let content = UNMutableNotificationContent()
                content.title = "Remember Me"; content.body = "Take a moment to review your vocabulary. Open the app for the current queue."
                content.sound = .default; content.userInfo = ["destination": "review"]
                let id = "rememberme-review-" + token.uuidString + "-" + String(date.timeIntervalSince1970)
                let request = UNNotificationRequest(identifier: id, content: content,
                    trigger: UNCalendarNotificationTrigger(dateMatching: components, repeats: false))
                try await withCheckedThrowingContinuation { (continuation: CheckedContinuation<Void, Error>) in
                    center.add(request) { @Sendable error in
                        if let error { continuation.resume(throwing: error) }
                        else { continuation.resume() }
                    }
                }
                if scheduleID != token || !enabled { center.removePendingNotificationRequests(withIdentifiers: [id]); return }
            }
            message = "Reminders scheduled from this device’s local vocabulary. Other devices may need a separate update."
        } catch { if scheduleID == token { message = error.localizedDescription } }
    }
}

struct NativeSettingsView: View {
    let repository: LocalRepository
    var account: AccountVocabularyModel? = nil
    var showsDone = true
    var updates: AnyView? = nil
    var backToVocabulary: (() -> Void)? = nil
    var backups: AnyView? = nil
    @Environment(\.colorScheme) private var scheme
    @AppStorage("rememberme.readerSize") private var readerSize = 21.0
    @ObservedObject private var reminders = ReminderSettings.shared
    @Environment(\.dismiss) private var dismiss
    @AppStorage("rememberme.appearance") private var appearance = "system"
    private enum Section: String, CaseIterable {
        case account = "账号与同步", general = "通用", data = "数据与备份", privacy = "隐私", updates = "更新"
        var symbol: String {
            switch self {
            case .account: "person.crop.circle"
            case .general: "slider.horizontal.3"
            case .data: "externaldrive"
            case .privacy: "hand.raised"
            case .updates: "arrow.down.circle"
            }
        }
    }
    @State private var selectedTab = Section.account
    var body: some View {
        #if os(macOS)
        HStack(spacing: 0) {
            VStack(alignment: .leading, spacing: 4) {
                Button { backToVocabulary?() } label: {
                    Label("返回学习", systemImage: "chevron.backward")
                }
                .buttonStyle(.plain).padding(.bottom, 24)
                .accessibilityIdentifier("back-to-vocabulary")
                ForEach(Section.allCases.filter { ($0 != .updates || updates != nil) && ($0 != .data || backups != nil) }, id: \.self) { section in
                    Button { selectedTab = section } label: {
                        HStack(spacing: 10) {
                            Image(systemName: section.symbol).frame(width: 20)
                            Text(section.rawValue)
                            Spacer()
                        }
                        .padding(.horizontal, 12).padding(.vertical, 9)
                        .contentShape(Rectangle())
                        .background(selectedTab == section ? Color.primary.opacity(0.1) : .clear,
                                    in: RoundedRectangle(cornerRadius: 8))
                    }
                    .buttonStyle(.plain)
                    .accessibilityAddTraits(selectedTab == section ? .isSelected : [])
                }
                Spacer()
            }
            .padding(16).frame(width: 210).background(Paper(scheme: scheme).sidebar.ignoresSafeArea())
            Divider()
            ScrollView {
                VStack(alignment: .leading, spacing: 22) {
                    Text(selectedTab.rawValue).font(.journal()).accessibilityAddTraits(.isHeader)
                    switch selectedTab {
                    case .account: accountSettings
                    case .general: generalSettings
                    case .data: backups
                    case .privacy: privacySettings
                    case .updates: updates
                    }
                }
                .frame(maxWidth: 600, alignment: .leading).padding(28)
                .frame(maxWidth: .infinity)
            }
        }
        .preferredColorScheme(appearance == "light" ? .light : appearance == "dark" ? .dark : nil)
        #else
        settingsScroll {
            HStack { Text("设置").font(.journal(26)); Spacer(); if showsDone { Button("完成") { dismiss() } } }
            accountSettings
            generalSettings
            privacySettings
        }.frame(minWidth: 300, idealWidth: 520).modifier(PaperSurface())
        #endif
    }
    private func settingsScroll<Content: View>(@ViewBuilder content: () -> Content) -> some View {
        ScrollView { VStack(alignment: .leading, spacing: 20, content: content).frame(maxWidth: .infinity, alignment: .leading).padding(24) }
    }
    private var accountSettings: some View {
        VStack(alignment: .leading, spacing: 20) {
            if let account { NativeAccountSettingsView(account: account) }
            else { AccountConnectionView(model: .shared) }
        }
    }
    private var generalSettings: some View {
        VStack(alignment: .leading, spacing: 20) {
            GroupBox {
                Picker("外观模式", selection: $appearance) {
                    Text("浅色").tag("light"); Text("深色").tag("dark"); Text("跟随系统").tag("system")
                }.pickerStyle(.segmented).padding(8)
                Stepper("阅读字号　\(Int(readerSize))", value: $readerSize, in: 16...30, step: 1).padding(8)
                Text("Fira Code　·　companion").font(.code()).padding(8)
            } label: { Label("外观", systemImage: "circle.lefthalf.filled") }
            GroupBox {
                VStack(alignment: .leading, spacing: 12) {
                    Toggle("在本机提醒我", isOn: Binding(get: { reminders.enabled },
                        set: { value in Task { await reminders.setEnabled(value, repository: repository) } })).disabled(reminders.scheduling)
                    DatePicker("提醒时间", selection: $reminders.time, displayedComponents: .hourAndMinute)
                        .onChange(of: reminders.time) { Task { await reminders.saveTime(repository) } }
                    Text("根据当前词库安排复习提醒。").font(.caption).foregroundStyle(.secondary)
                    if let message = reminders.message { Text(verbatim: message).font(.caption) }
                    if let account { AccountReminderView(model: account) }
                }.frame(maxWidth: .infinity, alignment: .leading).padding(8)
            } label: { Label("每日提醒", systemImage: "bell") }
        }
    }
    private var privacySettings: some View {
        GroupBox {
            VStack(alignment: .leading, spacing: 12) {
                Text("登录后启用账号词库同步。登录前保存在本机的单词需要单独确认才会添加到账号。")
                Text("默认不同步原句和网址。可在「账号与同步」的来源隐私选项中管理。")
                Text("WordNet 命中时在本机读取英文释义。在线查词只发送目标单词，不发送已保存的原句和网址。")
                Text("完整备份包含保存的原句与完整网址，不含登录凭据和待发送的请求。")
            }.font(.callout).foregroundStyle(.secondary).frame(maxWidth: .infinity, alignment: .leading).padding(8)
        } label: { Label("你的数据", systemImage: "hand.raised") }
    }
}

private struct NativeAccountSettingsView: View {
    @ObservedObject var account: AccountVocabularyModel
    var body: some View {
        VStack(alignment: .leading, spacing: 20) {
            AccountConnectionView(model: account.connection, accountName: account.accountName, accountBusy: account.busy)
            AccountVocabularyView(model: account)
        }
    }
}

struct AccountReminderView: View {
    @ObservedObject var model: AccountVocabularyModel
    var body: some View {
        if !model.isAnonymous {
            VStack(alignment: .leading, spacing: 10) {
                Text("Account reminder device").font(.headline)
                Text(model.reminderSelection?.deviceId == model.connection.identity?.deviceId && model.reminderSelection?.deviceId != nil
                     ? "This device is selected. Enable local reminders above to receive notifications."
                     : model.reminderSelection?.deviceId == nil ? "No reminder device selected." : "Another device is selected.")
                Button("Use this device for account reminders") { model.chooseReminderDevice(enabled: true) }
                    .disabled(model.busy || !model.reminderControlsAvailable || model.connection.identity == nil)
                if model.reminderSelection?.deviceId != nil && model.reminderSelection?.deviceId == model.connection.identity?.deviceId {
                    Button("Stop account reminders on this device") { model.chooseReminderDevice(enabled: false) }.disabled(model.busy)
                }
                Text("A change takes effect on other devices after they reconnect. Offline devices may still deliver previously scheduled reminders.").font(.caption)
                if !model.reminderControlsAvailable { Text("Update the cloud service to support reminder device selection.").font(.caption) }
            }.task { await model.refreshReminderSelection() }
        }
    }
}
