import ExpoModulesCore

public class PoseCameraModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PoseCamera")

    View(PoseCameraView.self) {
      Events("onPose", "onCameraError")

      Prop("active") { (view: PoseCameraView, active: Bool) in
        view.setActive(active)
      }

      Prop("facing") { (view: PoseCameraView, facing: String) in
        view.setFacing(facing == "back" ? .back : .front)
      }

      Prop("skeletonColor") { (view: PoseCameraView, color: UIColor) in
        view.setSkeletonColor(color)
      }
    }
  }
}
