import AVFoundation
import ExpoModulesCore
import UIKit
import Vision

/// Camera preview that runs Apple Vision body pose on each frame, draws the
/// skeleton on top and sends the joints to JS as `onPose`.
///
/// Joint coordinates are normalized to the upright (portrait) camera image,
/// origin top-left, already mirrored for the front camera so they match what
/// is on screen. All form logic lives in JS.
class PoseCameraView: ExpoView {
  let onPose = EventDispatcher()
  let onCameraError = EventDispatcher()

  private let capture = PoseCapture()
  private let previewLayer = AVCaptureVideoPreviewLayer()
  private let skeletonLayer = CAShapeLayer()
  private let jointsLayer = CAShapeLayer()
  private var active = false
  private var lastJoints: [String: PoseCapture.Joint] = [:]

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    clipsToBounds = true
    backgroundColor = .black

    previewLayer.session = capture.session
    previewLayer.videoGravity = .resizeAspectFill
    layer.addSublayer(previewLayer)

    skeletonLayer.strokeColor = UIColor.white.cgColor // Until the app passes `skeletonColor`.
    skeletonLayer.fillColor = UIColor.clear.cgColor
    skeletonLayer.lineWidth = 4
    skeletonLayer.lineCap = .round
    layer.addSublayer(skeletonLayer)

    jointsLayer.fillColor = UIColor.white.cgColor
    layer.addSublayer(jointsLayer)

    capture.onJoints = { [weak self] joints, timestamp in
      self?.handle(joints: joints, timestamp: timestamp)
    }
    capture.onError = { [weak self] message in
      self?.onCameraError(["message": message])
    }
  }

  deinit {
    capture.stop()
  }

  func setActive(_ value: Bool) {
    active = value
    if value { capture.start() } else { capture.stop() }
  }

  func setSkeletonColor(_ color: UIColor) {
    skeletonLayer.strokeColor = color.cgColor
  }

  func setFacing(_ position: AVCaptureDevice.Position) {
    capture.setPosition(position)
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    previewLayer.frame = bounds
    skeletonLayer.frame = bounds
    jointsLayer.frame = bounds
    CATransaction.commit()
    draw(lastJoints)
  }

  override func didMoveToWindow() {
    super.didMoveToWindow()
    // Stop the camera when the screen goes away, even if JS never set active=false.
    if window == nil { capture.stop() } else if active { capture.start() }
  }

  private func handle(joints: [String: PoseCapture.Joint], timestamp: Double) {
    lastJoints = joints
    draw(joints)
    var payload: [String: [String: Double]] = [:]
    for (name, j) in joints {
      payload[name] = ["x": j.x, "y": j.y, "c": j.c]
    }
    onPose(["joints": payload, "t": timestamp])
  }

  // MARK: - Overlay

  private static let bones: [(String, String)] = [
    ("leftShoulder", "rightShoulder"), ("leftHip", "rightHip"),
    ("leftShoulder", "leftHip"), ("rightShoulder", "rightHip"),
    ("leftShoulder", "leftElbow"), ("leftElbow", "leftWrist"),
    ("rightShoulder", "rightElbow"), ("rightElbow", "rightWrist"),
    ("leftHip", "leftKnee"), ("leftKnee", "leftAnkle"),
    ("rightHip", "rightKnee"), ("rightKnee", "rightAnkle"),
  ]

  /// Maps a normalized image point to view coordinates for aspect-fill.
  private func viewPoint(_ j: PoseCapture.Joint) -> CGPoint {
    let image = capture.imageSize
    guard image.width > 0, image.height > 0, bounds.width > 0 else {
      return CGPoint(x: j.x * bounds.width, y: j.y * bounds.height)
    }
    let scale = max(bounds.width / image.width, bounds.height / image.height)
    let w = image.width * scale
    let h = image.height * scale
    return CGPoint(x: (bounds.width - w) / 2 + j.x * w, y: (bounds.height - h) / 2 + j.y * h)
  }

  private func draw(_ joints: [String: PoseCapture.Joint]) {
    let bonesPath = UIBezierPath()
    for (a, b) in Self.bones {
      guard let ja = joints[a], let jb = joints[b] else { continue }
      bonesPath.move(to: viewPoint(ja))
      bonesPath.addLine(to: viewPoint(jb))
    }
    let dots = UIBezierPath()
    for (_, j) in joints {
      let p = viewPoint(j)
      dots.append(UIBezierPath(arcCenter: p, radius: 5, startAngle: 0, endAngle: .pi * 2, clockwise: true))
    }
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    skeletonLayer.path = bonesPath.cgPath
    jointsLayer.path = dots.cgPath
    CATransaction.commit()
  }
}

