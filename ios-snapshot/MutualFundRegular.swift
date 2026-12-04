import SwiftUI

/// The word of a fund's name that says its plan: "Regular"
private struct PlanWord: TextAttribute {}

/// Draws a fund's name with its plan's word painted over, from its leading end, by as much as `painted` says:
/// the part reached is in `paint`, and the rest is as the name is
private struct PlanWordPaint: TextRenderer {
    /// How much of the word is painted, 0 to 1
    var painted: CGFloat
    let paint: Color

    var animatableData: CGFloat {
        get { painted }
        set { painted = newValue }
    }

    func draw(layout: Text.Layout, in context: inout GraphicsContext) {
        for line in layout {
            for run in line {
                guard run[PlanWord.self] != nil, painted > 0 else {
                    context.draw(run)
                    continue
                }
                // Room for the letters that reach past the word's own box
                let room = run.typographicBounds.rect.insetBy(dx: -6, dy: -6)
                let reached = room.width * min(painted, 1)
                var plain = context
                plain.clip(to: Path(CGRect(x: room.minX + reached, y: room.minY, width: room.width - reached, height: room.height)))
                plain.draw(run)
                var over = context
                over.clip(to: Path(CGRect(x: room.minX, y: room.minY, width: reached, height: room.height)))
                over.drawLayer { layer in
                    layer.draw(run)
                    layer.blendMode = .sourceIn
                    layer.fill(Path(room), with: .color(paint))
                }
            }
        }
    }
}

/// Paints the plan's word in the name it is put on, by as much as `painted` says, and moves with it from one
/// amount to another: the name is drawn again for every step on the way
private struct PlanWordPainting: ViewModifier, Animatable {
    var painted: CGFloat
    let paint: Color

    var animatableData: CGFloat {
        get { painted }
        set { painted = newValue }
    }

    func body(content: Content) -> some View {
        content.textRenderer(PlanWordPaint(painted: painted, paint: paint))
    }
}

/// A Regular plan's name at the top of its page (Figma 188:13175, on the page 188:13171): "Kotak Flexi Cap Fund -
/// Regular Plan", in the middle, with "Regular" in red, and under it the card that says what that costs
/// (`RegularFundNotice`).
///
/// The name arrives all in its own ink. Once the page is in, red is painted across "Regular" from its leading
/// end, and halfway through that the card comes out of the word: from the middle of the word's foot, at the word's width, moving
/// down to its place 13 under the name and growing to its own size, on the springs the page's pop-ups open on.
/// Its cross sends it back into the word the same way; the word stays red.
///
/// The card reaches over what is under the name, so the name wants to be in front of what follows it
/// (`zIndex`).
struct RegularFundTitle: View {
    /// The fund's name without its plan: "Kotak Flexi Cap Fund"
    let name: String
    /// "View Direct Fund" was tapped
    let onDirect: () -> Void

    /// How much of "Regular" is painted red, 0 to 1
    @State private var painted: CGFloat = 0
    /// The card is up, or on its way out of the word or back into it
    @State private var noticed = false
    /// How far the card has come from the word's foot, 0, to its place, 1, and how far it has grown from the
    /// word's width to its own: each on its own spring, as a card of the page opens out
    @State private var move: CGFloat = 0
    @State private var grow: CGFloat = 0

    private static let paint = Color(hex: 0xEC452D) // Gap: brand/500, the word's red, has no semantic token
    // Gap: Reckless Medium 35/43 has no text style (H2 is Regular 35/51)
    private static let style = GapText("", family: .reckless, medium: true, size: 35, lineHeight: 43, color: ColorScale.contentPrimary).spec
    /// The page's push is in after about half a second; the paint starts a moment later, and takes this long
    private static let arrival: TimeInterval = 0.7
    private static let painting: TimeInterval = 0.5
    // The springs the page's pop-ups open out and go back on (`MutualFundDetailView`)
    private static let openMove = Animation.spring(response: 0.5, dampingFraction: 0.78)
    private static let openGrow = Animation.spring(response: 0.58, dampingFraction: 0.7)
    private static let closeMove = Animation.spring(response: 0.42, dampingFraction: 0.84)
    private static let closeGrow = Animation.spring(response: 0.46, dampingFraction: 0.76)

    var body: some View {
        Text("\(Text(verbatim: name + " - "))\(Text(verbatim: "Regular").customAttribute(PlanWord()))\(Text(verbatim: " Plan"))") // ds-lint-ignore: no_raw_text (one word of the name carries a mark, which DsText has no way to give)
            .modifier(DsTextStyle(spec: Self.style))
            .foregroundStyle(ColorScale.contentPrimary)
            .modifier(PlanWordPainting(painted: painted, paint: Self.paint))
            .multilineTextAlignment(.center)
            .fixedSize(horizontal: false, vertical: true)
            .accessibilityLabel("\(name), Regular plan")
            .accessibilityAddTraits(.isHeader)
            .frame(maxWidth: .infinity)
            .overlayPreferenceValue(Text.LayoutKey.self) { layouts in
                GeometryReader { box in
                    if noticed, let word = Self.word(in: layouts, box) {
                        // 188:13572: 23 from the screen's leading edge and 22 from its trailing, where the name
                        // is 29 from both, and 13 under the name
                        let lead: CGFloat = -6
                        let width = box.size.width + 13
                        let rest = box.size.height + 13
                        // At the word: as wide as it is, its top at the word's foot
                        let small = min(1, word.width / width)
                        RegularFundNotice(onClose: close, onDirect: onDirect)
                            .frame(width: width)
                            .scaleEffect(small + (1 - small) * grow, anchor: UnitPoint(x: (word.midX - lead) / width, y: 0))
                            .opacity(min(1, max(grow, 0) / 0.3))
                            .offset(x: lead, y: word.maxY + (rest - word.maxY) * move)
                            .onAppear {
                                withAnimation(Self.openMove) { move = 1 }
                                withAnimation(Self.openGrow) { grow = 1 }
                            }
                    }
                }
            }
            .task {
                try? await Task.sleep(for: .seconds(Self.arrival))
                guard !Task.isCancelled else { return }
                withAnimation(.easeInOut(duration: Self.painting)) { painted = 1 }
                // The card starts out halfway through the paint, not after it
                try? await Task.sleep(for: .seconds(Self.painting / 2))
                guard !Task.isCancelled else { return }
                noticed = true
            }
    }

