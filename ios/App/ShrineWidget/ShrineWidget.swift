import SwiftUI
import UIKit
import WidgetKit

/// ホーム画面に、自分の境内と今日の祈りを出す。出すものは画面側が決め、ここでは時刻に合うものを選ぶ
struct ShrineEntry: TimelineEntry {
    let date: Date
    let sky: String
    /// 出している絵の名。空の名か、来客のいる絵
    let image: String
    let name: String
    let title: String
    let note: String
    let art: UIImage?

    /// まだアプリを開いていないときや、選ぶ画面での見本
    static func sample(_ date: Date = Date()) -> ShrineEntry {
        let art = Bundle.main.url(forResource: "sample", withExtension: "png").flatMap { UIImage(contentsOfFile: $0.path) }
        return ShrineEntry(date: date, sky: "day", image: "day", name: "8000000", title: "あなたの境内がここに", note: "アプリを開くと映ります", art: art)
    }
}

struct ShrineProvider: TimelineProvider {
    func placeholder(in context: Context) -> ShrineEntry {
        .sample()
    }

    func getSnapshot(in context: Context, completion: @escaping (ShrineEntry) -> Void) {
        completion(entries(from: Date(), hours: 1).first ?? .sample())
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<ShrineEntry>) -> Void) {
        completion(Timeline(entries: entries(from: Date(), hours: 48), policy: .atEnd))
    }

    /// 空か言葉が変わる時刻ごとに1つ
    private func entries(from start: Date, hours: Int) -> [ShrineEntry] {
        guard let data = WidgetStore.read(), data.skies.count == 24 else { return [.sample(start)] }
        let calendar = Calendar.current
        let nextHour = calendar.nextDate(after: start, matching: DateComponents(minute: 0), matchingPolicy: .nextTime) ?? start
        let dates = [start] + (0..<hours).compactMap { calendar.date(byAdding: .hour, value: $0, to: nextHour) }

        var images: [String: UIImage] = [:]
        var entries: [ShrineEntry] = []
        for date in dates {
            let sky = data.skies[calendar.component(.hour, from: date)]
            let now = date.timeIntervalSince1970 * 1000
            guard let line = data.lines.first(where: { now < ($0.until ?? .infinity) }) else { continue }
            let image = data.visits?.first { $0.from <= now && now < $0.until }?.image ?? sky
            if let last = entries.last, last.image == image, last.title == line.title, last.note == line.note { continue }
            if images[image] == nil {
                images[image] = WidgetStore.load(image) ?? WidgetStore.load(sky)
            }
            guard let art = images[image] else { return [.sample(start)] }
            entries.append(ShrineEntry(date: date, sky: sky, image: image, name: data.name, title: line.title, note: line.note, art: art))
        }
        return entries
    }
}

struct ShrineWidgetView: View {
    @Environment(\.widgetFamily) private var family
    let entry: ShrineEntry

    private var isDark: Bool { entry.sky == "dusk" || entry.sky == "night" }
    private var ink: Color { isDark ? .white : Color(hex: 0x1A2947) }

    var body: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .skyBackground(entry.sky)
            // src/utils/widget.ts の WIDGET_URL と同じ
            .widgetURL(URL(string: "yaoyorozu://pray"))
    }

    @ViewBuilder private var content: some View {
        if family == .systemMedium {
            HStack(spacing: 0) {
                VStack(alignment: .leading, spacing: 3) {
                    nameTag.padding(.bottom, 8)
                    words(title: 16, note: 13, lines: 2)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.leading, 18)
                art.padding(.vertical, 6).padding(.trailing, 6)
            }
        } else {
            let isLarge = family == .systemLarge
            VStack(alignment: .leading, spacing: 1) {
                art.frame(maxWidth: .infinity, maxHeight: .infinity).padding(.top, 14)
                words(title: isLarge ? 19 : 13, note: isLarge ? 15 : 11, lines: 1)
                    .padding(.horizontal, 14)
            }
            .padding(.bottom, 13)
            .overlay(alignment: .topTrailing) { nameTag.padding(12) }
        }
    }

    @ViewBuilder private var art: some View {
        if let image = entry.art {
            Image(uiImage: image).resizable().scaledToFit().accessibilityHidden(true)
        } else {
            Color.clear
        }
    }

    private var nameTag: some View {
        Text(entry.name)
            .font(.custom("HiraMinProN-W6", fixedSize: 12))
            .foregroundColor(.white)
            .lineLimit(1)
            .padding(.horizontal, 7)
            .padding(.vertical, 4)
            .background(Color(hex: 0xC93A22))
            .clipShape(RoundedRectangle(cornerRadius: 4))
    }

    private func words(title: CGFloat, note: CGFloat, lines: Int) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(entry.title)
                .font(.system(size: title, weight: .bold))
                .lineLimit(lines)
                .minimumScaleFactor(0.8)
            Text(entry.note)
                .font(.system(size: note, weight: .medium))
                .lineLimit(1)
                .minimumScaleFactor(0.8)
        }
        .foregroundColor(ink)
    }
}

/// 空の色は src/App.css と同じ。夕だけは、白い字が読めるよう下の橙色を使わない
private func skyColors(_ sky: String) -> [Color] {
    switch sky {
    case "dawn": return [Color(hex: 0xBFD0EE), Color(hex: 0xF1D9E2), Color(hex: 0xFDEBCF)]
    case "dusk": return [Color(hex: 0x54568F), Color(hex: 0x7E5C8E), Color(hex: 0xA8668A)]
    case "night": return [Color(hex: 0x0C1533), Color(hex: 0x1B2B59), Color(hex: 0x32467E)]
    default: return [Color(hex: 0x8FCFE8), Color(hex: 0xC6E8EE), Color(hex: 0xEEF7EA)]
    }
}

private extension View {
    @ViewBuilder func skyBackground(_ sky: String) -> some View {
        let gradient = LinearGradient(colors: skyColors(sky), startPoint: .top, endPoint: .bottom)
        if #available(iOS 17.0, *) {
            containerBackground(for: .widget) { gradient }
        } else {
            background(gradient)
        }
    }
}

private extension Color {
    init(hex: Int) {
        self.init(
            red: Double((hex >> 16) & 0xFF) / 255,
            green: Double((hex >> 8) & 0xFF) / 255,
            blue: Double(hex & 0xFF) / 255
        )
    }
}

private extension WidgetConfiguration {
    /// iOS 17 からの余白を付けず、空を端まで広げる
    func withoutMargins() -> some WidgetConfiguration {
        if #available(iOS 17.0, *) {
            return contentMarginsDisabled()
        }
        return self
    }
}

@main
struct ShrineWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "ShrineWidget", provider: ShrineProvider()) { ShrineWidgetView(entry: $0) }
            .configurationDisplayName("わたしの境内")
            .description("自分の境内と、今日の祈り")
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
            .withoutMargins()
    }
}
