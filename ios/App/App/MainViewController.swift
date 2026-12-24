import Capacitor

class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(UpkeptWidgetPlugin())
        bridge?.registerPluginInstance(UpkeptTabBarPlugin())
        bridge?.registerPluginInstance(UpkeptMotionPlugin())
        bridge?.registerPluginInstance(UpkeptStorePlugin())
        bridge?.registerPluginInstance(UpkeptHealthPlugin())
    }
}