    /// Where "Regular" is in the name's box
    private static func word(in layouts: [Text.LayoutKey.AnchoredLayout], _ box: GeometryProxy) -> CGRect? {
        var word: CGRect?
        for name in layouts {
            let origin = box[name.origin]
            for line in name.layout {
                for run in line where run[PlanWord.self] != nil {
                    let place = run.typographicBounds.rect.offsetBy(dx: origin.x, dy: origin.y)
                    word = word?.union(place) ?? place
                }
            }
        }
        return word
    }

    /// Sends the card back into the word, and takes it away once it is there
    private func close() {
        guard noticed, grow > 0 else { return }
        Haptics.tap()
        withAnimation(Self.closeGrow) { grow = 0 }
        withAnimation(Self.closeMove, completionCriteria: .removed) {
            move = 0
        } completion: {
            if move == 0 { noticed = false }
        }
    }
}

/// The card under a Regular plan's name (Figma 188:13572), 170 tall: "Regular fund costs more", a line on why,
/// "Direct Fund Available" and a black pill, "View Direct Fund", which opens the same fund's Direct plan. A
/// round cross at its top trailing corner puts it away. The copy is the frame's, as written.
struct RegularFundNotice: View {
    let onClose: () -> Void
    let onDirect: () -> Void

    private static let availableInk = Color(hex: 0xB47E00) // Gap: accent-yellow/500 has no semantic token

    var body: some View {
        Surface(surface: .surfaceWidget, radius: .radius27, border: .borderSubtle, shadow: .token(.shadow2)) {
            VStack(alignment: .leading, spacing: 0) {
                // 188:13577
                DsText("Regular fund costs more", variant: .h6)
                    .fixedSize()
                // 188:13575, 288 across. Gap: P5 on the 19 pt line this file gives it (the token's line is 21)
                GapText("Regular plans come with higher exit fee than there direct plans.", family: .walsheim, medium: false, size: 13, lineHeight: 19, color: ColorScale.contentTertiary)
                    .fixedSize(horizontal: false, vertical: true)
                    .frame(width: 288, alignment: .leading)
                    .padding(.top, 1) // Gap: 1 under the title, no spacing token
                // 188:13588
                GapText("Direct Fund Available", family: .walsheim, medium: false, size: 13, lineHeight: 19, color: Self.availableInk)
                    .fixedSize()
                    .padding(.top, SpacingScale.spaceMdLg)
                // 188:13578: the pill, 158 × 39, with Shadow/3
                Button {
                    Haptics.tap()
                    onDirect()
                } label: {
                    Surface(surface: .surfaceInverse, shape: .capsule, shadow: .token(.shadow3)) {
                        Stack(direction: .horizontal, gap: .spaceSm, paddingHorizontal: .spaceLg, paddingVertical: .spaceMd, alignment: .center) {
                            // Gap: P4 on the 21 pt line this file gives it (the token's line is 23)
                            GapText("View Direct Fund", family: .walsheim, medium: false, size: 15, lineHeight: 21, color: ColorScale.contentOnColor)
                                .fixedSize()
                            Image("MFRegularChevron")
                                .accessibilityHidden(true)
                        }
                    }
                }
                .buttonStyle(.plain)
                .padding(.top, 6) // Gap: 6 under "Direct Fund Available", no spacing token
            }
            .padding(.leading, SpacingScale.spaceLg)
            .padding(.top, SpacingScale.spaceLg)
            .padding(.bottom, 16) // Gap: 16 under the pill, edge included; no spacing token
            .frame(maxWidth: .infinity, alignment: .leading)
            .overlay(alignment: .topTrailing) {
                // 188:13584: the cross on its pale round, 27 across, 13 in from the top and the trailing edge; its
                // tap target is 44
                Button(action: onClose) {
                    Image("MFRegularClose")
                        .frame(width: 44, height: 44)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .padding(.top, 4.5) // Gap: the 44 pt tap target puts the 27 pt round 13 from the top, no spacing token
                .padding(.trailing, 4.5) // Gap: and 13 from the trailing edge, no spacing token
                .accessibilityLabel("Close")
            }
        }
        // A tap on the card is the card's: it doesn't reach the page under it
        .contentShape(Rectangle())
        .onTapGesture {}
        .accessibilityElement(children: .contain)
    }
}
