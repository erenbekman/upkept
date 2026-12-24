import Capacitor
import HealthKit

@objc(UpkeptHealthPlugin)
public class UpkeptHealthPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "UpkeptHealthPlugin"
    public let jsName = "UpkeptHealth"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "isAvailable", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestAccess", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "dayTotal", returnType: CAPPluginReturnPromise),
    ]

    private enum Metric: String {
        case steps, exercise, energy, water, sleep, mindful

        var sampleType: HKSampleType {
            switch self {
            case .steps: return HKQuantityType(.stepCount)
            case .exercise: return HKQuantityType(.appleExerciseTime)
            case .energy: return HKQuantityType(.activeEnergyBurned)
            case .water: return HKQuantityType(.dietaryWater)
            case .sleep: return HKCategoryType(.sleepAnalysis)
            case .mindful: return HKCategoryType(.mindfulSession)
            }
        }

        var unit: HKUnit? {
            switch self {
            case .steps: return .count()
            case .exercise: return .minute()
            case .energy: return .kilocalorie()
            case .water: return .liter()
            case .sleep, .mindful: return nil
            }
        }
    }

    private static let allMetrics: [Metric] = [.steps, .exercise, .energy, .water, .sleep, .mindful]
    private static let notAsleep: Set<Int> = [HKCategoryValueSleepAnalysis.inBed.rawValue, HKCategoryValueSleepAnalysis.awake.rawValue]

    private let store = HKHealthStore()

    @objc func isAvailable(_ call: CAPPluginCall) {
        call.resolve(["available": HKHealthStore.isHealthDataAvailable()])
    }

    @objc func requestAccess(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable() else {
            call.reject("health unavailable")
            return
        }
        let types = Set<HKObjectType>(Self.allMetrics.map(\.sampleType))
        store.requestAuthorization(toShare: [], read: types) { granted, error in
            if let error {
                call.reject(error.localizedDescription)
            } else {
                call.resolve(["granted": granted])
            }
        }
    }

    @objc func dayTotal(_ call: CAPPluginCall) {
        guard let raw = call.getString("metric"), let metric = Metric(rawValue: raw),
              let date = call.getString("date"), let day = Self.day(from: date),
              let end = Calendar.current.date(byAdding: .day, value: 1, to: day) else {
            call.reject("invalid request")
            return
        }
        if let unit = metric.unit, let type = metric.sampleType as? HKQuantityType {
            cumulative(type: type, unit: unit, start: day, end: end, call: call)
        } else if metric == .sleep {
            let evening = Calendar.current.date(byAdding: .hour, value: -6, to: day) ?? day
            let cutoff = Calendar.current.date(byAdding: .hour, value: 18, to: day) ?? end
            hours(type: metric.sampleType, start: evening, end: cutoff, asleepOnly: true, divisor: 3600, call: call)
        } else {
            hours(type: metric.sampleType, start: day, end: end, asleepOnly: false, divisor: 60, call: call)
        }
    }

    private func cumulative(type: HKQuantityType, unit: HKUnit, start: Date, end: Date, call: CAPPluginCall) {
        let predicate = HKQuery.predicateForSamples(withStart: start, end: end, options: .strictStartDate)
        let query = HKStatisticsQuery(quantityType: type, quantitySamplePredicate: predicate, options: .cumulativeSum) { _, stats, error in
            if let error, (error as? HKError)?.code != .errorNoData {
                call.reject(error.localizedDescription)
                return
            }
            call.resolve(["total": stats?.sumQuantity()?.doubleValue(for: unit) ?? 0])
        }
        store.execute(query)
    }

    private func hours(type: HKSampleType, start: Date, end: Date, asleepOnly: Bool, divisor: Double, call: CAPPluginCall) {
        let predicate = HKQuery.predicateForSamples(withStart: start, end: end, options: [])
        let query = HKSampleQuery(sampleType: type, predicate: predicate, limit: HKObjectQueryNoLimit, sortDescriptors: nil) { _, samples, error in
            if let error, (error as? HKError)?.code != .errorNoData {
                call.reject(error.localizedDescription)
                return
            }
            let spans = (samples ?? [])
                .compactMap { $0 as? HKCategorySample }
                .filter { !asleepOnly || !Self.notAsleep.contains($0.value) }
                .map { (max($0.startDate, start), min($0.endDate, end)) }
            call.resolve(["total": Self.mergedSeconds(spans) / divisor])
        }
        store.execute(query)
    }

    private static func mergedSeconds(_ spans: [(Date, Date)]) -> Double {
        var total = 0.0
        var current: (Date, Date)?
        for span in spans.sorted(by: { $0.0 < $1.0 }) where span.0 < span.1 {
            if let open = current, span.0 <= open.1 {
                current = (open.0, max(open.1, span.1))
            } else {
                if let open = current { total += open.1.timeIntervalSince(open.0) }
                current = span
            }
        }
        if let open = current { total += open.1.timeIntervalSince(open.0) }
        return total
    }

    private static func day(from text: String) -> Date? {
        let parts = text.split(separator: "-").compactMap { Int($0) }
        guard parts.count == 3 else { return nil }
        return Calendar.current.date(from: DateComponents(year: parts[0], month: parts[1], day: parts[2]))
    }
}
