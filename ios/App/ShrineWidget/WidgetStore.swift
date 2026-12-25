import Foundation

/// ウィジェットに出すもの。src/utils/widget.ts の WidgetData と同じ形
struct WidgetData: Decodable {
    struct Line: Decodable {
        /// この時刻まで出す。1970年からのミリ秒。最後の1つには無い
        let until: Double?
        let title: String
        let note: String
    }

    let art: String
    let name: String
    /// 0時から23時までの空
    let skies: [String]
    let lines: [Line]
}

/// アプリとウィジェットの両方から見える置き場所
enum WidgetStore {
    /// 両方の entitlements にも同じ名前がある
    static let group = "group.app.yaoyorozu.shrine"
    static let skies = ["dawn", "day", "dusk", "night"]

    static var folder: URL? {
        FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group)?
            .appendingPathComponent("widget", isDirectory: true)
    }

    static func imageURL(_ sky: String) -> URL? {
        folder?.appendingPathComponent("\(sky).png")
    }

    /// まだ保存していないか、読めなければ nil
    static func read() -> WidgetData? {
        guard let url = folder?.appendingPathComponent("data.json"), let data = try? Data(contentsOf: url) else { return nil }
        return try? JSONDecoder().decode(WidgetData.self, from: data)
    }

    /// 絵を先に置く。途中で止まっても、次に開いたときに描き直される
    static func save(data: String, images: [String: Data]) throws {
        guard let folder = folder else { throw CocoaError(.fileNoSuchFile) }
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        for (sky, image) in images where skies.contains(sky) {
            try write(image, to: folder.appendingPathComponent("\(sky).png"))
        }
        try write(Data(data.utf8), to: folder.appendingPathComponent("data.json"))
    }

    /// 端末に鍵がかかっている間も、ウィジェットが読めるようにする
    private static func write(_ data: Data, to url: URL) throws {
        try data.write(to: url, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
    }
}