/// Owns the capture session and the Vision request. Runs off the main thread;
/// callbacks are delivered on the main queue.
final class PoseCapture: NSObject, AVCaptureVideoDataOutputSampleBufferDelegate, @unchecked Sendable {
  struct Joint {
    let x: Double
    let y: Double
    let c: Double
  }

  let session = AVCaptureSession()
  var onJoints: (@MainActor ([String: Joint], Double) -> Void)?
  var onError: (@MainActor (String) -> Void)?
  /// Size of the upright frames, read on main for the overlay.
  private(set) var imageSize: CGSize = .zero

  private let sessionQueue = DispatchQueue(label: "oevbody.posecamera.session")
  private let videoQueue = DispatchQueue(label: "oevbody.posecamera.video")
  private let output = AVCaptureVideoDataOutput()
  private let request = VNDetectHumanBodyPoseRequest()
  private var position: AVCaptureDevice.Position = .front
  private var configuredPosition: AVCaptureDevice.Position?
  private var lastSent: CFTimeInterval = 0
  /// ~15 updates a second is plenty for rep counting and keeps the JS bridge quiet.
  private let minInterval: CFTimeInterval = 1.0 / 15.0

  private static let names: [VNHumanBodyPoseObservation.JointName: String] = [
    .nose: "nose", .neck: "neck", .root: "root",
    .leftShoulder: "leftShoulder", .rightShoulder: "rightShoulder",
    .leftElbow: "leftElbow", .rightElbow: "rightElbow",
    .leftWrist: "leftWrist", .rightWrist: "rightWrist",
    .leftHip: "leftHip", .rightHip: "rightHip",
    .leftKnee: "leftKnee", .rightKnee: "rightKnee",
    .leftAnkle: "leftAnkle", .rightAnkle: "rightAnkle",
  ]

  func setPosition(_ value: AVCaptureDevice.Position) {
    sessionQueue.async {
      self.position = value
      if self.configuredPosition != nil, self.configuredPosition != value {
        self.configure()
      }
    }
  }

  func start() {
    sessionQueue.async {
      if self.configuredPosition != self.position { self.configure() }
      if !self.session.isRunning, self.configuredPosition != nil { self.session.startRunning() }
    }
  }

  func stop() {
    sessionQueue.async {
      if self.session.isRunning { self.session.stopRunning() }
    }
  }

  private func fail(_ message: String) {
    DispatchQueue.main.async {
      MainActor.assumeIsolated { self.onError?(message) }
    }
  }

  private func configure() {
    guard AVCaptureDevice.authorizationStatus(for: .video) == .authorized else {
      fail("Camera access is off. Turn it on for oevBody in Settings.")
      return
    }
    guard let device = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: position),
          let input = try? AVCaptureDeviceInput(device: device) else {
      fail("No camera available.")
      return
    }
    session.beginConfiguration()
    session.sessionPreset = .hd1280x720
    for i in session.inputs { session.removeInput(i) }
    if session.canAddInput(input) { session.addInput(input) }
    if !session.outputs.contains(output) {
      output.alwaysDiscardsLateVideoFrames = true
      output.videoSettings = [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarFullRange]
      output.setSampleBufferDelegate(self, queue: videoQueue)
      if session.canAddOutput(output) { session.addOutput(output) }
    }
    if let connection = output.connection(with: .video) {
      // Upright portrait frames, mirrored like the preview for the front camera.
      if connection.isVideoRotationAngleSupported(90) { connection.videoRotationAngle = 90 }
      if connection.isVideoMirroringSupported { connection.isVideoMirrored = position == .front }
    }
    session.commitConfiguration()
    configuredPosition = position
  }

  func captureOutput(_ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer, from connection: AVCaptureConnection) {
    let now = CACurrentMediaTime()
    guard now - lastSent >= minInterval, let pixels = CMSampleBufferGetImageBuffer(sampleBuffer) else { return }
    lastSent = now
    let size = CGSize(width: CVPixelBufferGetWidth(pixels), height: CVPixelBufferGetHeight(pixels))

    let handler = VNImageRequestHandler(cvPixelBuffer: pixels, orientation: .up, options: [:])
    var joints: [String: Joint] = [:]
    do {
      try handler.perform([request])
      if let observation = request.results?.first {
        let points = try observation.recognizedPoints(.all)
        for (key, name) in Self.names {
          guard let p = points[key], p.confidence > 0.1 else { continue }
          // Vision uses a bottom-left origin; flip to top-left.
          joints[name] = Joint(x: Double(p.location.x), y: Double(1 - p.location.y), c: Double(p.confidence))
        }
      }
    } catch {
      return
    }
    DispatchQueue.main.async {
      MainActor.assumeIsolated {
        self.imageSize = size
        self.onJoints?(joints, now)
      }
    }
  }
}
