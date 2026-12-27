// Adapt the Expo SDK 55 Swift template for iOS SDK 27's scene lifecycle.
const { withAppDelegate, withInfoPlist } = require("expo/config-plugins");

module.exports = function withIosScene(config) {
  config = withInfoPlist(config, (mod) => {
    mod.modResults.UIApplicationSceneManifest = {
      UIApplicationSupportsMultipleScenes: false,
      UISceneConfigurations: {
        UIWindowSceneSessionRoleApplication: [
          {
            UISceneConfigurationName: "Default",
            UISceneDelegateClassName:
              "$(PRODUCT_MODULE_NAME).TempSceneDelegate",
          },
        ],
      },
    };
    return mod;
  });
  return withAppDelegate(config, (mod) => {
    const source = mod.modResults.contents;
    if (source.includes("class TempSceneDelegate:")) return mod;
    const updated = source.replace(
      /window = UIWindow\(frame: UIScreen\.main\.bounds\)\s+factory\.startReactNative\([\s\S]*?launchOptions: launchOptions\)/,
      "self.initialOptions = launchOptions",
    );
    if (source === updated || !source.includes("var window: UIWindow?"))
      throw Error("Check iOS scene setup against the updated Expo template");
    mod.modResults.contents =
      updated.replace(
        "var window: UIWindow?",
        "var window: UIWindow?\n  var initialOptions: [UIApplication.LaunchOptionsKey: Any]?",
      ) +
      `
class TempSceneDelegate: UIResponder, UIWindowSceneDelegate {
  var window: UIWindow?

  func scene(_ scene: UIScene, willConnectTo session: UISceneSession,
             options connectionOptions: UIScene.ConnectionOptions) {
    guard let scene = scene as? UIWindowScene,
          let app = UIApplication.shared.delegate as? AppDelegate,
          let factory = app.reactNativeFactory else { return }
    let window = UIWindow(windowScene: scene)
    self.window = window
    app.window = window
    factory.startReactNative(withModuleName: "main", in: window, launchOptions: app.initialOptions)
    app.initialOptions = nil
    self.scene(scene, openURLContexts: connectionOptions.urlContexts)
  }

  func scene(_ scene: UIScene, openURLContexts contexts: Set<UIOpenURLContext>) {
    guard let app = UIApplication.shared.delegate as? AppDelegate else { return }
    for context in contexts {
      _ = app.application(UIApplication.shared, open: context.url, options: [:])
    }
  }

  func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
    guard let app = UIApplication.shared.delegate as? AppDelegate else { return }
    _ = app.application(UIApplication.shared, continue: userActivity, restorationHandler: { _ in })
  }
}
`;
    return mod;
  });
};
