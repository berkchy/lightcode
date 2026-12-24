use lightcode_android::LightcodeApp;

fn main() -> eframe::Result {
    let options = eframe::NativeOptions::default();
    eframe::run_native(
        "Lightcode",
        options,
        Box::new(|cc| Ok(Box::new(LightcodeApp::new(cc)))),
    )
}
