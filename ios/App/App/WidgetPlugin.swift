import Capacitor
import WidgetKit

/// 画面側の src/utils/widget.ts から呼ばれ、ウィジェットに出すものを受け取る
@objc(WidgetPlugin)
public class WidgetPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "WidgetPlugin"
    public let jsName = "ShrineWidget"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "getArt", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "save", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pin", returnType: CAPPluginReturnPromise)
    ]

    @objc func getArt(_ call: CAPPluginCall) {
        if let saved = WidgetStore.read() {
            call.resolve(["art": saved.art])
        } else {
            call.resolve()
        }
    }

    @objc func save(_ call: CAPPluginCall) {
        guard let data = call.getString("data") else {
            call.reject("Missing data")
            return
        }
        var images: [String: Data] = [:]
        for (sky, value) in call.getObject("files") ?? [:] {
            if let text = value as? String, let image = Data(base64Encoded: text) { images[sky] = image }
        }
        do {
            try WidgetStore.save(data: data, images: images)
        } catch {
            call.reject("Cannot save the widget", nil, error)
            return
        }
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }

    /// iPhone では、アプリからホーム画面に置けない
    @objc func pin(_ call: CAPPluginCall) {
        call.resolve(["isSupported": false])
    }
}
