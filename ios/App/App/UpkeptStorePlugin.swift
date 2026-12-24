import Capacitor
import StoreKit
import UIKit

@objc(UpkeptStorePlugin)
public class UpkeptStorePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "UpkeptStorePlugin"
    public let jsName = "UpkeptStore"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "products", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "purchase", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "restore", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setIcon", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "share", returnType: CAPPluginReturnPromise),
    ]

    private static let annualId = "com.erenbekman.upkept.plus.annual"
    private static let lifetimeId = "com.erenbekman.upkept.plus.lifetime"
    private static let productIds: Set<String> = [annualId, lifetimeId]

    private var updates: Task<Void, Never>?

    public override func load() {
        updates = Task { [weak self] in
            for await result in Transaction.updates {
                if case .verified(let transaction) = result {
                    await transaction.finish()
                }
                guard let self else { return }
                self.notifyListeners("plusChanged", data: await self.entitlement())
            }
        }
    }

    deinit {
        updates?.cancel()
    }

    @objc func products(_ call: CAPPluginCall) {
        Task {
            do {
                let found = try await Product.products(for: Self.productIds)
                var described: [[String: Any]] = []
                for product in found { described.append(await Self.describe(product)) }
                call.resolve(["products": described])
            } catch {
                call.reject(error.localizedDescription)
            }
        }
    }

    @objc func purchase(_ call: CAPPluginCall) {
        guard let id = call.getString("id"), Self.productIds.contains(id) else {
            call.reject("unknown product")
            return
        }
        Task {
            do {
                guard let product = try await Product.products(for: [id]).first else {
                    call.reject("product unavailable")
                    return
                }
                switch try await product.purchase() {
                case .success(.verified(let transaction)):
                    await transaction.finish()
                    call.resolve(["result": "purchased", "active": true])
                case .success(.unverified):
                    call.reject("unverified transaction")
                case .pending:
                    call.resolve(["result": "pending", "active": false])
                case .userCancelled:
                    call.resolve(["result": "cancelled", "active": false])
                @unknown default:
                    call.resolve(["result": "cancelled", "active": false])
                }
            } catch {
                call.reject(error.localizedDescription)
            }
        }
    }

    @objc func restore(_ call: CAPPluginCall) {
        Task {
            do {
                try await AppStore.sync()
                call.resolve(await self.entitlement())
            } catch StoreKitError.userCancelled {
                call.resolve(await self.entitlement())
            } catch {
                call.reject(error.localizedDescription)
            }
        }
    }

    @objc func status(_ call: CAPPluginCall) {
        Task {
            call.resolve(await self.entitlement())
        }
    }

    @objc func setIcon(_ call: CAPPluginCall) {
        let name = call.getString("name")
        DispatchQueue.main.async {
            guard UIApplication.shared.supportsAlternateIcons else {
                call.reject("alternate icons unsupported")
                return
            }
            guard UIApplication.shared.alternateIconName != name else {
                call.resolve()
                return
            }
            UIApplication.shared.setAlternateIconName(name) { error in
                if let error {
                    call.reject(error.localizedDescription)
                } else {
                    call.resolve()
                }
            }
        }
    }

    @objc func share(_ call: CAPPluginCall) {
        guard let encoded = call.getString("data"), let data = Data(base64Encoded: encoded) else {
            call.reject("data missing")
            return
        }
        let name = call.getString("name") ?? "upkept"
        let url = FileManager.default.temporaryDirectory.appendingPathComponent(name)
        do {
            try data.write(to: url, options: .atomic)
        } catch {
            call.reject(error.localizedDescription)
            return
        }
        DispatchQueue.main.async { [weak self] in
            guard let presenter = self?.bridge?.viewController else {
                call.reject("no view controller")
                return
            }
            guard presenter.presentedViewController == nil else {
                call.reject("already presenting")
                return
            }
            let sheet = UIActivityViewController(activityItems: [url], applicationActivities: nil)
            sheet.popoverPresentationController?.sourceView = presenter.view
            sheet.popoverPresentationController?.sourceRect = CGRect(x: presenter.view.bounds.midX, y: presenter.view.bounds.maxY, width: 0, height: 0)
            sheet.completionWithItemsHandler = { _, _, _, _ in
                try? FileManager.default.removeItem(at: url)
            }
            presenter.present(sheet, animated: true) {
                call.resolve()
            }
        }
    }

    private func entitlement() async -> [String: Any] {
        for await result in Transaction.currentEntitlements {
            guard case .verified(let transaction) = result,
                  Self.productIds.contains(transaction.productID),
                  transaction.revocationDate == nil else { continue }
            return ["active": true, "productId": transaction.productID]
        }
        return ["active": false]
    }

    private static func describe(_ product: Product) async -> [String: Any] {
        var out: [String: Any] = [
            "id": product.id,
            "price": product.displayPrice,
            "kind": product.id == annualId ? "annual" : "lifetime",
            "trialDays": 0,
        ]
        if let subscription = product.subscription, let offer = subscription.introductoryOffer,
           offer.paymentMode == .freeTrial, await subscription.isEligibleForIntroOffer {
            let days: Int
            switch offer.period.unit {
            case .day: days = offer.period.value
            case .week: days = offer.period.value * 7
            case .month: days = offer.period.value * 30
            case .year: days = offer.period.value * 365
            @unknown default: days = 0
            }
            out["trialDays"] = days
        }
        return out
    }
}
