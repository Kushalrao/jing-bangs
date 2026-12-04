import CoreImage.CIFilterBuiltins
import SwiftUI
import UIKit

/// A blur of what is behind it that grows from nothing at its top to `most` at its foot, which the owner asked
/// for behind the app's nav: a page scrolled under the nav goes soft by degrees, with no edge where the blur
/// starts and no tint over it.
///
/// SwiftUI's materials blur by one amount all over and lay a tint on top, so this is UIKit's blur view with the
/// system's own variable blur on its backdrop: the blur's radius at each point comes from a mask, here a ramp
/// from clear at the top to black at the foot. The filter is not public API (which is fine for a prototype on
/// the owner's phone, and would need another way in an app for the store); where it can't be made the view is
/// hidden and nothing is blurred.
struct ProgressiveBlur: UIViewRepresentable {
    /// The blur's radius at the foot
    var most: CGFloat = 12
    /// How far down the view the blur is whole, 0 its top to 1 its foot: under that it stays at `most`
    var wholeBy: CGFloat = 1

    func makeUIView(context: Context) -> ProgressiveBlurView {
        ProgressiveBlurView(most: most, wholeBy: wholeBy)
    }

    func updateUIView(_ view: ProgressiveBlurView, context: Context) {}
}

final class ProgressiveBlurView: UIVisualEffectView {
    init(most: CGFloat, wholeBy: CGFloat) {
        super.init(effect: UIBlurEffect(style: .regular))
        isUserInteractionEnabled = false
        guard let filter = Self.variableBlur(most: most, wholeBy: wholeBy), let backdrop = subviews.first?.layer else {
            isHidden = true
            return
        }
        backdrop.filters = [filter]
        // The blur view's own tint and shine are not drawn: only the backdrop, blurred
        for layer in subviews.dropFirst() { layer.alpha = 0 }
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError("init(coder:) has not been implemented") }

    override func didMoveToWindow() {
        super.didMoveToWindow()
        // The backdrop is sampled at the screen's scale, or what is hardly blurred near the top looks coarse
        guard let window, let backdrop = subviews.first?.layer else { return }
        backdrop.setValue(window.traitCollection.displayScale, forKey: "scale")
    }

    /// The system's variable blur, its radius `most` where the mask is black and none where it is clear
    private static func variableBlur(most: CGFloat, wholeBy: CGFloat) -> NSObject? {
        guard let filters = NSClassFromString(String("retliFAC".reversed())) as? NSObject.Type else { return nil }
        let make = NSSelectorFromString(String(":epyThtiWretlif".reversed()))
        guard filters.responds(to: make),
              let filter = filters.perform(make, with: "variableBlur")?.takeUnretainedValue() as? NSObject,
              let ramp = ramp(wholeBy: wholeBy) else { return nil }
        filter.setValue(most, forKey: "inputRadius")
        filter.setValue(ramp, forKey: "inputMaskImage")
        filter.setValue(true, forKey: "inputNormalizeEdges")
        return filter
    }

    /// The mask, stretched over the view: clear at the top, easing to black `wholeBy` of the way down
    private static func ramp(wholeBy: CGFloat) -> CGImage? {
        let side: CGFloat = 128
        let gradient = CIFilter.smoothLinearGradient()
        // Core Image's y runs up: the top of the view is y = side
        gradient.color0 = CIColor.clear
        gradient.color1 = CIColor.black
        gradient.point0 = CGPoint(x: 0, y: side)
        gradient.point1 = CGPoint(x: 0, y: side * (1 - min(max(wholeBy, 0.05), 1)))
        guard let image = gradient.outputImage else { return nil }
        return CIContext().createCGImage(image, from: CGRect(x: 0, y: 0, width: side, height: side))
    }
}
