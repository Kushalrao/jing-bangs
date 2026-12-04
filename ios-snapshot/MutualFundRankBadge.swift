import SwiftUI
import UIKit

/// The fund's rank and score on a fund's page. As it now stands it is Figma `sub7vIn6sMBlHb4SIWHyek` node
/// 917:6334: a soft wheel, open in the middle, with the rank at its top between "FUND" and "RANK", and in its
/// opening "SCORE", the score and a half ring, filled for as much of it as the score is of five (`FundDial.Wheel`,
/// `FundDial.ScoreArc`). What it does is as it was: it ripples in, a tap opens what the page has for it, a drag
/// round its outer part turns through the ranks, and it is shown three ways.
///
/// What follows is the watch's dial it took the place of, which is still drawn where the dial is a picture
/// (`FundDial.Still` without `worded`), and whose places the wheel's parts keep when zoomed and taken apart.
///
/// Node 433:5154, which took the place
/// of the badge of discs, 379:19118, 200 × 218: a watch's dial. A white dial with a minute track round its rim
/// (a tick at every minute, and the minutes in fives in a squared, extended face), ten enamelled hour markers in
/// their own colours on polished frames (none at twelve or at three), "SWISS MADE" in small letters round its
/// foot, and a hole at its middle. On it: the fund's rank, a heavy slab numeral at twelve; its score under that;
/// and round a point a little under the dial's middle, a ring open at the top, white inside a grey edge, with
/// as much of it lime, from its leading end round its foot, as the score is of five.
///
/// The frame makes this of pictures (the dial and the rank's numeral) and vectors (the ring). Here all of it is
/// drawn: every part's place, size and colour is measured off the frame's picture of the dial (1254 px across)
/// and its render of the whole at four times its size, and the rank's "1" is the picture's own outline, traced.
/// The owner asked for the dial's lettering in GT Walsheim Medium: a rank other than 1, the score, "FUND RANK",
/// "SCORE" and "SWISS MADE".
///
/// As the page comes in, the dial comes in as the badge did, a ripple going inwards: the dial, then its markers,
/// then the ring, then the lime going round as the score rolls in, and last the rank, in the system's changing
/// numbers when it is more than the frame's "1". A light tick goes with each, and a firmer one with the rank.
///
/// A tap takes the ripple back to the bare dial and flips it to its other side, "by advisory" (375:17798); a tap
/// there flips it back and ripples in again. A sideways drag that starts inside the markers turns it over with
/// the finger.
///
/// The dial's outer part, its markers and minute track, is the rank, and its ring is the score. A drag round the
/// outer part turns through the ranks, one for every hour gone round (clockwise to the next rank down the list,
/// back to the one before), with a tick at each: the rank at twelve changes, and `onTurn` is told, for the page
/// to show the fund that stands there. The outer part goes round with the finger, the minute track and the
/// markers with it, and on letting go settles on the hour of the rank turned to; past the first or the last rank
/// it gives only a little, and goes back. The rank stays at twelve and the ring and score in their place: a
/// marker that comes round under the rank is not drawn while it is there.
///
/// The dial is shown three ways (`Showing`), and goes from one to another as one thing. The page's two tabs
/// show the first and the last; the middle one was the "For you" tab's, which the page no longer has:
/// - `rank`, under "Market": the dial above.
/// - `score` (454:10539, 218 × 218): the dial zoomed into its ring. The face grows about the
///   ring until its markers and its rank are past the rim and gone, leaving a plain disc; the ring grows to fill
///   that disc, turning as it does so that it is open at its foot; and a finer minute track, with nothing but
///   ticks on it, comes in round the rim. The frame makes the track of a picture of another watch's dial, of
///   which only the rim shows; here it is drawn.
/// - `parts`, under "Research" (454:10528, 364 × 321): the dial tilted back and taken apart, each part under the
///   last: the face with its markers and the rank, the minute track as a ring of ticks, the ring with its lime, a
///   glass disc carrying the score, and a base. The frame has this as one picture; here every part is one of the
///   dial's own, tilted, so that it is the same dial that comes apart. It comes apart in two goes: the whole dial
///   tilts back first, its ring and score still on its face, and then the parts under the face come out from
///   behind it one after the other, each sooner after the last and quicker to its place (`takeApart`).
struct FundRankBadge: View {
    /// What of the dial is shown
    enum Showing: Equatable {
        /// The whole dial: the rank at twelve, the score and its ring
        case rank
        /// Zoomed into the ring: the score alone
        case score
        /// Tilted back and taken apart
        case parts

        /// What the fund page's tabs show: "Market" and "Research", in that order. The page has no tab for
        /// `score` since "For you" was taken off it
        static func under(tab: Int) -> Showing {
            tab == 1 ? .parts : .rank
        }

        /// How tall the dial is, in its 364 across
        var height: CGFloat { self == .parts ? 321 : 218 }
    }

    var rank = "1"
    /// The fund's score, of five
    var score = 3.7
    /// How many ranks there are to turn through
    var ranks = 1
    var showing = Showing.rank
    /// A tap on the whole dial, where the page has something for it to open. Without it, a tap flips the dial
    var onTap: (() -> Void)?
    /// The dial has been turned to another rank
    var onTurn: (Int) -> Void = { _ in }

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    /// How far the dial has come in: 0 nothing, 1 the dial, 2 its markers, 3 the ring, 4 the lime and the score,
    /// 5 the rank
    @State private var stage = 0
    /// How far the coin has turned about its upright, in degrees: half a turn each flip
    @State private var turn: Double = 0
    /// How far the coin is lifted off the page, 0 to 1: most when it is edge on, halfway through a flip
    @State private var lift: CGFloat = 0
    /// A sideways drag is turning the coin: where it was when the drag began
    @State private var dragFrom: Double?
    /// The drag has the coin past edge on, where it would land on its other side
    @State private var pastEdge = false
    /// A tap's ripple back, flip and ripple in are under way, and another tap waits for them
    @State private var busy = false
    /// How many of the rank's digits are in: all of them, with the ranks either side of it on the wheel, from
    /// `FundDial.allDigits`
    @State private var digitsShown = 0
    /// The ranks are written round the wheel in order (`FundDial.RankRing`): the rank that was at the wheel's top
    /// when it had been turned `ringSpin`, which is where every other one is counted from; and the rank last
    /// given, for a rank that changes without a turn
    @State private var ringRank: Int?
    @State private var ringSpin: Double = 0
    @State private var seenRank = 0
    /// A finger is on the dial, turning it or turning it over: it is larger while it is, and goes a little the
    /// way the finger has gone (`drift`)
    @State private var held = false
    @State private var drift = CGSize.zero
    /// Which letting go the dial is landing from, for the tick as it lands
    @State private var landing = 0
    /// The coin shows its other side, "by advisory"
    @State private var onBack = false
    /// A drag round the outer part is turning through the ranks: the rank it began at, how far round the finger
    /// has gone since, in degrees, where round the dial it was last, and the rank last turned to
    @State private var turnFrom: Int?
    @State private var turnedBy: Double = 0
    @State private var turnLast: Double = 0
    @State private var turnedTo = 0
    /// How far round the outer part has been turned, in degrees, and where it was when the drag began
    @State private var spin: Double = 0
    @State private var spinFrom: Double = 0
    /// Taken apart, how many of the parts under the face are out from it (`FundDial.Places`); none while the dial
    /// is shown any other way, so that it is the tilted dial that the tab first brings
    @State private var apart = 0
    /// Which taking apart is under way, for one left unfinished to stop
    @State private var apartRun = 0

    /// The frame's picture of the dial is 200 × 200, 9 under the top of the frame's 218
    static let side: CGFloat = 200
    private static let headroom: CGFloat = 9
    /// The dial taken apart is 364 across (454:10528): the room the dial has, whichever way it is shown
    static let across: CGFloat = 364

    /// How far the ripple has come, for what is drawn: all of it when the dial is zoomed or apart
    private var reached: Int { showing == .rank ? stage : 5 }
    /// Where the dial's parts are, as it is shown
    private var places: FundDial.Places { FundDial.Places(showing, apart: apart) }

    /// How much larger the dial is while a finger is on it, and how it grows and goes back
    static let heldScale: CGFloat = 1.2
    private static let heldChange = Animation.spring(response: 0.42, dampingFraction: 0.82)
    /// How far the dial goes with the finger: a fifth as far as the finger has gone, and no further than 28
    static let driftShare: CGFloat = 0.2
    static let driftMost: CGFloat = 28

    /// Where the dial is, off its place, for a finger that has gone `moved` since the drag began
    static func drift(for moved: CGVector) -> CGSize {
        let far = hypot(moved.dx, moved.dy)
        guard far > 0.01 else { return .zero }
        let reach = min(far * driftShare, driftMost) / far
        return CGSize(width: moved.dx * reach, height: moved.dy * reach)
    }

    /// The dial goes with the finger while it is held
    private func drifted(_ moved: CGVector) {
        guard held else { return }
        var still = Transaction()
        still.disablesAnimations = true
        withTransaction(still) { drift = Self.drift(for: moved) }
    }

    /// Let go, it is back in its place and at its size, and as it lands there, one soft tick. That tick is the
    /// only one letting go gives: picked up again before it has landed, the dial has none for this letting go
    private func released() {
        guard held else { return }
        landing += 1
        let mine = landing
        withAnimation(Self.heldChange) {
            held = false
            drift = .zero
        } completion: {
            guard mine == landing, !held else { return }
            Haptics.settle()
        }
    }
    private static let layerIn = Animation.spring(response: 0.55, dampingFraction: 0.68)
    private static let gaugeIn = Animation.spring(response: 0.8, dampingFraction: 0.86)
    private static let rankIn = Animation.spring(response: 0.5, dampingFraction: 0.82)
    /// How long after one layer the next starts
    private static let beat = 0.11

    var body: some View {
        CoinFaces(angle: turn, front: front, back: back)
            .frame(width: Self.side, height: Self.side)
            .scaleEffect(1 + 0.08 * lift)
            // A little larger while a finger is on it, as the owner asked, about its own middle, and back on
            // letting go. And it goes a little the way the finger has gone
            .scaleEffect(held ? Self.heldScale : 1, anchor: UnitPoint(x: FundDial.middle.x / Self.side, y: FundDial.middle.y / Self.side))
            .offset(drift)
            .animation(Self.heldChange, value: held)
            .rotation3DEffect(.degrees(turn), axis: (x: 0, y: 1, z: 0), anchor: UnitPoint(x: FundDial.middle.x / Self.side, y: FundDial.middle.y / Self.side), perspective: 0.45)
            .contentShape(Circle())
            .onTapGesture {
                if let onTap {
                    guard !busy, !onBack, stage == 5 else { return }
                    onTap()
                } else {
                    toss()
                }
            }
            // A sideways drag that starts inside the markers turns the coin over with the finger; a drag up or
            // down there is the page's scroll's
            .background(DialDragAttach(
                begins: { place, way in showing == .rank && !Self.onOuterPart(place) && abs(way.dx) > abs(way.dy) * 1.2 },
                onChanged: { _, moved in
                    dragged(moved.dx)
                    drifted(moved)
                },
                onEnded: letGo
            ))
            // A drag round the outer part turns through the ranks; one in or out across it is the page's scroll's
            .background(DialDragAttach(
                begins: { place, way in showing == .rank && Self.onOuterPart(place) && Self.goesRound(way, at: place) },
                onChanged: { place, moved in
                    turned(to: place)
                    drifted(moved)
                },
                onEnded: { _, _ in turnLetGo() }
            ))
            // Only the whole dial is tapped, flipped and turned
            .allowsHitTesting(showing == .rank)
            .padding(.top, Self.headroom)
            // The dial's own 200 is at the top of its room; zoomed, it fills the 218, and apart, its parts go
            // down to 321
            .frame(width: Self.across, height: showing.height, alignment: .top)
            .onAppear(perform: comeIn)
            .onAppear {
                // The ring is counted from the rank the dial opens on
                if ringRank == nil {
                    ringRank = Int(rank) ?? 1
                    ringSpin = spin
                    seenRank = Int(rank) ?? 1
                }
            }
            .onAppear {
                // A page that opens with the dial apart has all of it out
                if showing == .parts { apart = 4 }
            }
            .onChange(of: showing) {
                // Apart: the dial has tilted back, and its parts come out from under it; any other way, they are
                // back in it
                apartRun += 1
                if showing == .parts { takeApart() } else { apart = 0 }
            }
            .onChange(of: showing) {
                // Zoomed or apart, it is the dial's own side that is shown: a coin left on its other side is
                // turned back, with all of the dial in
                guard showing != .rank, onBack || stage < 5 else { return }
                onBack = false
                busy = false
                dragFrom = nil
                turn = (turn / 360).rounded() * 360
                lift = 0
                stage = 5
                digitsShown = FundDial.allDigits
            }
            .onChange(of: rank) {
                // Turned to another rank while the dial is in: all of its digits are
                if stage == 5 { digitsShown = FundDial.allDigits }
                // A rank given without a turn (another fund's page): once any turn's own ranks have come, the
                // ring is set to it
                seenRank = Int(rank) ?? 1
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) { settleRing() }
            }
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(onBack ? "By advisory" : showing == .score ? "Fund score \(String(format: "%.1f", score)) of 5" : "Fund rank \(rank) of \(ranks), score \(String(format: "%.1f", score)) of 5")
            .accessibilityAddTraits(showing == .rank ? .isButton : [])
            .accessibilityHint(showing == .rank ? (onTap == nil ? "Flips the dial." : "Opens the fund's rank and review.") + " Swipe up or down for the next or the last rank" : "")
            .accessibilityAdjustableAction { way in
                guard let now = Int(rank) else { return }
                let next = min(max(now + (way == .increment ? 1 : -1), 1), max(ranks, 1))
                guard next != now else { return }
                onTurn(next)
                withAnimation(Self.detent) { spin += Double(next - now) * Self.turnStep }
            }
    }

    /// 375:17798: the coin's other side, 188 across: a disc of #E5D3CD inside a rim of #CABFBB 3 thick, a disc of
    /// #DCD5D4 162 across on it with a faint shadow, and "by advisory" over two lines in the middle. It is a
    /// hair smaller than the dial (190); the coin changes size while it is edge on, where it cannot be seen.
    private var back: some View {
        ZStack {
            Self.backGround
            Self.backDisc
                .clipShape(Circle())
                .frame(width: 162, height: 162)
                .shadow(color: Color.black.opacity(0.05), radius: 50, x: 0, y: 4) // Gap: the frame's 0 4 100 at 5% inside the coin. ds-lint-ignore: no_raw_shadow
            // Gap: Merriweather Medium 27 in the frame, which the app does not have; Reckless Medium 27 on its
            // 34 pt line here, which has no text style
            GapText("by\nadvisory", family: .reckless, medium: true, size: 27, lineHeight: 34, color: Self.backInk)
                .multilineTextAlignment(.center)
                .fixedSize()
                .offset(x: 0.5)
        }
        .frame(width: 188, height: 188)
        .clipShape(Circle())
        .overlay(Circle().strokeBorder(Self.backRim, lineWidth: 3)) // Gap: the rim is 3 thick, not the hairline
        .position(FundDial.middle)
    }

    private static let backGround = Color(hex: 0xE5D3CD) // Gap: #E5D3CD, the coin's back, is unbound
    private static let backDisc = Color(hex: 0xDCD5D4) // Gap: #DCD5D4, the disc on the coin's back, is unbound
    private static let backRim = Color(hex: 0xCABFBB) // Gap: #CABFBB, the back's rim, is unbound
    private static let backInk = Color(hex: 0x5C5755) // Gap: #5C5755, "by advisory", is unbound

    // MARK: The dial's side

    /// The wheel, its words, the half ring with its fill, the score and the rank (917:6334), each in once the
    /// ripple has reached it, and each where the way the dial is shown has it (`FundDial.Places`). Under them are
    /// the parts only the other two ways show: the base and the glass disc of the dial taken apart, and the finer
    /// minute track of the dial zoomed.
    private var front: some View {
        let at = places
        let middle = UnitPoint(x: FundDial.middle.x / Self.side, y: FundDial.middle.y / Self.side)
        return ZStack(alignment: .topLeading) {
            // The base, and the hole in it
            FundDial.Slab(radius: FundDial.base.radius, squash: at.base.squash, wall: at.base.wall, top: FundDial.Ink.base, hole: FundDial.base.hole)
                .scaleEffect(at.base.scale)
                .opacity(at.base.shown)
                .position(at.base.middle)
            // The glass disc the score is on
            FundDial.Slab(radius: FundDial.glass.radius, squash: at.glass.squash, wall: at.glass.wall, top: FundDial.Ink.glass, hole: nil)
                .scaleEffect(at.glass.scale)
                .opacity(at.glass.shown)
                .position(at.glass.middle)
            // The finer minute track: whole round the zoomed dial, and a ring of ticks, seen at its sides, in
            // the dial taken apart
            FundDial.Rim(ground: at.rimGround, sides: at.rimSides)
                .scaleEffect(x: at.rim.scale, y: at.rim.scale * at.rim.squash)
                .opacity(at.rim.shown)
                .position(at.rim.middle)
            // The plain disc the zoomed dial's ring is on
            Ellipse()
                .fill(FundDial.Ink.disc)
                .frame(width: at.disc.width, height: at.disc.height)
                .opacity(at.discShown)
                .modifier(Layer(shown: reached > 0))
                .position(at.disc.middle)
            // 917:6335: the shadow the whole wheel casts on the page, and into its own opening
            FundDial.WheelCast()
                .opacity(at.faceShade)
                .modifier(Layer(shown: reached > 0))
            // The face's edge, once it is tilted
            FundDial.Slab(radius: FundDial.wheel.outer, squash: at.face.squash, wall: at.faceWall, top: FundDial.Ink.dial, hole: nil)
                .scaleEffect(at.face.scale)
                .opacity(at.faceWall > 0.01 ? at.face.shown : 0)
                .position(at.face.middle)
            // The outer part, which goes round with a turn: the wheel, whose colours go round with it; the line
            // and the shade at its edges, which stay; its words; and the rank at its top
            ZStack(alignment: .topLeading) {
                FundDial.Wheel(fallen: FundDial.fallen(rank: rank))
                    .animation(FundDial.toneChange, value: FundDial.fallen(rank: rank))
                    .rotationEffect(.degrees(spin), anchor: middle)
                    .modifier(Layer(shown: reached > 0))
                FundDial.WheelEdge()
                    .modifier(Layer(shown: reached > 0))
                // 917:6340: "FUND" and "RANK" either side of the rank, in with the ripple's second step
                FundDial.Letters(letters: FundDial.rankLetters, tall: FundDial.rankLettersTall, ink: ColorScale.contentTertiary)
                    .opacity(at.words)
                    .modifier(Layer(shown: reached > 1))
                // 917:6337: "SCORE" over the score, which comes with it and keeps its place as the dial is turned
                FundDial.Letters(letters: FundDial.scoreLetters, tall: FundDial.scoreLettersTall, ink: FundDial.Ink.word)
                    .opacity(reached > 3 ? at.words : 0)
                rankView
            }
            .frame(width: Self.side, height: Self.side)
            // Zoomed, it grows about the ring until it is past the disc and gone
            .scaleEffect(at.faceZoom, anchor: UnitPoint(x: FundDial.arcMiddle.x / Self.side, y: FundDial.arcMiddle.y / Self.side))
            .opacity(at.face.shown)
            .scaleEffect(x: at.face.scale, y: at.face.scale * at.face.squash, anchor: middle)
            .position(x: Self.side / 2 + at.face.middle.x - FundDial.middle.x, y: Self.side / 2 + at.face.middle.y - FundDial.middle.y)
            .mask {
                Ellipse()
                    .frame(width: at.faceWindow.width, height: at.faceWindow.height)
                    .position(at.faceWindow.middle)
            }
            ring(at)
                .modifier(Layer(shown: reached > 2))
            scoreView(at)
        }
        .frame(width: Self.side, height: Self.side)
    }

    /// How long the dial is given to tilt back before its first part comes out, how long after that the next
    /// comes, and how much sooner each one after it does: each part is out quicker than the last
    private static let tiltTime = 0.46
    private static let partGap = 0.24
    private static let partQuickens = 0.7

    /// The dial is tilting back (the tab's own motion); once it has, the parts under its face come out one after
    /// the other, the ring of ticks, the ring, the glass disc with the score and the base, each sooner after the
    /// last and quicker to its place, with a tick that grows firmer
    private func takeApart() {
        let run = apartRun
        if reduceMotion {
            apart = 4
            return
        }
        Haptics.prepare()
        var at = Self.tiltTime, gap = Self.partGap
        for part in 1...4 {
            let quick = pow(Self.partQuickens, Double(part - 1))
            DispatchQueue.main.asyncAfter(deadline: .now() + at) {
                guard run == apartRun else { return }
                Haptics.beat(strength: 0.3 + 0.15 * Double(part))
                withAnimation(.spring(response: 0.3 + 0.26 * quick, dampingFraction: 0.76)) { apart = part }
            }
            at += gap
            gap *= Self.partQuickens
        }
    }

    /// A layer of the dial coming in: from a little small, about the dial's middle
    private struct Layer: ViewModifier {
        let shown: Bool

        func body(content: Content) -> some View {
            content
                .scaleEffect(shown ? 1 : 0.84, anchor: UnitPoint(x: FundDial.middle.x / FundRankBadge.side, y: FundDial.middle.y / FundRankBadge.side))
                .opacity(shown ? 1 : 0)
        }
    }

    /// 917:6338: the half ring under the score, and the fill in it, as much of the ring as the score is of five,
    /// which goes round from its leading end as the score comes in. Zoomed it is wider and open at its foot, with
    /// the same share of it filled.
    private func ring(_ at: FundDial.Places) -> some View {
        let its = at.ring
        // With none of it filled yet, all of the ring is its pale ground
        let filled = reached > 3 ? its.sweep * FundDial.share(score: score) : 0
        return FundDial.ScoreArc(inner: its.inner, outer: its.outer, from: its.from, sweep: its.sweep, fillAt: its.fillAt, growsBack: its.fillGrowsBack, filled: filled, good: FundDial.good(score: score), shadow: its.shadow)
            .animation(FundDial.toneChange, value: FundDial.good(score: score))
            .frame(width: Self.side, height: Self.side)
            .scaleEffect(x: its.place.scale, y: its.place.scale * its.place.squash)
            .position(its.place.middle)
    }

    /// 917:6339: the score, which rolls in from nothing as the ring fills
    private func scoreView(_ at: FundDial.Places) -> some View {
        // Gap: GT Walsheim Medium 20, as the frame has it; no text style
        Text(verbatim: String(format: "%.1f", reached > 3 ? score : 0)) // ds-lint-ignore: no_raw_text
            .font(.custom(FundDial.rankFace, fixedSize: FundDial.scoreSize)) // ds-lint-ignore: no_hand_set_type
            .foregroundStyle(FundDial.Ink.score)
            .contentTransition(.numericText(value: reached > 3 ? score : 0))
            .fixedSize()
            .opacity(reached > 3 ? at.score.shown : 0)
            // Zoomed, it is gone before the ring has grown under it, and back once the ring is small again
            .animation(showing == .score ? .easeOut(duration: 0.14) : .easeOut(duration: 0.3).delay(0.2), value: showing == .score)
            // Zoomed, it goes out with the face; apart, it is on the glass disc
            .scaleEffect(x: at.score.scale, y: at.score.scale * at.score.squash)
            .position(at.score.middle)
    }

    /// 917:6336: the rank, at the wheel's top between its two words. The ranks are as if written round the wheel
    /// in order, an hour apart (`FundDial.RankRing`): turned, the rank at the top goes round with the wheel and
    /// the next comes to the top from the other side. Coming in, its digits come one after the other as digits
    /// typed in do.
    private var rankView: some View {
        FundDial.RankRing(
            turned: spin - ringSpin, anchor: ringRank ?? Int(rank) ?? 1, ranks: ranks,
            digits: showing == .rank ? digitsShown : FundDial.allDigits
        )
    }

    /// The ring's rank is the one given: after a rank that came without a turn, the ring is counted from it
    private func settleRing() {
        guard turnFrom == nil else { return }
        let top = min(max((ringRank ?? seenRank) + Int(((spin - ringSpin) / Self.turnStep).rounded()), 1), max(ranks, 1))
        guard top != seenRank else { return }
        ringRank = seenRank
        ringSpin = spin
    }

    /// The rank's digits in, one after the other
    private func showDigits() {
        if reduceMotion {
            digitsShown = FundDial.allDigits
            return
        }
        for place in 0..<rank.count {
            DispatchQueue.main.asyncAfter(deadline: .now() + Self.digitLag * Double(place)) {
                guard stage == 5 else { return }
                if place > 0 { Haptics.tabInner() }
                // With the last of them, all are in
                withAnimation(Self.rankIn) { digitsShown = place + 1 == rank.count ? FundDial.allDigits : place + 1 }
            }
        }
    }

    /// How long after one digit of the rank the next comes
    private static let digitLag = 0.28

    private func comeIn() {
        guard stage == 0 else { return }
        if reduceMotion {
            stage = 5
            digitsShown = FundDial.allDigits
            return
        }
        Haptics.prepare()
        // The page's push is under way; the ripple starts as it lands
        ripple(from: 0, after: 0.3)
    }

    /// The layers from `first` in, each in turn, and then the rank; the last of it is done `ripple(from:after:)`'s
    /// return in seconds after it starts
    @discardableResult
    private func ripple(from first: Int, after start: Double) -> Double {
        for place in first..<4 {
            DispatchQueue.main.asyncAfter(deadline: .now() + start + Self.beat * Double(place - first)) {
                Haptics.beat(strength: 0.25 * Double(place + 1))
                // The lime takes its time going round
                withAnimation(place == 3 ? Self.gaugeIn : Self.layerIn) { stage = place + 1 }
            }
        }
        let rankAt = start + Self.beat * Double(4 - first) + 0.12
        DispatchQueue.main.asyncAfter(deadline: .now() + rankAt) {
            Haptics.lift()
            withAnimation(Self.rankIn) { stage = 5 }
            showDigits()
        }
        return rankAt + 0.5
    }

    /// A tap on the dial: the ripple goes back (the rank, then the lime and the score, the ring and the markers,
    /// until only the bare dial is left, a coin), and the coin flips over to its other side, "by advisory". A tap
    /// on that side flips it back, and once it lands the ripple comes in again.
    private func toss() {
        guard !busy, onBack || stage == 5 else { return }
        busy = true
        Haptics.prepare()
        Haptics.tap()
        if reduceMotion {
            // No turn: the side changes in place
            onBack.toggle()
            turn += 180
            busy = false
            return
        }
        if onBack {
            // Over to the dial's side, and the ripple in once it lands
            flipOver()
            DispatchQueue.main.asyncAfter(deadline: .now() + Self.flipTime) {
                Haptics.settle()
                onBack = false
                let done = ripple(from: 1, after: 0.02)
                DispatchQueue.main.asyncAfter(deadline: .now() + done) { busy = false }
            }
            return
        }
        // Back: the rank, then the lime, the ring and the markers, as the ripple came in but the other way
        let back = 0.08
        rippleBack(every: back)
        // The flip, once the dial is bare
        let flipAt = back * 4 + 0.12
        DispatchQueue.main.asyncAfter(deadline: .now() + flipAt) { flipOver() }
        DispatchQueue.main.asyncAfter(deadline: .now() + flipAt + Self.flipTime) {
            Haptics.settle()
            onBack = true
            busy = false
        }
    }

    /// The coin turns half a turn about its upright, lifting a little as it goes
    private func flipOver() {
        Haptics.expand()
        withAnimation(Self.flip) { turn += 180 }
        withAnimation(.easeOut(duration: Self.flipTime / 2)) { lift = 1 }
        DispatchQueue.main.asyncAfter(deadline: .now() + Self.flipTime / 2) {
            withAnimation(.easeIn(duration: Self.flipTime / 2)) { lift = 0 }
        }
    }

    // MARK: Turned through the ranks

    /// The outer part, where a drag turns through the ranks: from just outside the ring to a little past the
    /// dial's edge, for a finger
    private static let outerPart: ClosedRange<CGFloat> = 56...108
    /// How far round the finger goes for one rank: an hour
    private static let turnStep = 30.0

    /// A place on the dial's 200 × 200 is on its outer part
    static func onOuterPart(_ place: CGPoint) -> Bool {
        outerPart.contains(hypot(place.x - FundDial.middle.x, place.y - FundDial.middle.y))
    }

    /// The finger, there, is going round the dial more than in or out across it
    static func goesRound(_ way: CGVector, at place: CGPoint) -> Bool {
        let out = CGVector(dx: place.x - FundDial.middle.x, dy: place.y - FundDial.middle.y)
        let far = max(hypot(out.dx, out.dy), 1)
        let across = abs(way.dx * out.dx + way.dy * out.dy) / far
        let round = abs(way.dx * out.dy - way.dy * out.dx) / far
        return round > across * 0.8
    }

    /// How far round the dial a place is, in degrees from the top, clockwise
    static func round(_ place: CGPoint) -> Double {
        Double(atan2(place.x - FundDial.middle.x, -(place.y - FundDial.middle.y))) * 180 / .pi
    }

    /// The rank a turn of `degrees` from `rank` comes to, among `ranks`: one for every hour, and no further than
    /// the first or the last
    static func rank(from rank: Int, turnedBy degrees: Double, of ranks: Int) -> Int {
        min(max(rank + Int((degrees / turnStep).rounded()), 1), max(ranks, 1))
    }

    /// How far the outer part goes for a turn of `degrees` from `rank`: with the finger between the first rank
    /// and the last, and only a fifth as far past either
    static func resisted(_ degrees: Double, from rank: Int, of ranks: Int) -> Double {
        let low = Double(1 - rank) * turnStep, high = Double(max(ranks, 1) - rank) * turnStep
        if degrees < low { return low + (degrees - low) * 0.2 }
        if degrees > high { return high + (degrees - high) * 0.2 }
        return degrees
    }

    private static let detent = Animation.spring(response: 0.36, dampingFraction: 0.72)

    /// The finger is at `place` in a drag round the outer part: the outer part goes round with it, and the dial
    /// is turned to the rank that far round from where the drag began, with a tick as each rank goes by
    private func turned(to place: CGPoint) {
        let now = Self.round(place)
        guard let from = turnFrom else {
            guard !busy, !onBack, stage == 5, let rank = Int(rank) else { return }
            turnFrom = rank
            turnedTo = rank
            turnedBy = 0
            turnLast = now
            spinFrom = spin
            held = true
            Haptics.prepare()
            return
        }
        // The shorter way round from where the finger last was
        var moved = now - turnLast
        if moved > 180 { moved -= 360 } else if moved < -180 { moved += 360 }
        turnedBy += moved
        turnLast = now
        var still = Transaction()
        still.disablesAnimations = true
        withTransaction(still) { spin = spinFrom + Self.resisted(turnedBy, from: from, of: ranks) }
        let rank = Self.rank(from: from, turnedBy: turnedBy, of: ranks)
        guard rank != turnedTo else { return }
        turnedTo = rank
        Haptics.tabInner()
        onTurn(rank)
    }

    /// The drag round the outer part let go: it settles on the hour of the rank it was turned to
    private func turnLetGo() {
        released()
        guard let from = turnFrom else { return }
        turnFrom = nil
        withAnimation(Self.detent) { spin = spinFrom + Double(turnedTo - from) * Self.turnStep }
    }

    // MARK: Dragged over

    /// How far a drag goes for half a turn: the coin's width
    private static let dragHalfTurn: CGFloat = 190

    /// A sideways drag on the coin, `dx` from where it began: the coin turns with the finger, half a turn for the
    /// coin's width, either way, and no further than its other side. On the dial's side the ripple goes back as
    /// the drag begins, so that it is the bare dial that turns.
    private func dragged(_ dx: CGFloat) {
        if dragFrom == nil {
            guard !busy, onBack || stage == 5 else { return }
            busy = true
            dragFrom = turn
            held = true
            pastEdge = false
            Haptics.prepare()
            Haptics.tap()
            if !onBack { rippleBack(every: 0.04) }
        }
        guard let from = dragFrom else { return }
        let share = Double(max(-1, min(1, dx / Self.dragHalfTurn)))
        var still = Transaction()
        still.disablesAnimations = true
        withTransaction(still) {
            turn = from + 180 * share
            lift = CGFloat(sin(abs(share) * .pi))
        }
        // A tick as the coin goes past edge on, either way
        let past = abs(share) > 0.5
        if past != pastEdge {
            pastEdge = past
            Haptics.tabInner()
        }
    }

    /// The drag let go, `velocity` in points a second: past edge on (or flicked on far enough) the coin lands on
    /// its other side; short of it, it goes back. On the dial's side, the ripple comes in again once it lands.
    private func letGo(_ dx: CGFloat, _ velocity: CGFloat) {
        released()
        guard let from = dragFrom else { return }
        dragFrom = nil
        let share = (turn - from) / 180
        let thrown = share + Double(velocity / Self.dragHalfTurn) * 0.18
        let over = abs(thrown) >= 0.5
        let target = over ? from + (thrown > 0 ? 180 : -180) : from
        let landsOnBack = over ? !onBack : onBack
        withAnimation(Self.dragLand) {
            turn = target
            lift = 0
        } completion: {
            onBack = landsOnBack
            if landsOnBack {
                busy = false
            } else {
                let done = ripple(from: 1, after: 0.02)
                DispatchQueue.main.asyncAfter(deadline: .now() + done) { busy = false }
            }
        }
    }

    /// The ripple back: the rank, then the lime and the score, the ring, and the markers, `every` seconds apart
    private func rippleBack(every: Double) {
        for (step, left) in [4, 3, 2, 1].enumerated() {
            DispatchQueue.main.asyncAfter(deadline: .now() + every * Double(step)) {
                if step > 0 { Haptics.beat(strength: 0.25 * Double(left + 1)) }
                withAnimation(Self.rippleBack) {
                    stage = left
                    // The rank's digits roll out together as the ripple starts back
                    digitsShown = 0
                }
            }
        }
    }

    private static let dragLand = Animation.spring(response: 0.45, dampingFraction: 0.82)

    private static let rippleBack = Animation.spring(response: 0.32, dampingFraction: 0.9)
    private static let flipTime = 0.75
    private static let flip = Animation.timingCurve(0.45, 0, 0.25, 1, duration: flipTime)
}

// MARK: - The dial, drawn

/// The dial's parts and where they are in its 200 × 200, all measured off the frame: the picture of the dial
/// (433:5157, 1254 px across, the dial 1190 of them, so 94.9 here) and the render of the whole frame at four times
/// its size.
enum FundDial {
    /// The dial's middle, where its hole is: the picture's is a little off the middle of its 200
    static let middle = CGPoint(x: 99.6, y: 98.5)
    /// How far out the dial goes
    static let radius: CGFloat = 94.9
    /// A hundredth of the dial's radius, which the picture's measures are in
    static let unit: CGFloat = radius / 100

    // The minute track
    /// A tick: 6.3 hundredths long, from 90.3 out (a hundredth further at the top), 0.6 thick
    static let tick = (inner: 90.3 * unit, long: 6.3 * unit, width: CGFloat(0.6))
    /// Where the picture's ticks are, in degrees round from the top: four between one numeral and the next, not
    /// quite evenly, and further from the "60", which is wide, than a minute's six degrees
    static let ticks: [Double] = [
        9.0, 14.9, 20.6, 26.3, 38.1, 43.7, 49.4, 55.2, 67.2, 72.9, 78.6, 84.3, 96.1, 101.9, 107.8, 113.7,
        125.6, 131.3, 136.9, 142.5, 155.4, 161.1, 166.9, 172.7, 187.1, 192.9, 198.7, 204.4, 217.4, 223.0, 228.6, 234.3,
        246.5, 252.4, 258.2, 264.0, 275.7, 281.6, 287.3, 293.1, 305.0, 310.8, 316.5, 322.1, 334.0, 339.7, 345.5, 351.4,
    ]
    /// The minutes' numerals: 6.05 hundredths tall, a line of 0.8, their middles 93.55 out and a little further
    /// at the top than at the foot
    static let numeral = (height: 6.05 * unit, wide: 6.3 * unit, one: 2.3 * unit, gap: 1.45 * unit, line: CGFloat(0.8), out: 93.55 * unit, lean: 0.65 * unit)
    /// The owner asked for the dial without its numbers: `true` puts the minutes' numerals back
    static let numbered = false
    /// Without the numbers there is nothing in the gaps the picture's ticks leave for them, so the ticks go all
    /// the way round, one every minute's six degrees, which is as far apart as the picture's are
    static let evenTicks: [Double] = stride(from: 0.0, to: 360, by: 6).map { $0 }
    /// Where the picture's numerals are, 60 first, in degrees round from the top
    static let numerals: [Double] = [0.25, 31.9, 61.5, 90.0, 119.3, 148.9, 179.9, 210.6, 240.3, 269.9, 299.0, 328.1]
    /// "SWISS" and "MADE": letters 2.8 hundredths tall, 84.4 out, their middles 14.3 degrees either side of the
    /// foot, over 9.7 and 8.7 degrees
    static let lettering = (out: 84.4 * unit, size: CGFloat(3.4), rankSize: CGFloat(3.4), swiss: (at: 194.35, over: 10.6), made: (at: 165.75, over: 9.5))
    /// An experiment the owner asked for, off a picture they shared: the dial's middle lifted off it as a knob
    /// is, a plain disc inside the minute track casting a soft shadow down onto the track, which stays as it is
    /// to say the dial turns. `false` puts back the flat dial.
    static let liftedMiddle = true
    /// The lifted middle: as far out as leaves the ticks clear, lit from above, with a close shadow and a wide one
    static let lifted = (radius: CGFloat(82.4), close: (radius: CGFloat(1.2), down: CGFloat(1)), wide: (radius: CGFloat(6.5), down: CGFloat(6)))
    /// The hole: 6.4 hundredths across its radius, with a rim
    static let hole = (radius: 6.4 * unit, rim: CGFloat(0.4))

    // The markers
    /// The hours that have one: all but twelve, where the rank is, and three
    static let hours = [1, 2, 4, 5, 6, 7, 8, 9, 10, 11]
    /// A marker's frame, round its enamel
    static let markerFrame: CGFloat = 1.15
    /// Each hour's marker as the picture has it, which is not quite the same for any two: how far out its middle
    /// is and how far round, which way it points, and how long and wide its enamel is (in hundredths of the
    /// dial's radius, and degrees)
    static let markers: [Int: (out: CGFloat, at: Double, points: Double, long: CGFloat, wide: CGFloat)] = [
        1: (76.3, 31.6, 31.6, 24.0, 6.6), 2: (76.3, 60.9, 60.1, 22.9, 7.0), 4: (75.6, 119.4, 121.0, 22.5, 6.8),
        5: (74.4, 148.7, 149.4, 23.5, 6.5), 6: (74.4, 180.0, 180.0, 23.5, 6.6), 7: (74.8, 212.0, 210.3, 23.8, 6.5),
        8: (75.5, 241.2, 238.6, 22.6, 6.6), 9: (76.3, 270.3, 270.0, 22.5, 6.9), 10: (76.1, 299.4, 299.7, 23.0, 7.0),
        11: (76.5, 328.5, 329.1, 23.5, 6.7),
    ]
    /// Each hour's enamel as the picture has it: its colour, and that colour where the light catches it and
    /// where it is in shade
    static let enamels: [Int: (base: UInt32, lit: UInt32, shade: UInt32)] = [
        1: (0x8100CB, 0xA64AD4, 0x7700BA), 2: (0xFDB874, 0xFED8B1, 0xF5AC63), 4: (0xF9F0B5, 0xFCF6C5, 0xECE4A7),
        5: (0x56CCFB, 0x64D1FD, 0x42C3F5), 6: (0x0088FD, 0x088DFE, 0x0078E9), 7: (0x0058FD, 0x0775FE, 0x0051F3),
        8: (0x0000F5, 0x4F4DF9, 0x0000E3), 9: (0xFA2CD1, 0xFD6BE1, 0xE615BB), 10: (0xE50101, 0xE70707, 0xCD0000),
        11: (0xBB0B86, 0xC32391, 0xB2047F),
    ]

    // The ring of the dial as a picture (433:5160), about `pictured.ring`
    /// The glowing ring is thicker, as the owner's picture is: it goes further in, to 27
    static let ringInner: CGFloat = glowingRing ? 27 : 31.6
    static let ringOuter: CGFloat = 43.0
    /// The grey edge inside the ring's outline, and how far round that is at the ring's ends, in degrees
    static let ringEdge: CGFloat = 1.53
    static let ringEdgeTurn = 2.35
    /// The ring goes from 41.5 degrees past the top round to 317.5, clockwise: it is open over 84 at the top
    static let ringStart = 41.5
    static let ringSweep = 276.0
    /// An experiment the owner asked for, off a picture they shared: the ring as a white rim round a channel, the
    /// score a green band in it with rounded corners, lit toward its outside, its light going on along the
    /// channel past its end. `false` puts back the frame's ring, its lime flat inside a grey edge.
    static let glowingRing = true
    /// The lime, inside the ring's edge
    static let limeInner: CGFloat = 32.6
    static let limeOuter: CGFloat = 41.8
    /// The lime starts inside the edge at the ring's leading end, 315.2 degrees round, and goes back round the foot
    static let limeStart = 315.2
    /// How far round the lime goes for a score: 282.7 degrees for five of five (the frame's 3.7 is 209.2, to 106
    /// degrees round), and no further than the ring has inside its far end
    static func limeSweep(score: Double) -> Double { min(271.3, max(0, score / 5 * 282.7)) }

    // The dial zoomed into its ring (454:10539), measured off the frame at four times its size. Its 218 is the
    // dial's 200 with 9 more all round, so its middle is the 200's own
    /// The plain disc the ring is on (454:10541), 167 across
    static let zoomedDisc = (middle: CGPoint(x: 99.5, y: 99.5), radius: CGFloat(83.5))
    /// The ring (454:10542): wider, about a point a little over the disc's middle, and open over 84 degrees at
    /// its foot, from 220.3 degrees round, clockwise, to 136.8
    static let zoomedRing = (middle: CGPoint(x: 99.9, y: 98.4), inner: CGFloat(48.7), outer: CGFloat(81.9), start: 220.3, sweep: 276.5, edgeTurn: 2.2)
    /// How far the face grows about the ring as the dial is zoomed: as the ring's outside does
    static let zoom: CGFloat = 1.9
    /// The finer minute track round the zoomed dial's rim (the rim of the picture 454:10540), in the 218: its
    /// white out to 96.3 about a point 1.4 over the middle, a thin line where it steps down to the disc, and a
    /// tick every two degrees from 88.3 out: to 92.4, to 94.4 at each minute, and to 95.7, heavier, at each
    /// five. In the dial taken apart only the minutes' ticks are left of it, each `apart` long
    static let rim = (
        side: CGFloat(218), middle: CGPoint(x: 109, y: 107.6), radius: CGFloat(96.3), step: CGFloat(84.7),
        inner: CGFloat(88.3), fine: CGFloat(92.4), minute: CGFloat(94.4), five: CGFloat(95.7), apart: CGFloat(2.6)
    )

    // The dial taken apart (454:10528), measured off the frame's picture (1336 px across its 364). Each part is
    // tilted back, the ones under the face more than the face is, as the picture has them
    /// The glass disc the score is on, and the base, with its hole a little towards the front
    static let glass = (radius: CGFloat(84.7), squash: CGFloat(0.42), wall: CGFloat(1.2))
    static let base = (radius: CGFloat(96.7), squash: CGFloat(0.412), wall: CGFloat(5.7), hole: (down: CGFloat(11), across: CGFloat(8.2), deep: CGFloat(4)))

    /// Where each of the dial's parts is, in the dial's own 200 × 200, for each way it is shown
    struct Places {
        /// A part's middle, how large it is drawn, how far it is tilted back (the share of its height left),
        /// and how much of it is seen
        struct Part {
            var middle: CGPoint
            var scale: CGFloat = 1
            var squash: CGFloat = 1
            var shown: Double = 1
        }

        /// The ring: where it is, its radii and how far round it goes, and the fill in it
        struct Ring {
            var place: Part
            var inner: CGFloat
            var outer: CGFloat
            var from: Double
            var sweep: Double
            /// Where the fill is fixed: its further end round, when it grows back from there (the whole dial's),
            /// or the end it starts from (the zoomed dial's)
            var fillAt: Double
            var fillGrowsBack: Bool
            /// How much of its shadow is there: the ring taken off the dial casts next to none
            var shadow: Double = 1
        }

        var face: Part
        /// How far the face has grown about the ring
        var faceZoom: CGFloat = 1
        /// How thick the face's edge is seen to be, tilted
        var faceWall: CGFloat = 0
        /// How much of the shadow the whole dial casts is there
        var faceShade: Double = 0
        /// How much of the whole dial's words is there: "FUND", "RANK" and "SCORE"
        var words: Double = 0
        /// What of the face is let through: the dial's own round, the zoomed dial's disc, or the tilted face
        var faceWindow: (middle: CGPoint, width: CGFloat, height: CGFloat)
        var disc: (middle: CGPoint, width: CGFloat, height: CGFloat)
        var discShown: Double
        var ring: Ring
        var score: Part
        var rim: Part
        /// How much of the track's white is drawn, and how far its ticks are kept to its two sides
        var rimGround: Double
        var rimSides: Double
        var glass: (middle: CGPoint, scale: CGFloat, squash: CGFloat, wall: CGFloat, shown: Double)
        var base: (middle: CGPoint, scale: CGFloat, squash: CGFloat, wall: CGFloat, shown: Double)

        /// The dial's places as it is shown. Taken apart, `apart` is how many of the parts under the face are out
        /// from it: none, with the dial only tilted back, its ring and score still on its face; then the ring of
        /// ticks, the ring, the glass disc with the score, and the base, each from behind the part over it
        init(_ showing: FundRankBadge.Showing, apart: Int = 4) {
            let whole = Ring(place: Part(middle: arcMiddle), inner: arc.inner, outer: arc.outer, from: arc.from, sweep: arc.sweep, fillAt: arc.from + arc.sweep, fillGrowsBack: true)
            switch showing {
            case .rank:
                face = Part(middle: middle)
                faceShade = 1
                words = 1
                faceWindow = (middle, (wheel.outer + 2) * 2, (wheel.outer + 2) * 2)
                // The wheel is open in the middle: there is no disc under it
                disc = (middle, wheel.outer * 2, wheel.outer * 2)
                discShown = 0
                ring = whole
                score = Part(middle: scoreMiddle)
                // Out of sight, and a little small, behind the dial
                rim = Part(middle: CGPoint(x: 100, y: 100), scale: 0.92, shown: 0)
                rimGround = 0
                rimSides = 0
                glass = (scoreMiddle, 0.3, 1, 0, 0)
                base = (middle, 0.8, 1, 0, 0)
            case .score:
                // The face has grown about the ring, which is now at the zoomed ring's middle, and is gone
                face = Part(middle: CGPoint(x: zoomedRing.middle.x - (arcMiddle.x - middle.x), y: zoomedRing.middle.y - (arcMiddle.y - middle.y)), shown: 0)
                faceZoom = zoom
                faceWindow = (zoomedDisc.middle, zoomedDisc.radius * 2, zoomedDisc.radius * 2)
                disc = (zoomedDisc.middle, zoomedDisc.radius * 2, zoomedDisc.radius * 2)
                discShown = 1
                ring = Ring(place: Part(middle: zoomedRing.middle), inner: zoomedRing.inner, outer: zoomedRing.outer, from: zoomedRing.start, sweep: zoomedRing.sweep, fillAt: zoomedRing.start, fillGrowsBack: false)
                // Out with the face, which carries it up past the rim
                score = Part(middle: CGPoint(x: zoomedRing.middle.x + (scoreMiddle.x - arcMiddle.x) * zoom, y: zoomedRing.middle.y + (scoreMiddle.y - arcMiddle.y) * zoom), scale: zoom, shown: 0)
                rim = Part(middle: CGPoint(x: 100, y: 100))
                rimGround = 1
                rimSides = 0
                glass = (zoomedRing.middle, 0.3, 1, 0, 0)
                base = (zoomedDisc.middle, 0.8, 1, 0, 0)
            case .parts:
                // 454:10528, each part's middle in the picture's 364 × 321, which starts 82 before the dial's
                // 200 and 9 over it
                // The wheel is wider than the watch's dial the picture is of (94.9), and is drawn as large as that was
                let tilted = Part(middle: CGPoint(x: 98.7, y: 81.5), scale: 1.312 * 94.9 / wheel.outer, squash: 0.571)
                // Where a point of the dial's 200 is on the tilted face
                func onFace(_ point: CGPoint) -> CGPoint {
                    CGPoint(x: tilted.middle.x + (point.x - middle.x) * tilted.scale, y: tilted.middle.y + (point.y - middle.y) * tilted.scale * tilted.squash)
                }
                // How far over its place a part waits, behind the part over it, before it is out
                let wait: CGFloat = 42
                face = tilted
                faceWall = 2.9
                faceWindow = (tilted.middle, 254, 146)
                disc = (tilted.middle, 248, 141.6)
                discShown = 0
                var apartRing = whole
                if apart >= 2 {
                    // As large as the picture's ring (43 out), which the half ring is wider than; and higher than
                    // that ring's middle (188.8), since only its lower half is there
                    apartRing.place = Part(middle: CGPoint(x: 97.0, y: 176), scale: 1.572 * 43 / arc.outer, squash: 0.445)
                    apartRing.shadow = 0.25
                } else {
                    apartRing.place = Part(middle: onFace(arcMiddle), scale: tilted.scale, squash: tilted.squash)
                }
                ring = apartRing
                // The picture has the score nearly upright on its disc; until the disc is out it is on the face
                score = apart >= 3
                    ? Part(middle: CGPoint(x: 98.4, y: 235.4), scale: 1.3, squash: 0.89)
                    : Part(middle: onFace(scoreMiddle), scale: tilted.scale, squash: tilted.squash)
                rim = apart >= 1
                    ? Part(middle: CGPoint(x: 97.8, y: 157.2), scale: 1.068, squash: 0.42, shown: 0.6)
                    : Part(middle: CGPoint(x: 97.8, y: 157.2 - wait), scale: 0.9, squash: 0.42, shown: 0)
                rimGround = 0
                rimSides = 1
                glass = apart >= 3
                    ? (CGPoint(x: 95.4, y: 223.6), 1, FundDial.glass.squash, FundDial.glass.wall, 1)
                    : (CGPoint(x: 95.4, y: 223.6 - wait), 0.85, FundDial.glass.squash, FundDial.glass.wall, 0)
                base = apart >= 4
                    ? (CGPoint(x: 96.5, y: 257.5), 1, FundDial.base.squash, FundDial.base.wall, 1)
                    : (CGPoint(x: 96.5, y: 257.5 - wait), 0.85, FundDial.base.squash, FundDial.base.wall, 0)
            }
        }
    }

    // MARK: The dial as it now stands (917:6334)

    // 917:6334, which took the place of the watch's dial on a fund's page (541:11225): a soft wheel with the rank
    // at its top between "FUND" and "RANK", open in the middle, where "SCORE", the score and a half ring are.
    // Every value is the frame's own, read from the Figma file, and brought to the dial's 200: the frame's
    // 215 × 211 less 6.9 across and 4 down, so that the wheel's middle is where the watch's dial had its own.
    /// 917:6335: the wheel, 201 across about the dial's middle and open inside 54.45 hundredths of its radius,
    /// with a line 1 thick inside its two edges
    static let wheel = (outer: CGFloat(100.5), inner: CGFloat(54.72), line: CGFloat(1))
    /// Where the wheel's colours start, in degrees from its trailing side, clockwise: the frame's angular
    /// gradient, as its transform turns it
    static let wheelTurn = 115.0
    /// The wheel's two shadows: the shade inside its edges, 0 6 14, and the one it casts, 0 3 36, both at 9%
    static let wheelShade = (soft: CGFloat(7), down: CGFloat(6))
    static let wheelCast = (soft: CGFloat(18), down: CGFloat(3))
    /// 917:6338: the half ring under the score, about a point 2.5 under the wheel's middle: 96 down and 99
    /// across, open inside 59.3 hundredths of its radius, from 101.66 degrees round from the top to 257.16. The
    /// frame turns its ellipse a quarter turn, and its shadows with it: the one it casts falls to the trailing
    /// side (3 0 6 at 11%), and the shade inside it is at its leading edges (6 0 14 at 9%)
    static let arcMiddle = CGPoint(x: 99.6, y: 101)
    static let arc = (inner: CGFloat(28.47), outer: CGFloat(48), wide: CGFloat(99.0 / 96), from: 101.66, sweep: 155.5)
    static let arcShade = (soft: CGFloat(7), across: CGFloat(6))
    static let arcCast = (soft: CGFloat(3), across: CGFloat(3))
    /// How far along the pale ground from the fill's end its white has gone to the ground's own tint: the 40
    /// degrees the frame's ground is long
    static let arcPale = 40.0
    /// The share of the ring that is filled for a score: as much as the score is of five. The frame's ring is
    /// drawn for 3.7 (74.3 hundredths of it filled), under a score written as 4.3
    static func share(score: Double) -> Double { min(1, max(0, score / 5)) }
    /// The owner asked for the dial to say how a fund stands by its colours, which the frame has one of each of
    /// (a yellow wheel, a gold ring): the wheel's yellow is a soft red once the rank is after the seventh
    /// (`FundRanking.best`), and the ring is lime green for a good score, from 4 as the lists' ratings go green,
    /// and red for one under it
    static func fallen(rank: String) -> Bool { (Int(rank) ?? 1) > FundRanking.best }
    static func good(score: Double) -> Bool { score >= 4 }
    /// How the dial goes from one of its colours to the other, as it is turned from a rank to the next
    static let toneChange = Animation.easeInOut(duration: 0.35)

    // The rank and the score
    /// 917:6336: the rank, its middle here: 3 before the wheel's middle, as the frame has it, between "FUND"
    /// and "RANK". Outfit Bold 41 in the frame; the dial's own face here, which is the wider: one figure at 41,
    /// and two at 38, where they are as wide as the frame's two (43.85) and clear of the words
    static let rankMiddle = CGPoint(x: 96.5, y: 22.5)
    /// The ranks as if written round the wheel in order (`RankRing`), which the owner asked a turn to move the
    /// rank by: each an hour on from the last, as far round as a turn of one rank is, the next rank down the
    /// list waiting before the top so that a clockwise turn brings it there. They are `rankOut` from the wheel's
    /// middle, the top one `rankAt` degrees round, where the frame's rank is
    static let rankHour = 30.0
    static let rankOut: CGFloat = hypot(rankMiddle.x - middle.x, rankMiddle.y - middle.y)
    static let rankAt = Double(atan2(rankMiddle.x - middle.x, middle.y - rankMiddle.y)) * 180 / .pi
    /// A rank going round is seen through a window at the wheel's top, between the wheel's two words: all of it
    /// within `clear` either side of the frame's rank, none of it from `gone`; and it fades as it goes, all of
    /// it there within `near` degrees of the top and none from `far`, a little smaller as it goes
    static let rankWindow = (clear: CGFloat(23), gone: CGFloat(30), near: 6.0, far: 24.0, small: CGFloat(0.9))
    /// As many digits as says that all of a rank's are in
    static let allDigits = 9
    static func rankFigure(_ rank: String) -> CGFloat { rank.count > 1 ? 38 : 41 }
    /// 917:6339: the score, in the wheel's opening
    static let scoreMiddle = CGPoint(x: 99.1, y: 103.5)
    /// The numeral of the dial as a picture: 22.6 × 32.4
    static let rankSize = CGSize(width: 22.6, height: 32.4)
    /// Where the three are on the dial as a picture (437:7139), the watch's dial that the explore page's top,
    /// the introduction and the page's last part still draw: the ring, with the score over it and the rank
    /// under the "60"
    static let pictured = (ring: CGPoint(x: 100.3, y: 108.2), rank: CGPoint(x: 100.56, y: liftedMiddle ? 36 : 31.8), score: CGPoint(x: 100.4, y: 73.5))

    // The words on the dial (917:6340, 917:6337). Figma has them as text on a path, which its export does not
    // give as text: each letter's foot and how far it is turned are taken off the frame's own outlines of them
    /// "FUND" and "RANK" either side of the rank, on an ellipse 189 × 221: Outfit Medium 13 in the frame, its
    /// capitals 9.15 tall
    static let rankLetters: [Letter] = [
        Letter("F", 38.69, 45.17, -45.45), Letter("U", 46.70, 38.15, -39.20), Letter("N", 56.27, 31.20, -31.92), Letter("D", 67.16, 25.38, -23.91),
        Letter("R", 130.32, 23.81, 21.22), Letter("A", 139.86, 28.26, 28.17), Letter("N", 149.94, 34.56, 35.68), Letter("K", 159.28, 42.06, 42.87),
    ]
    static let rankLettersTall: CGFloat = 9.15
    /// "SCORE" over the score, on a circle 79 across: Outfit Medium 15 in the frame, its capitals 10.6 tall
    static let scoreLetters: [Letter] = [
        Letter("S", 74.74, 88.55, -39.69), Letter("C", 85.55, 82.34, -21.22), Letter("O", 98.70, 79.87, -1.33), Letter("R", 112.28, 81.70, 19.02),
        Letter("E", 122.81, 86.87, 36.28),
    ]
    static let scoreLettersTall: CGFloat = 10.6
    /// The face the words are in: the dial's own, as the owner asked of all its lettering
    static let wordFace = UIFont(name: rankFace, size: 100) ?? UIFont.systemFont(ofSize: 100, weight: .medium)
    /// The score's size: GT Walsheim Medium 20, as the frame has it
    static let scoreSize: CGFloat = 20
    /// The dial's one face, for the rank and all its lettering: GT Walsheim Medium, as the owner asked
    static let rankFace = "GTWalsheimTrial-Md"
    /// A rank's size on the dial as a picture: one figure as tall as the picture's numeral (32.4), two at 34 to
    /// go between the markers either side of twelve as the one figure does
    static func rankSize(_ rank: String) -> CGFloat { rank.count > 1 ? 34 : 46 }

    /// A letter of a word on the dial: where its foot's middle is in the dial's 200, and how far it is turned
    /// from upright, in degrees, clockwise
    struct Letter {
        let letter: Character
        let foot: CGPoint
        let turned: Double

        init(_ letter: Character, _ x: CGFloat, _ y: CGFloat, _ turned: Double) {
            self.letter = letter
            foot = CGPoint(x: x, y: y)
            self.turned = turned
        }
    }

    /// The dial's own colours, none of which has a token
    enum Ink {
        static let dial = Color(hex: 0xF8F8F8) // Gap: #F8F8F8, the dial, is unbound
        static let dialEdge = Color(hex: 0xD6D6D6) // Gap: #D6D6D6, the dial's edge, is unbound
        static let track = Color(hex: 0x111111) // Gap: #111111, the ticks and numerals, is unbound
        static let holeFill = Color(hex: 0xFEFEFE) // Gap: #FEFEFE, the hole, is unbound
        static let liftedTop = Color(hex: 0xFFFFFF) // Gap: white, the lifted middle where the light is on it, is unbound
        static let liftedFoot = Color(hex: 0xF4F4F4) // Gap: #F4F4F4, the lifted middle at its foot, is unbound
        static let liftedEdge = Color.white.opacity(0.9) // Gap: white 90%, the light line round the lifted middle, is unbound
        static let liftedShadow = Color.black.opacity(0.2) // Gap: black 20%, the wide shadow under the lifted middle, is unbound
        static let liftedClose = Color.black.opacity(0.14) // Gap: black 14%, the close shadow round the lifted middle, is unbound
        static let holeRim = Color(hex: 0xB0B0B0) // Gap: #B0B0B0, the hole's rim, is unbound
        static let rank = Color(hex: 0x1A1A1A) // Gap: #1A1A1A, the rank's numeral, is unbound
        static let ring = Color(hex: 0xFFFFFF) // Gap: the ring's white is the picture's, not the widget surface
        static let ringEdge = Color(hex: 0xBBBBBB) // Gap: #BBBBBB, the ring's edge, is unbound
        static let ringShadow = Color.black.opacity(0.25) // Gap: black 25%, the ring's shadow, is unbound
        static let lime = Color(hex: 0xB1FD00) // Gap: #B1FD00, the ring's lime, is unbound
        static let glowDeep = Color(hex: 0x38C26C) // Gap: #38C26C, the glowing ring's green at its inside, is unbound
        static let glowMid = Color(hex: 0x47E05A) // Gap: #47E05A, the glowing ring's green, is unbound
        static let glowBright = Color(hex: 0x58EE58) // Gap: #58EE58, the glowing ring's green at its outside, is unbound
        static let glowTip = Color(hex: 0xA5FFA0) // Gap: #A5FFA0, the light at the glowing ring's end, is unbound
        static let channel = Color(hex: 0xF2F2F3) // Gap: #F2F2F3, the channel the glowing ring is in, is unbound
        static let channelShade = Color.black.opacity(0.42) // Gap: black 42%, the shadow the rim casts into the channel, is unbound
        static let channelWall = Color.black.opacity(0.3) // Gap: black 30%, the shade at the channel's walls, is unbound
        static let channelLight = Color.white // Gap: white, which a shadow laid over the channel is cast on, is unbound
        static let channelTick = Color(hex: 0xB4B6B4) // Gap: #B4B6B4, the marks along the channel, is unbound
        static let frameLit = Color(hex: 0xFFFFFF) // Gap: a marker's frame where the light catches it, unbound
        static let frameMid = Color(hex: 0xE9EBEE) // Gap: a marker's frame, unbound
        static let frameShade = Color(hex: 0xA4A9B0) // Gap: a marker's frame in shade, unbound
        static let frameLine = Color(hex: 0x5E636A).opacity(0.75) // Gap: the line round a marker's frame, unbound
        static let markerShadow = Color.black.opacity(0.38) // Gap: black 38%, a marker's shadow, is unbound
        static let enamelLine = Color.black.opacity(0.16) // Gap: black 16%, the frame's shade on the enamel, is unbound
        static let disc = Color(hex: 0xF7F7F7) // Gap: #F7F7F7, the zoomed dial's disc, is unbound
        static let word = Color(hex: 0x9F9F9F) // Gap: #9F9F9F, "SCORE", is unbound
        static let score = Color.black.opacity(0.93) // Gap: black 93%, the score, is unbound
        /// 917:6335's angular gradient, from `wheelTurn` round
        static let wheel: [Gradient.Stop] = [
            .init(color: Color(hex: 0xEDE9E5), location: 0), // Gap: #EDE9E5, the wheel, is unbound
            .init(color: Color(hex: 0xF7F6E6), location: 0.4464), // Gap: #F7F6E6, the wheel at its top, is unbound
            .init(color: Color(hex: 0xF0E9AD), location: 0.6339), // Gap: #F0E9AD, the wheel's yellow, is unbound
            .init(color: Color(hex: 0xE6E4D7), location: 0.8374), // Gap: #E6E4D7, the wheel, is unbound
            .init(color: Color(hex: 0xEBEAE7), location: 1), // Gap: #EBEAE7, the wheel, is unbound
        ]
        /// The same wheel after the seventh rank, as the owner asked: its yellow a soft red, and the cream at its top
        /// a little pink
        static let wheelFallen: [Gradient.Stop] = [
            .init(color: Color(hex: 0xEDE9E5), location: 0), // Gap: #EDE9E5, the wheel, is unbound
            .init(color: Color(hex: 0xF7EDE8), location: 0.4464), // Gap: #F7EDE8, the fallen wheel at its top, is unbound
            .init(color: Color(hex: 0xF2C4B8), location: 0.6339), // Gap: #F2C4B8, the fallen wheel's soft red, is unbound
            .init(color: Color(hex: 0xE8DDD8), location: 0.8374), // Gap: #E8DDD8, the fallen wheel, is unbound
            .init(color: Color(hex: 0xEBEAE7), location: 1), // Gap: #EBEAE7, the wheel, is unbound
        ]
        static let wheelUnder = Color(hex: 0xEDE9E5) // Gap: #EDE9E5, what the wheel's shadow is cast from, is unbound
        static let wheelLine = Color(hex: 0xE6E6E6) // Gap: #E6E6E6, the line inside the wheel's edges, is unbound
        static let wheelShade = Color.black.opacity(0.09) // Gap: black 9%, the wheel's two shadows, is unbound
        /// The ring's fill for a good score, from the fill's end round: lime green, as the owner asked, in place of
        /// 917:6338's gold, lighter and deeper along it as that gradient is
        static let fillGood: [Gradient.Stop] = [
            .init(color: Color(hex: 0x9FE600), location: 0), // Gap: #9FE600, the lime at its end, is unbound
            .init(color: Color(hex: 0xB1FD00), location: 0.2953), // Gap: #B1FD00, the ring's lime, is unbound
            .init(color: Color(hex: 0xCBFF5C), location: 0.4464), // Gap: #CBFF5C, the lime at its far end, is unbound
            .init(color: Color(hex: 0xCBFF5C), location: 1), // Gap: #CBFF5C again, to the gradient's end
        ]
        /// And for a score that is not: red
        static let fillPoor: [Gradient.Stop] = [
            .init(color: Color(hex: 0xE2463B), location: 0), // Gap: #E2463B, the red at its end, is unbound
            .init(color: Color(hex: 0xF4594D), location: 0.2953), // Gap: #F4594D, the ring's red, is unbound
            .init(color: Color(hex: 0xFF8A78), location: 0.4464), // Gap: #FF8A78, the red at its far end, is unbound
            .init(color: Color(hex: 0xFF8A78), location: 1), // Gap: #FF8A78 again, to the gradient's end
        ]
        static let arcWhite = Color(hex: 0xF8F8F6) // Gap: #F8F8F6, the ring's ground by the fill, is unbound
        static let arcTint = Color(hex: 0xF7F1C1) // Gap: #F7F1C1, the ring's ground at its end (the frame's gradient there), is unbound
        static let arcShade = Color.black.opacity(0.09) // Gap: black 9%, the shade inside the ring, is unbound
        static let arcCast = Color.black.opacity(0.11) // Gap: black 11%, the shadow the ring casts, is unbound
        static let dialShadow = Color.black.opacity(0.09) // Gap: black 9%, the shadow the dial casts, is unbound
        static let dialShade = Color.black.opacity(0.07) // Gap: black 7%, the shade inside the dial's top edge, is unbound
        static let rim = Color(hex: 0xFCFCFC) // Gap: #FCFCFC, the zoomed dial's minute track, is unbound
        static let rimEdge = Color(hex: 0xE3E3E5) // Gap: #E3E3E5, that track's edge, is unbound
        static let rimStep = Color(hex: 0xC6C6CA) // Gap: #C6C6CA, the line where that track steps down, is unbound
        static let base = Color(hex: 0xFDFDFD) // Gap: #FDFDFD, the base of the dial taken apart, is unbound
        static let glass = Color.white.opacity(0.88) // Gap: white 88%, the glass disc, is unbound
        static let slabSide = Color(hex: 0xE4E4E4) // Gap: #E4E4E4, a tilted part's edge, is unbound
        static let slabLine = Color(hex: 0xB9B9B9) // Gap: #B9B9B9, the line round a tilted part, is unbound
    }

    /// Where a point is: `out` from the dial's middle, `degrees` round from its top, clockwise
    static func point(out: CGFloat, degrees: Double, about: CGPoint = middle) -> CGPoint {
        let turn = degrees * .pi / 180
        return CGPoint(x: about.x + out * CGFloat(sin(turn)), y: about.y - out * CGFloat(cos(turn)))
    }

    // MARK: The face

    /// The dial itself: its white, its edge, the minute track, "SWISS MADE" and the hole
    struct Face: View, Animatable {
        /// How much of "SWISS MADE" is drawn: none where the ring is over the dial's foot (541:11233, 541:11234)
        var lettering: Double = 1

        var animatableData: Double {
            get { lettering }
            set { lettering = newValue }
        }

        var body: some View {
            Canvas { context, _ in
                let disc = CGRect(x: middle.x - radius, y: middle.y - radius, width: radius * 2, height: radius * 2)
                context.fill(Path(ellipseIn: disc), with: .color(Ink.dial))
                context.stroke(Path(ellipseIn: disc.insetBy(dx: 0.3, dy: 0.3)), with: .color(Ink.dialEdge), lineWidth: 0.6) // Gap: the dial's edge is 0.6 thick, not the hairline

                // Four ticks between one numeral and the next, where the picture has them
                var marks = Path()
                for degrees in numbered ? ticks : evenTicks {
                    let inner = tick.inner + unit * CGFloat(max(0, cos(degrees * .pi / 180)))
                    marks.move(to: point(out: inner, degrees: degrees))
                    marks.addLine(to: point(out: inner + tick.long, degrees: degrees))
                }
                context.stroke(marks, with: .color(Ink.track), style: StrokeStyle(lineWidth: tick.width, lineCap: .butt))

                // 60 at the top, then 5 to 55: upright to the rim over the top half and at three and nine, and
                // turned to be read over the foot
                for five in 0..<12 where numbered {
                    let degrees = numerals[five]
                    let overFoot = degrees > 95 && degrees < 265
                    var place = context
                    let at = point(out: numeral.out + numeral.lean * CGFloat(cos(degrees * .pi / 180)), degrees: degrees)
                    place.translateBy(x: at.x, y: at.y)
                    place.rotate(by: .degrees(overFoot ? degrees - 180 : degrees))
                    let figures = Numerals.path(five == 0 ? "60" : String(five * 5))
                    place.stroke(figures, with: .color(Ink.track), style: StrokeStyle(lineWidth: numeral.line, lineCap: .butt, lineJoin: .round))
                }

                // The middle, lifted: its shadows fall on the track under it, wide and soft below and close all
                // round, and it is lit from above with a light line round its edge
                if liftedMiddle {
                    let knob = Path(ellipseIn: CGRect(x: middle.x - lifted.radius, y: middle.y - lifted.radius, width: lifted.radius * 2, height: lifted.radius * 2))
                    var wide = context
                    wide.addFilter(.shadow(color: Ink.liftedShadow, radius: lifted.wide.radius, x: 0, y: lifted.wide.down)) // Gap: the picture's wide shadow under the lifted middle, which is not a Shadow style. ds-lint-ignore: no_raw_shadow
                    wide.fill(knob, with: .color(Ink.liftedFoot))
                    var close = context
                    close.addFilter(.shadow(color: Ink.liftedClose, radius: lifted.close.radius, x: 0, y: lifted.close.down)) // Gap: the close shadow round the lifted middle, which is not a Shadow style. ds-lint-ignore: no_raw_shadow
                    close.fill(knob, with: .color(Ink.liftedFoot))
                    context.fill(
                        knob,
                        with: .linearGradient(
                            Gradient(colors: [Ink.liftedTop, Ink.liftedFoot]),
                            startPoint: CGPoint(x: middle.x, y: middle.y - lifted.radius), endPoint: CGPoint(x: middle.x, y: middle.y + lifted.radius)
                        )
                    )
                    context.stroke(knob, with: .color(Ink.liftedEdge), lineWidth: 0.7) // Gap: the light line round the lifted middle is 0.7 thick, not the hairline
                }

                // "SWISS" and "MADE", either side of the foot, each letter turned to be read
                let face = UIFont(name: FundDial.rankFace, size: FundDial.lettering.rankSize) ?? UIFont.systemFont(ofSize: FundDial.lettering.rankSize, weight: .medium)
                for (word, its) in [("SWISS", FundDial.lettering.swiss), ("MADE", FundDial.lettering.made)] where lettering > 0.01 {
                    let letters = Array(word)
                    // Each letter as wide as it is, and the room between them such that the word goes as far
                    // round as the picture's
                    let widths = letters.map { (String($0) as NSString).size(withAttributes: [.font: face]).width }
                    let whole = CGFloat(its.over * .pi / 180) * FundDial.lettering.out
                    let between = (whole - widths.reduce(0, +)) / CGFloat(max(letters.count - 1, 1))
                    for (place, letter) in letters.enumerated() {
                        // From the word's leading end, which over the foot is the further round
                        let along = widths[..<place].reduce(0, +) + between * CGFloat(place) + widths[place] / 2 - whole / 2
                        let degrees = its.at - Double(along / FundDial.lettering.out) * 180 / .pi
                        var spot = context
                        spot.opacity = lettering
                        let at = point(out: FundDial.lettering.out, degrees: degrees)
                        spot.translateBy(x: at.x, y: at.y)
                        spot.rotate(by: .degrees(degrees - 180))
                        // In the rank's face, its capitals as tall as the system face's were (2.4)
                        let drawn = Text(verbatim: String(letter)) // ds-lint-ignore: no_raw_text
                            .font(.custom(FundDial.rankFace, fixedSize: FundDial.lettering.rankSize)) // ds-lint-ignore: no_hand_set_type
                            .foregroundStyle(Ink.track)
                        spot.draw(drawn, at: .zero, anchor: .center)
                    }
                }

                // The hole: lighter than the dial, in a thin rim
                let bore = CGRect(x: middle.x - hole.radius, y: middle.y - hole.radius, width: hole.radius * 2, height: hole.radius * 2)
                context.fill(Path(ellipseIn: bore), with: .color(Ink.holeFill))
                context.stroke(Path(ellipseIn: bore), with: .color(Ink.holeRim), lineWidth: hole.rim)
            }
            .frame(width: FundRankBadge.side, height: FundRankBadge.side)
            .accessibilityHidden(true)
        }
    }

    // MARK: The dial as a picture

    /// The whole dial as a picture, for where it is shown and not used, all of it in at once, with nothing to tap
    /// or turn. `worded` is the dial as a fund's page now has it (917:6334), which the sheet that opens out of it
    /// carries and the introduction draws; without it, the watch's dial as the explore page's top has it (437:7139): its face, the shade
    /// inside its top edge, the ring with as much lime as the score has, the score and the rank. `cast` is the
    /// shadow that one casts: how dark, and how soft. `spin` is how far the outer part has been turned
    struct Still: View {
        var rank = "1"
        var score = 3.7
        var cast: (shade: Double, soft: CGFloat) = (0.09, 4)
        var worded = false
        var spin: Double = 0
        /// Its score is on it: the ring, the lime and the figure. Without it, it is the dial and its rank; given
        /// in an animation, the ring comes in and the lime goes round as the figure rolls in
        var scored = true

        var body: some View {
            if worded { whole } else { watch }
        }

        /// 917:6334
        private var whole: some View {
            ZStack(alignment: .topLeading) {
                WheelCast()
                Wheel(fallen: fallen(rank: rank))
                    .rotationEffect(.degrees(spin), anchor: UnitPoint(x: middle.x / FundRankBadge.side, y: middle.y / FundRankBadge.side))
                WheelEdge()
                Letters(letters: rankLetters, tall: rankLettersTall, ink: ColorScale.contentTertiary)
                Letters(letters: scoreLetters, tall: scoreLettersTall, ink: Ink.word)
                    .opacity(scored ? 1 : 0)
                ScoreArc(inner: arc.inner, outer: arc.outer, from: arc.from, sweep: arc.sweep, fillAt: arc.from + arc.sweep, growsBack: true, filled: scored ? arc.sweep * share(score: score) : 0, good: good(score: score))
                    .frame(width: FundRankBadge.side, height: FundRankBadge.side)
                    .scaleEffect(scored ? 1 : 0.84)
                    .opacity(scored ? 1 : 0)
                    .position(arcMiddle)
                // Gap: GT Walsheim Medium 20, as the frame has it; no text style
                Text(verbatim: String(format: "%.1f", scored ? score : 0)) // ds-lint-ignore: no_raw_text
                    .font(.custom(rankFace, fixedSize: scoreSize)) // ds-lint-ignore: no_hand_set_type
                    .foregroundStyle(Ink.score)
                    .contentTransition(.numericText(value: scored ? score : 0))
                    .fixedSize()
                    .opacity(scored ? 1 : 0)
                    .position(scoreMiddle)
                // Gap: Outfit Bold 41 in the frame; GT Walsheim Medium here (`rankFigure`), which has no text style
                Text(verbatim: rank) // ds-lint-ignore: no_raw_text
                    .font(.custom(rankFace, fixedSize: rankFigure(rank))) // ds-lint-ignore: no_hand_set_type
                    .foregroundStyle(ColorScale.contentPrimary)
                    .fixedSize()
                    .position(rankMiddle)
            }
            .frame(width: FundRankBadge.side, height: FundRankBadge.side)
        }

        /// 437:7139
        private var watch: some View {
            let lime = scored ? limeSweep(score: score) : 0
            return ZStack(alignment: .topLeading) {
                Circle()
                    .fill(Ink.disc)
                    .frame(width: (radius - 0.4) * 2, height: (radius - 0.4) * 2)
                    .shadow(color: Color.black.opacity(cast.shade), radius: cast.soft, x: 0, y: 2) // Gap: the dial's own shadow, which is not a Shadow style. ds-lint-ignore: no_raw_shadow
                    .position(middle)
                Face()
                    .rotationEffect(.degrees(spin), anchor: UnitPoint(x: middle.x / FundRankBadge.side, y: middle.y / FundRankBadge.side))
                TopShade()
                // No hour markers: the dial's only colour is its lime
                ZStack {
                    if glowingRing {
                        GlowRing(
                            inner: ringInner, outer: ringOuter, from: ringStart, sweep: ringSweep, edgeTurn: ringEdgeTurn,
                            limeInner: limeInner, limeOuter: limeOuter, limeAt: limeStart, growsBack: true, lime: lime
                        )
                    } else {
                        Band(inner: ringInner, outer: ringOuter, from: ringStart, sweep: ringSweep)
                            .fill(Ink.ringEdge)
                            .shadow(color: Ink.ringShadow, radius: 2, x: 0, y: 4) // Gap: the ring's 0 4 4 at 25%, which is not a Shadow style. ds-lint-ignore: no_raw_shadow
                        Band(inner: ringInner + ringEdge, outer: ringOuter - ringEdge, from: ringStart + ringEdgeTurn, sweep: ringSweep - ringEdgeTurn * 2)
                            .fill(Ink.ring)
                        Band(inner: limeInner, outer: limeOuter, from: limeStart - lime, sweep: lime)
                            .fill(Ink.lime)
                    }
                }
                .frame(width: FundRankBadge.side, height: FundRankBadge.side)
                .scaleEffect(scored ? 1 : 0.84)
                .opacity(scored ? 1 : 0)
                .position(pictured.ring)
                // Gap: in the rank's face, as on a fund's page
                Text(verbatim: String(format: "%.1f", scored ? score : 0)) // ds-lint-ignore: no_raw_text
                    .font(.custom(FundDial.rankFace, fixedSize: FundDial.scoreSize)) // ds-lint-ignore: no_hand_set_type
                    .foregroundStyle(ColorScale.contentPrimary)
                    .contentTransition(.numericText(value: scored ? score : 0))
                    .fixedSize()
                    .opacity(scored ? 1 : 0)
                    .position(pictured.score)
                Group {
                    if rank == "1" {
                        One()
                            .fill(Ink.rank)
                            .frame(width: rankSize.width, height: rankSize.height)
                    } else {
                        Text(verbatim: rank) // ds-lint-ignore: no_raw_text
                            .font(.custom(rankFace, fixedSize: rankSize(rank))) // ds-lint-ignore: no_hand_set_type
                            .foregroundStyle(Ink.rank)
                            .fixedSize()
                            .frame(height: rankSize.height)
                    }
                }
                .position(pictured.rank)
            }
            .frame(width: FundRankBadge.side, height: FundRankBadge.side)
        }
    }

    // MARK: The wheel (917:6335)

    /// The wheel's outline in the dial's 200: its round, and the round of its opening the other way about, so
    /// that the opening is one however it is filled or shaded. Each is `inset` into the wheel
    struct WheelBand: Shape {
        var inset: CGFloat = 0

        func path(in rect: CGRect) -> Path {
            var path = Path()
            path.addArc(center: middle, radius: wheel.outer - inset, startAngle: .degrees(0), endAngle: .degrees(360), clockwise: false)
            path.closeSubpath()
            path.addArc(center: middle, radius: wheel.inner + inset, startAngle: .degrees(360), endAngle: .degrees(0), clockwise: true)
            path.closeSubpath()
            return path
        }
    }

    /// The wheel in its colours, which go round it from `wheelTurn`: this is what a turn takes round. `fallen`,
    /// its yellow is a soft red, which comes over the yellow as the dial is turned past the seventh rank
    struct Wheel: View {
        var fallen = false

        var body: some View {
            ZStack {
                band(Ink.wheel)
                band(Ink.wheelFallen)
                    .opacity(fallen ? 1 : 0)
            }
            .frame(width: FundRankBadge.side, height: FundRankBadge.side)
            .accessibilityHidden(true)
        }

        private func band(_ stops: [Gradient.Stop]) -> some View {
            WheelBand()
                .fill(
                    AngularGradient(
                        stops: stops, center: UnitPoint(x: middle.x / FundRankBadge.side, y: middle.y / FundRankBadge.side),
                        startAngle: .degrees(wheelTurn), endAngle: .degrees(wheelTurn + 360)
                    )
                )
        }
    }

    /// The shade inside the wheel's edges (0 6 14 at 9%: under its top, and under its opening) and the line
    /// inside them, which stay where they are as the wheel is turned
    struct WheelEdge: View {
        var body: some View {
            ZStack {
                // White, which the shade is cast on, laid over the wheel so that only the shade darkens it
                WheelBand()
                    .fill(Ink.channelLight.shadow(.inner(color: Ink.wheelShade, radius: wheelShade.soft, x: 0, y: wheelShade.down))) // Gap: the frame's 0 6 14 at 9% inside the wheel, which is not a Shadow style. ds-lint-ignore: no_raw_shadow
                    .blendMode(.multiply)
                WheelBand(inset: wheel.line / 2)
                    .stroke(Ink.wheelLine, lineWidth: wheel.line) // Gap: the wheel's line is 1 thick, not the hairline
            }
            .frame(width: FundRankBadge.side, height: FundRankBadge.side)
            .allowsHitTesting(false)
            .accessibilityHidden(true)
        }
    }

    /// The shadow the wheel casts, 0 3 36 at 9%, on the page and into its own opening
    struct WheelCast: View {
        var body: some View {
            WheelBand()
                .fill(Ink.wheelUnder)
                .shadow(color: Ink.wheelShade, radius: wheelCast.soft, x: 0, y: wheelCast.down) // Gap: the frame's 0 3 36 at 9%, which is not a Shadow style. ds-lint-ignore: no_raw_shadow
                .frame(width: FundRankBadge.side, height: FundRankBadge.side)
                .allowsHitTesting(false)
                .accessibilityHidden(true)
        }
    }

    // MARK: The words on the dial

    /// A word on the dial, each letter where the frame has it (`Letter`), its capitals `tall`. Drawn in the
    /// dial's own 200 × 200
    struct Letters: View {
        let letters: [Letter]
        let tall: CGFloat
        let ink: Color

        var body: some View {
            Canvas { context, _ in
                // The size at which the face's capitals are `tall`, and how far over a letter's foot the middle
                // of its line is
                let face = wordFace
                let size = tall / max(face.capHeight / face.pointSize, 0.1)
                let rise = (face.ascender + face.descender) / 2 / face.pointSize * size
                for its in letters {
                    var spot = context
                    spot.translateBy(x: its.foot.x, y: its.foot.y)
                    spot.rotate(by: .degrees(its.turned))
                    let drawn = Text(verbatim: String(its.letter)) // ds-lint-ignore: no_raw_text
                        .font(Font(face.withSize(size))) // ds-lint-ignore: no_hand_set_type
                        .foregroundStyle(ink)
                    spot.draw(drawn, at: CGPoint(x: 0, y: -rise), anchor: .center)
                }
            }
            .frame(width: FundRankBadge.side, height: FundRankBadge.side)
            .allowsHitTesting(false)
            .accessibilityHidden(true)
        }
    }

    // MARK: The ranks round the wheel

    /// The ranks as if written round the wheel in order, an hour apart: the wheel turned `turned` degrees from
    /// where the rank `anchor` was at its top. The rank at the top and the one either side of it are drawn, each
    /// where it is round the wheel and turned as the wheel is there, through the window between the wheel's
    /// words (`rankWindow`). `digits` is how many of the top rank's digits are in, as the dial ripples in; the
    /// ranks either side are there only once all of them are
    struct RankRing: View, Animatable {
        var turned: Double
        let anchor: Int
        let ranks: Int
        var digits: Int

        var animatableData: Double {
            get { turned }
            set { turned = newValue }
        }

        var body: some View {
            let last = max(ranks, 1)
            let top = min(max(anchor + Int((turned / rankHour).rounded()), 1), last)
            ZStack(alignment: .topLeading) {
                ForEach(Array(max(top - 1, 1)...min(top + 1, last)), id: \.self) { rank in
                    // How far round from the top this rank is
                    let round = turned - Double(rank - anchor) * rankHour
                    let away = min(max((abs(round) - rankWindow.near) / (rankWindow.far - rankWindow.near), 0), 1)
                    let written = String(rank)
                    // Gap: Outfit Bold 41 in the frame, which the app does not have; GT Walsheim Medium here
                    // (`rankFigure`), which has no text style
                    Text(verbatim: digits >= allDigits ? written : rank == top ? String(written.prefix(digits)) : "") // ds-lint-ignore: no_raw_text
                        .font(.custom(rankFace, fixedSize: rankFigure(written))) // ds-lint-ignore: no_hand_set_type
                        .foregroundStyle(ColorScale.contentPrimary)
                        .contentTransition(.numericText(value: Double(rank)))
                        .fixedSize()
                        .scaleEffect(1 - (1 - rankWindow.small) * CGFloat(away))
                        .rotationEffect(.degrees(round))
                        .opacity(1 - away * away * (3 - 2 * away))
                        .position(point(out: rankOut, degrees: rankAt + round))
                }
            }
            .frame(width: FundRankBadge.side, height: FundRankBadge.side)
            .mask {
                // The window: across the wheel's top between its two words, soft at its two sides
                LinearGradient(
                    stops: [
                        .init(color: Color.black.opacity(0), location: (rankMiddle.x - rankWindow.gone) / FundRankBadge.side), // ds-lint-ignore: no_colour_literal
                        .init(color: Color.black, location: (rankMiddle.x - rankWindow.clear) / FundRankBadge.side), // ds-lint-ignore: no_colour_literal
                        .init(color: Color.black, location: (rankMiddle.x + rankWindow.clear) / FundRankBadge.side), // ds-lint-ignore: no_colour_literal
                        .init(color: Color.black.opacity(0), location: (rankMiddle.x + rankWindow.gone) / FundRankBadge.side), // ds-lint-ignore: no_colour_literal
                    ],
                    startPoint: .leading, endPoint: .trailing
                )
            }
            .accessibilityHidden(true)
        }
    }

    // MARK: The score's half ring (917:6338)

    /// The half ring about the middle of its frame: its pale ground, and its fill, `filled` degrees of it from
    /// `fillAt`: lime green for a good score, and red for one that is not. The frame fills the ring with one
    /// angular gradient whose two ends meet where the fill stops: gold going round one way from there, and the
    /// ground's white going to its tint the other. Here the fill and the ground are two bands that meet there,
    /// so that the fill can go round with the score
    struct ScoreArc: View {
        var inner: CGFloat
        var outer: CGFloat
        var from: Double
        var sweep: Double
        var fillAt: Double
        var growsBack: Bool
        var filled: Double
        var good = true
        /// How much of the shadow it casts is there
        var shadow: Double = 1

        /// The ground's colours, to where the fill stops (the gradient's end): white there, and its tint from
        /// `arcPale` degrees before it
        private static let ground: [Gradient.Stop] = [
            .init(color: Ink.arcTint, location: 0), .init(color: Ink.arcTint, location: 1 - arcPale / 360), .init(color: Ink.arcWhite, location: 1),
        ]

        var body: some View {
            // Where the fill stops, which moves with the score
            let seam = growsBack ? fillAt - filled : fillAt + filled
            let whole = Band(inner: inner, outer: outer, from: from, sweep: sweep)
            ZStack {
                whole
                    .fill(Ink.arcTint)
                    .shadow(color: Ink.arcCast.opacity(shadow), radius: arcCast.soft, x: arcCast.across, y: 0) // Gap: the frame's 0 3 6 at 11%, turned with its ellipse; not a Shadow style. ds-lint-ignore: no_raw_shadow
                // The bands are drawn from the top and turned to where the fill stops
                Band(inner: inner, outer: outer, from: -(sweep - filled), sweep: sweep - filled)
                    .fill(AngularGradient(stops: Self.ground, center: .center, startAngle: .degrees(-90), endAngle: .degrees(270)))
                    .scaleEffect(x: growsBack ? 1 : -1)
                    .rotationEffect(.degrees(seam))
                // The red, and the green over it for a good score
                ForEach([false, true], id: \.self) { green in
                    Band(inner: inner, outer: outer, from: 0, sweep: filled)
                        .fill(AngularGradient(stops: green ? Ink.fillGood : Ink.fillPoor, center: .center, startAngle: .degrees(-90), endAngle: .degrees(270)))
                        .opacity(green && !good ? 0 : 1)
                        .scaleEffect(x: growsBack ? 1 : -1)
                        .rotationEffect(.degrees(seam))
                }
                // White, which the shade is cast on, laid over the ring so that only the shade darkens it
                whole
                    .fill(Ink.channelLight.shadow(.inner(color: Ink.arcShade, radius: arcShade.soft, x: arcShade.across, y: 0))) // Gap: the frame's 0 6 14 at 9% inside the ring, turned with its ellipse; not a Shadow style. ds-lint-ignore: no_raw_shadow
                    .blendMode(.multiply)
            }
            // 99 across to its 96 down
            .scaleEffect(x: arc.wide)
            .accessibilityHidden(true)
        }
    }

    // MARK: The shade inside the dial's edge

    /// 437:7894's inner shadow, 0 8 2 at 7%: a soft shade inside the top of the dial's edge, 8 deep at the top
    /// and thinning to nothing at the dial's two sides, as if the dial were sunk a little into its case
    struct TopShade: View {
        /// How far down the shade comes, and how soft its edge is
        static let depth: CGFloat = 8
        static let soft: CGFloat = 1

        var body: some View {
            Canvas { context, _ in
                let disc = CGRect(x: middle.x - radius, y: middle.y - radius, width: radius * 2, height: radius * 2)
                context.clip(to: Path(ellipseIn: disc))
                // All of the dial but the same round `depth` lower: what is left is the shade
                var shade = Path(disc.insetBy(dx: -12, dy: -12))
                shade.addEllipse(in: disc.offsetBy(dx: 0, dy: Self.depth))
                context.addFilter(.blur(radius: Self.soft))
                context.fill(shade, with: .color(Ink.dialShade), style: FillStyle(eoFill: true))
            }
            .frame(width: FundRankBadge.side, height: FundRankBadge.side)
            .allowsHitTesting(false)
            .accessibilityHidden(true)
        }
    }

    // MARK: The minutes' numerals

    /// The minute track's figures, drawn as lines: the picture's are in a squared, extended face (as Eurostile
    /// Extended is), every figure as wide as the nought but the 1. Only 0 to 6 are on the dial.
    enum Numerals {
        /// The figures of `number` side by side, their middle at the origin
        static func path(_ number: String) -> Path {
            let figures = Array(number)
            let widths = figures.map { $0 == "1" ? numeral.one : numeral.wide }
            let whole = widths.reduce(0, +) + numeral.gap * CGFloat(figures.count - 1)
            var all = Path()
            var x = -whole / 2
            for (figure, width) in zip(figures, widths) {
                all.addPath(one(figure, width: width).applying(CGAffineTransform(translationX: x, y: -numeral.height / 2)))
                x += width + numeral.gap
            }
            return all
        }

        /// One figure in a box `width` by the numerals' height, from its top leading corner
        static func one(_ figure: Character, width: CGFloat) -> Path {
            let half = numeral.line / 2
            let left = half, right = width - half, top = half, foot = numeral.height - half
            let mid = numeral.height / 2
            let round: CGFloat = 1.5
            // A short way down a side, where a figure's stroke ends
            let stub: CGFloat = 1.15
            var path = Path()
            switch figure {
            case "0":
                path.addRoundedRect(in: CGRect(x: left, y: top, width: right - left, height: foot - top), cornerSize: CGSize(width: round, height: round))
            case "1":
                path.move(to: CGPoint(x: 0, y: 1.5))
                path.addLine(to: CGPoint(x: right, y: top))
                path.addLine(to: CGPoint(x: right, y: numeral.height))
            case "2":
                line(&path, [(left, top + stub), (left, top), (right, top), (right, mid), (left, mid), (left, foot), (width, foot)], round)
            case "3":
                line(&path, [(left, top + stub), (left, top), (right, top), (right, foot), (left, foot), (left, foot - stub)], round)
                path.move(to: CGPoint(x: left + 1.7, y: mid))
                path.addLine(to: CGPoint(x: right, y: mid))
            case "4":
                let stem = right - 1.25
                line(&path, [(stem, 0), (left, mid + 1.05), (width, mid + 1.05)], 0.3)
                path.move(to: CGPoint(x: stem, y: 0))
                path.addLine(to: CGPoint(x: stem, y: numeral.height))
            case "5":
                line(&path, [(right, top), (left, top), (left, mid - 0.25), (right, mid - 0.25), (right, foot), (left, foot), (left, foot - stub)], round, first: 0.35)
            case "6":
                line(&path, [(right, top + stub), (right, top), (left, top), (left, foot), (right, foot), (right, mid), (left, mid)], round)
            default:
                break
            }
            return path
        }

        /// A line through the points, its corners rounded (the first corner by `first`, when it is given)
        private static func line(_ path: inout Path, _ points: [(CGFloat, CGFloat)], _ round: CGFloat, first: CGFloat? = nil) {
            let all = points.map { CGPoint(x: $0.0, y: $0.1) }
            path.move(to: all[0])
            for place in 1..<all.count - 1 {
                let here = all[place], next = all[place + 1], last = all[place - 1]
                let reach = min(hypot(here.x - last.x, here.y - last.y), hypot(next.x - here.x, next.y - here.y)) / 2
                path.addArc(tangent1End: here, tangent2End: next, radius: min(place == 1 ? first ?? round : round, reach))
            }
            path.addLine(to: all[all.count - 1])
        }
    }

    // MARK: The markers

    /// How much of a marker is drawn when it is `degrees` round from the top: none of it under the rank at twelve
    /// (within 12 degrees), all of it from 26 degrees away, where the markers either side of the rank are
    ///
    /// With `foot` at 1 none of it is drawn at the dial's foot either, where the ring is over the markers
    /// (541:11230 … 541:11234 cover those at five, six and seven): none within 40 degrees of the foot, all of
    /// it from 54 away, where the markers at four and eight are
    static func markerShows(at degrees: Double, foot: Double = 0) -> Double {
        let away = abs((degrees.truncatingRemainder(dividingBy: 360) + 540).truncatingRemainder(dividingBy: 360) - 180)
        let atTop = min(1, max(0, (away - 12) / 14))
        let atFoot = min(1, max(0, (180 - away - 40) / 14))
        return atTop * (1 - foot * (1 - atFoot))
    }

    /// The ten hour markers: enamel in a polished frame, lit from the top leading side, each with a small shadow.
    /// `spin` turns them about the dial's middle, as the outer part is turned; the light stays where it is.
    struct Markers: View, Animatable {
        var spin: Double = 0
        /// How far the markers at the dial's foot are hidden, where the ring is over them
        var foot: Double = 0

        var animatableData: AnimatablePair<Double, Double> {
            get { AnimatablePair(spin, foot) }
            set {
                spin = newValue.first
                foot = newValue.second
            }
        }

        /// Where the light comes from, and how a marker's shadow falls
        private static let light = CGVector(dx: -0.6, dy: -0.8)
        private static let cast = CGVector(dx: 0.45, dy: 0.95)

        var body: some View {
            Canvas { context, _ in
                for hour in hours {
                    guard let enamel = enamels[hour], let its = markers[hour] else { continue }
                    let marker = (long: its.long * unit, wide: its.wide * unit, frame: markerFrame)
                    let shows = markerShows(at: its.at + spin, foot: foot)
                    guard shows > 0.01 else { continue }
                    let turn = (its.points + spin) * .pi / 180
                    let at = point(out: its.out * unit, degrees: its.at + spin)
                    var spot = context
                    spot.opacity = shows
                    spot.translateBy(x: at.x, y: at.y)
                    spot.rotate(by: .radians(turn))
                    // The light and the shadow's fall, as this marker, which is turned, has them
                    let lit = Self.turned(Self.light, by: -turn)
                    let fall = Self.turned(Self.cast, by: -turn)

                    let glass = CGRect(x: -marker.wide / 2, y: -marker.long / 2, width: marker.wide, height: marker.long)
                    let rim = glass.insetBy(dx: -marker.frame, dy: -marker.frame)
                    let rimShape = Path(roundedRect: rim, cornerSize: CGSize(width: 1.2, height: 1.2))
                    let glassShape = Path(roundedRect: glass, cornerSize: CGSize(width: 0.6, height: 0.6))
                    let reach = marker.long / 2 + marker.frame

                    // Its shadow on the dial, and the frame: polished, light to shade across it
                    var under = spot
                    under.addFilter(.shadow(color: Ink.markerShadow, radius: 0.7, x: fall.dx, y: fall.dy)) // Gap: a marker's own small shadow, which is not a Shadow style. ds-lint-ignore: no_raw_shadow
                    under.fill(rimShape, with: .color(Ink.frameMid))
                    spot.fill(rimShape, with: .linearGradient(
                        Gradient(stops: [.init(color: Ink.frameLit, location: 0), .init(color: Ink.frameLit, location: 0.35), .init(color: Ink.frameMid, location: 0.6), .init(color: Ink.frameShade, location: 1)]),
                        startPoint: CGPoint(x: lit.dx * reach, y: lit.dy * reach), endPoint: CGPoint(x: -lit.dx * reach, y: -lit.dy * reach)
                    ))
                    spot.stroke(rimShape, with: .color(Ink.frameLine), lineWidth: 0.3) // Gap: the line round the frame is 0.3, not the hairline

                    // The enamel: its colour, lighter where the light catches its edge, in shade at the other
                    spot.fill(glassShape, with: .linearGradient(
                        Gradient(stops: [.init(color: Color(hex: enamel.lit), location: 0), .init(color: Color(hex: enamel.base), location: 0.3), .init(color: Color(hex: enamel.base), location: 0.72), .init(color: Color(hex: enamel.shade), location: 1)]), // Gap: the enamels' colours are the picture's
                        startPoint: CGPoint(x: lit.dx * marker.long * 0.42, y: lit.dy * marker.long * 0.42), endPoint: CGPoint(x: -lit.dx * marker.long * 0.42, y: -lit.dy * marker.long * 0.42)
                    ))
                    // The enamel's edge, where it rounds up to the frame: lighter towards the light, in shade away
                    // from it
                    spot.stroke(Path(roundedRect: glass.insetBy(dx: 0.3, dy: 0.3), cornerSize: CGSize(width: 0.45, height: 0.45)), with: .linearGradient(
                        Gradient(colors: [Color(hex: enamel.lit).opacity(0.95), Color(hex: enamel.lit).opacity(0.35), Color(hex: enamel.shade).opacity(0.9)]), // Gap: the enamels' colours are the picture's
                        startPoint: CGPoint(x: lit.dx * reach, y: lit.dy * reach), endPoint: CGPoint(x: -lit.dx * reach, y: -lit.dy * reach)
                    ), lineWidth: 0.6) // Gap: the enamel's edge is 0.6, not the hairline
                    spot.stroke(glassShape, with: .color(Ink.enamelLine), lineWidth: 0.25) // Gap: the frame's shade on the enamel is 0.25, not the hairline
                }
            }
            .frame(width: FundRankBadge.side, height: FundRankBadge.side)
            .accessibilityHidden(true)
        }

        private static func turned(_ vector: CGVector, by turn: Double) -> CGVector {
            CGVector(dx: vector.dx * CGFloat(cos(turn)) - vector.dy * CGFloat(sin(turn)), dy: vector.dx * CGFloat(sin(turn)) + vector.dy * CGFloat(cos(turn)))
        }
    }

    // MARK: The ring

    /// A part of a ring about the middle of its frame: between two radii, from `from` degrees round from the top
    /// and on, clockwise, for `sweep`, its ends cut straight across. All of it moves from one ring to another
    struct Band: Shape {
        var inner: CGFloat
        var outer: CGFloat
        var from: Double
        var sweep: Double

        var animatableData: AnimatablePair<AnimatablePair<CGFloat, CGFloat>, AnimatablePair<Double, Double>> {
            get { AnimatablePair(AnimatablePair(inner, outer), AnimatablePair(from, sweep)) }
            set {
                inner = newValue.first.first
                outer = newValue.first.second
                from = newValue.second.first
                sweep = newValue.second.second
            }
        }

        func path(in rect: CGRect) -> Path {
            var path = Path()
            guard sweep > 0.01, outer > inner else { return path }
            let about = CGPoint(x: rect.midX, y: rect.midY)
            // Degrees round from the top, clockwise, as an angle from the trailing side
            let start = Angle.degrees(from - 90), end = Angle.degrees(from + sweep - 90)
            path.addArc(center: about, radius: outer, startAngle: start, endAngle: end, clockwise: false)
            path.addArc(center: about, radius: inner, startAngle: end, endAngle: start, clockwise: true)
            path.closeSubpath()
            return path
        }
    }

    // MARK: The glowing ring (an experiment)

    /// The ring as the owner's picture has it: a white rim raised off the dial, casting a wide soft shadow, a
    /// channel sunk in it that the rim casts into, small marks along the channel, and the score as a green band with rounded corners,
    /// deeper at its inside and brighter at its outside, lighter still at its end, whose light goes on along the
    /// channel past that end and dies away. Each part goes round with the score as the lime did.
    struct GlowRing: View {
        var inner: CGFloat
        var outer: CGFloat
        var from: Double
        var sweep: Double
        var edgeTurn: Double
        var limeInner: CGFloat
        var limeOuter: CGFloat
        var limeAt: Double
        var growsBack: Bool
        var lime: Double
        var shadow: Double = 0.25

        /// How far round the light goes past the band's end, and how far back along the band its end is lighter
        private static let glow = 64.0
        private static let lit = 46.0
        /// How far short of the channel's ends the band stops, in degrees
        private static let short = 0.8

        var body: some View {
            // The band's end that moves with the score, and which way round from it the channel is empty
            // The rim outside the channel is thick, as the picture's is: a sixth of the ring across
            let rim = max(ringEdge, (outer - inner) * 0.16)
            let channel = Band(inner: inner + ringEdge, outer: outer - rim, from: from + edgeTurn, sweep: sweep - edgeTurn * 2)
            // The band is in the channel, wall to wall, and stops just short of the channel's ends
            let limeInner = inner + ringEdge, limeOuter = outer - rim
            let first = max(growsBack ? limeAt - lime : limeAt, from + edgeTurn + Self.short)
            let last = min(growsBack ? limeAt : limeAt + lime, from + sweep - edgeTurn - Self.short)
            let tip = growsBack ? first : last
            // The light past the band's end dies away within what is left of the channel
            let glow = min(Self.glow, max(0.01, growsBack ? tip - from - edgeTurn : from + sweep - edgeTurn - tip))
            let band = RoundBand(inner: limeInner, outer: limeOuter, from: first, sweep: lime > 0.01 ? max(0, last - first) : 0, corner: (limeOuter - limeInner) * 0.11)
            // The picture's depth is in shadows as wide as the ring is, so they are set by its width
            let wide = outer - inner
            ZStack {
                // The rim, raised: its shadow falls wide and soft on the dial under it
                Band(inner: inner, outer: outer, from: from, sweep: sweep)
                    .fill(Ink.ring)
                    .shadow(color: Ink.ringShadow.opacity(shadow / 0.25 * 0.5), radius: wide * 0.1, x: 0, y: wide * 0.08) // Gap: the rim's close shadow, which is not a Shadow style. ds-lint-ignore: no_raw_shadow
                    .shadow(color: Ink.ringShadow.opacity(shadow / 0.25 * 0.7), radius: wide * 0.34, x: 0, y: wide * 0.3) // Gap: the picture's wide soft shadow under the rim, which is not a Shadow style. ds-lint-ignore: no_raw_shadow
                    // Not into the ring's middle, which is as high as the rim is
                    .mask(Outside(hole: inner).fill(style: FillStyle(eoFill: true)))
                channel.fill(Ink.channel)
                // The band's light going on past its end, drawn from the top and turned to the end
                Band(inner: limeInner, outer: limeOuter, from: -glow, sweep: glow)
                    .fill(
                        AngularGradient(
                            stops: [
                                .init(color: Ink.glowMid.opacity(0), location: 0), .init(color: Ink.glowMid.opacity(0.16), location: 0.45),
                                .init(color: Ink.glowMid.opacity(0.62), location: 1),
                            ],
                            center: .center, startAngle: .degrees(-90 - glow), endAngle: .degrees(-90)
                        )
                    )
                    .scaleEffect(x: growsBack ? 1 : -1)
                    .rotationEffect(.degrees(tip))
                    .opacity(lime > 0.01 ? 1 : 0)
                    .mask(channel)
                ChannelMarks(inner: inner + ringEdge, outer: outer - rim, from: from + edgeTurn, sweep: sweep - edgeTurn * 2)
                    .fill(Ink.channelTick)
                band.fill(
                    RadialGradient(
                        stops: [.init(color: Ink.glowDeep, location: 0), .init(color: Ink.glowMid, location: 0.55), .init(color: Ink.glowBright, location: 1)],
                        center: .center, startRadius: limeInner, endRadius: limeOuter
                    )
                )
                // Lighter toward the end that moves
                Band(inner: limeInner, outer: limeOuter, from: 0, sweep: Self.lit)
                    .fill(
                        AngularGradient(
                            stops: [.init(color: Ink.glowTip.opacity(0.6), location: 0), .init(color: Ink.glowTip.opacity(0), location: 1)],
                            center: .center, startAngle: .degrees(-90), endAngle: .degrees(-90 + Self.lit)
                        )
                    )
                    .scaleEffect(x: growsBack ? 1 : -1)
                    .rotationEffect(.degrees(tip))
                    .mask(band)
                // The channel is sunk under the rim, which casts into it over the band too: a soft shadow under
                // the edge above, and a finer one all the way round where the channel's walls are
                channel
                    .fill(
                        Ink.channelLight
                            .shadow(.inner(color: Ink.channelShade, radius: wide * 0.17, x: 0, y: wide * 0.13)) // Gap: the picture's shadow in the channel, which is not a Shadow style. ds-lint-ignore: no_raw_shadow
                            .shadow(.inner(color: Ink.channelWall, radius: wide * 0.05, x: 0, y: 0)) // Gap: the channel's walls, which is not a Shadow style. ds-lint-ignore: no_raw_shadow
                    )
                    .blendMode(.multiply)
            }
        }
    }

    /// Everything but a round hole about the middle: what a shadow is let fall on
    struct Outside: Shape {
        var hole: CGFloat

        var animatableData: CGFloat {
            get { hole }
            set { hole = newValue }
        }

        func path(in rect: CGRect) -> Path {
            var path = Path(rect.insetBy(dx: -rect.width, dy: -rect.height))
            path.addEllipse(in: CGRect(x: rect.midX - hole, y: rect.midY - hole, width: hole * 2, height: hole * 2))
            return path
        }
    }

    /// A band of a ring with its four corners rounded
    struct RoundBand: Shape {
        var inner: CGFloat
        var outer: CGFloat
        var from: Double
        var sweep: Double
        var corner: CGFloat

        var animatableData: AnimatablePair<AnimatablePair<CGFloat, CGFloat>, AnimatablePair<Double, AnimatablePair<Double, CGFloat>>> {
            get { AnimatablePair(AnimatablePair(inner, outer), AnimatablePair(from, AnimatablePair(sweep, corner))) }
            set {
                inner = newValue.first.first
                outer = newValue.first.second
                from = newValue.second.first
                sweep = newValue.second.second.first
                corner = newValue.second.second.second
            }
        }

        func path(in rect: CGRect) -> Path {
            var path = Path()
            guard sweep > 0.01, outer > inner, inner > 0 else { return path }
            let about = CGPoint(x: rect.midX, y: rect.midY)
            // No rounder than half the band's width, or half its length along its inside
            let round = min(corner, (outer - inner) / 2, CGFloat(sweep * .pi / 180) * inner / 2)
            let turnOut = Double(round / outer) * 180 / .pi, turnIn = Double(round / inner) * 180 / .pi
            let end = from + sweep
            func at(_ out: CGFloat, _ degrees: Double) -> CGPoint { FundDial.point(out: out, degrees: degrees, about: about) }
            path.move(to: at(outer, from + turnOut))
            path.addArc(center: about, radius: outer, startAngle: .degrees(from + turnOut - 90), endAngle: .degrees(end - turnOut - 90), clockwise: false)
            path.addArc(tangent1End: at(outer, end), tangent2End: at(outer - round, end), radius: round)
            path.addLine(to: at(inner + round, end))
            path.addArc(tangent1End: at(inner, end), tangent2End: at(inner, end - turnIn), radius: round)
            path.addArc(center: about, radius: inner, startAngle: .degrees(end - turnIn - 90), endAngle: .degrees(from + turnIn - 90), clockwise: true)
            path.addArc(tangent1End: at(inner, from), tangent2End: at(inner + round, from), radius: round)
            path.addLine(to: at(outer - round, from))
            path.addArc(tangent1End: at(outer, from), tangent2End: at(outer, from + turnOut), radius: round)
            path.closeSubpath()
            return path
        }
    }

    /// The small square marks along the middle of the channel, one every thirty degrees round from the top, each
    /// turned to the ring
    struct ChannelMarks: Shape {
        var inner: CGFloat
        var outer: CGFloat
        var from: Double
        var sweep: Double

        var animatableData: AnimatablePair<AnimatablePair<CGFloat, CGFloat>, AnimatablePair<Double, Double>> {
            get { AnimatablePair(AnimatablePair(inner, outer), AnimatablePair(from, sweep)) }
            set {
                inner = newValue.first.first
                outer = newValue.first.second
                from = newValue.second.first
                sweep = newValue.second.second
            }
        }

        func path(in rect: CGRect) -> Path {
            var path = Path()
            guard outer > inner else { return path }
            let about = CGPoint(x: rect.midX, y: rect.midY)
            let side = (outer - inner) * 0.085
            for degrees in stride(from: 0.0, to: 360, by: 30) {
                // Only those well inside the channel's ends
                let along = (degrees - from).truncatingRemainder(dividingBy: 360)
                let round = along < 0 ? along + 360 : along
                guard round > 10, round < sweep - 10 else { continue }
                let at = FundDial.point(out: (inner + outer) / 2, degrees: degrees, about: about)
                let mark = Path(CGRect(x: -side / 2, y: -side / 2, width: side, height: side))
                path.addPath(mark.applying(CGAffineTransform(translationX: at.x, y: at.y).rotated(by: CGFloat(degrees * .pi / 180))))
            }
            return path
        }
    }

    // MARK: The zoomed dial's minute track

    /// The finer minute track (the rim of 454:10540): its white, the line where it steps down, and a tick every
    /// two degrees, longer at each minute and longer and heavier at each five. `ground` is how much of its white
    /// is drawn; with `sides` at 1 only the ticks at its two sides are, fading towards its top and its foot, as
    /// the ring of ticks in the dial taken apart is seen
    struct Rim: View, Animatable {
        var ground: Double
        var sides: Double

        var animatableData: AnimatablePair<Double, Double> {
            get { AnimatablePair(ground, sides) }
            set {
                ground = newValue.first
                sides = newValue.second
            }
        }

        /// How much of a tick `degrees` round is seen in the dial taken apart: all of it within 24 degrees of
        /// the track's two sides (a little under the level), none beyond 40
        static func atSide(_ degrees: Double) -> Double {
            let from = min(abs(degrees - 98), abs(degrees - 262))
            return min(1, max(0, (40 - from) / 16))
        }

        var body: some View {
            Canvas { context, _ in
                let about = rim.middle
                if ground > 0.01 {
                    var under = context
                    under.opacity = ground
                    let disc = CGRect(x: about.x - rim.radius, y: about.y - rim.radius, width: rim.radius * 2, height: rim.radius * 2)
                    under.fill(Path(ellipseIn: disc), with: .color(Ink.rim))
                    under.stroke(Path(ellipseIn: disc.insetBy(dx: 0.25, dy: 0.25)), with: .color(Ink.rimEdge), lineWidth: 0.5) // Gap: the track's edge is 0.5, not the hairline
                    let step = CGRect(x: about.x - rim.step, y: about.y - rim.step, width: rim.step * 2, height: rim.step * 2)
                    under.stroke(Path(ellipseIn: step), with: .color(Ink.rimStep), lineWidth: 0.7) // Gap: the step's line is 0.7, not the hairline
                }
                for place in 0..<180 {
                    let degrees = Double(place) * 2
                    let five = place % 15 == 0, minute = place % 3 == 0
                    // Apart, only the minutes' ticks at the two sides are left, all of one short length and
                    // one weight
                    let shows = (1 - sides * (1 - Self.atSide(degrees))) * (minute ? 1 : 1 - sides)
                    guard shows > 0.01 else { continue }
                    let whole = five ? rim.five : minute ? rim.minute : rim.fine
                    let out = whole + (rim.inner + rim.apart - whole) * CGFloat(sides)
                    let weight = (five ? 1.7 : minute ? 0.9 : 0.75) * (1 - sides) + 0.7 * sides
                    var mark = Path()
                    mark.move(to: point(out: rim.inner, degrees: degrees, about: about))
                    mark.addLine(to: point(out: out, degrees: degrees, about: about))
                    var spot = context
                    spot.opacity = shows
                    spot.stroke(mark, with: .color(Ink.track), style: StrokeStyle(lineWidth: weight, lineCap: .butt)) // Gap: the ticks' own weights
                }
            }
            .frame(width: rim.side, height: rim.side)
            .accessibilityHidden(true)
        }
    }

    // MARK: A tilted part

    /// A disc tilted back, as the parts of the dial taken apart are: its top, an ellipse `squash` of the disc's
    /// height, and under it its edge, `wall` deep, in a line. Flat (`squash` 1, `wall` 0) it is a plain disc. A
    /// `hole` is drawn in its top, `down` from its middle.
    struct Slab: View {
        let radius: CGFloat
        var squash: CGFloat
        var wall: CGFloat
        let top: Color
        let hole: (down: CGFloat, across: CGFloat, deep: CGFloat)?

        var body: some View {
            ZStack {
                SlabSide(squash: squash, wall: wall)
                    .fill(Ink.slabSide)
                SlabSide(squash: squash, wall: wall)
                    .stroke(Ink.slabLine, lineWidth: 0.4) // Gap: the line round a tilted part is 0.4, not the hairline
                SlabSide(squash: squash, wall: 0)
                    .fill(top)
                SlabSide(squash: squash, wall: 0)
                    .stroke(Ink.slabLine.opacity(0.7), lineWidth: 0.4) // Gap: the line round a tilted part is 0.4, not the hairline
                if let hole {
                    Ellipse()
                        .fill(Ink.holeFill)
                        .overlay(Ellipse().stroke(Ink.holeRim, lineWidth: 0.4)) // Gap: the hole's rim is 0.4, not the hairline
                        .frame(width: hole.across * 2, height: hole.deep * 2)
                        .offset(y: hole.down)
                }
            }
            .frame(width: radius * 2, height: radius * 2)
            .accessibilityHidden(true)
        }
    }

    /// A tilted disc's outline with its edge: the ellipse of its top about the middle of the frame, and the same
    /// ellipse `wall` lower, joined down their sides
    struct SlabSide: Shape {
        var squash: CGFloat
        var wall: CGFloat

        var animatableData: AnimatablePair<CGFloat, CGFloat> {
            get { AnimatablePair(squash, wall) }
            set {
                squash = newValue.first
                wall = newValue.second
            }
        }

        func path(in rect: CGRect) -> Path {
            let across = rect.width / 2, deep = across * squash
            let top = CGRect(x: rect.midX - across, y: rect.midY - deep, width: across * 2, height: deep * 2)
            guard wall > 0.01 else { return Path(ellipseIn: top) }
            var path = Path()
            // Over the top's far half, down the trailing side, back under the lower ellipse's near half, and up
            path.addArc(center: .zero, radius: 1, startAngle: .degrees(180), endAngle: .degrees(0), clockwise: false, transform: CGAffineTransform(translationX: rect.midX, y: rect.midY).scaledBy(x: across, y: deep))
            path.addLine(to: CGPoint(x: rect.midX + across, y: rect.midY + wall))
            path.addArc(center: .zero, radius: 1, startAngle: .degrees(0), endAngle: .degrees(180), clockwise: false, transform: CGAffineTransform(translationX: rect.midX, y: rect.midY + wall).scaledBy(x: across, y: deep))
            path.closeSubpath()
            return path
        }
    }

    // MARK: The rank's "1"

    /// The frame's numeral (433:5158), as its picture has it: a slab-footed 1 with a straight flag, traced round
    /// its outline in 29 places
    struct One: Shape {
        private static let outline: [(CGFloat, CGFloat)] = [
            (0.542, 0.000), (0.696, 0.000), (0.701, 0.003), (0.696, 0.087), (0.696, 0.827), (0.701, 0.851), (0.722, 0.880),
            (0.767, 0.898), (0.800, 0.903), (0.998, 0.904), (1.000, 0.997), (0.995, 1.000), (0.214, 1.000), (0.002, 1.000),
            (0.000, 0.908), (0.005, 0.903), (0.214, 0.903), (0.249, 0.898), (0.283, 0.886), (0.306, 0.866), (0.314, 0.853),
            (0.321, 0.825), (0.321, 0.219), (0.314, 0.213), (0.297, 0.216), (0.007, 0.337), (0.000, 0.335), (0.002, 0.219),
            (0.347, 0.076),
        ]

        func path(in rect: CGRect) -> Path {
            var path = Path()
            for (place, spot) in Self.outline.enumerated() {
                let point = CGPoint(x: rect.minX + spot.0 * rect.width, y: rect.minY + spot.1 * rect.height)
                if place == 0 { path.move(to: point) } else { path.addLine(to: point) }
            }
            path.closeSubpath()
            return path
        }
    }
}

/// A coin's two sides as it turns about its upright by `angle` degrees (turned by the caller): the front while it
/// faces forward, the back once it has turned past edge on. The back is drawn mirrored, so that the turn shows it
/// the right way round.
private struct CoinFaces<Front: View, Back: View>: View, Animatable {
    var angle: Double
    let front: Front
    let back: Back

    var animatableData: Double {
        get { angle }
        set { angle = newValue }
    }

    var body: some View {
        let facing = (angle.truncatingRemainder(dividingBy: 360) + 360).truncatingRemainder(dividingBy: 360)
        let showsBack = facing >= 90 && facing < 270
        ZStack {
            front.opacity(showsBack ? 0 : 1)
            back
                .scaleEffect(x: -1, y: 1, anchor: UnitPoint(x: FundDial.middle.x / FundRankBadge.side, y: FundDial.middle.y / FundRankBadge.side))
                .opacity(showsBack ? 1 : 0)
        }
    }
}

/// A drag on the view it is behind, from a pan on the page's scroll view (as the cards' swipe is,
/// `RightSwipeAttach`). It begins only on the view, and only when `begins` says so of where the finger is on the
/// view and the way it is going; otherwise the drag is the page's scroll's. Gives where the finger is on the view
/// and how far across it has gone, and on letting go how far across and its speed across.
private struct DialDragAttach: UIViewRepresentable {
    let begins: (CGPoint, CGVector) -> Bool
    /// Where the finger is on the dial, and how far it has gone since the drag began
    let onChanged: (CGPoint, CGVector) -> Void
    let onEnded: (CGFloat, CGFloat) -> Void

    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> AnchorView {
        let view = AnchorView()
        view.isUserInteractionEnabled = false
        view.backgroundColor = .clear
        view.coordinator = context.coordinator
        return view
    }

    func updateUIView(_ view: AnchorView, context: Context) {
        context.coordinator.begins = begins
        context.coordinator.onChanged = onChanged
        context.coordinator.onEnded = onEnded
    }

    final class AnchorView: UIView {
        weak var coordinator: Coordinator?
        override func didMoveToWindow() {
            super.didMoveToWindow()
            coordinator?.attach(to: self)
        }
        override func layoutSubviews() {
            super.layoutSubviews()
            coordinator?.attach(to: self)
        }
    }

    final class Coordinator: NSObject, UIGestureRecognizerDelegate {
        var begins: (CGPoint, CGVector) -> Bool = { _, _ in false }
        var onChanged: (CGPoint, CGVector) -> Void = { _, _ in }
        var onEnded: (CGFloat, CGFloat) -> Void = { _, _ in }
        private weak var anchor: UIView?
        private var pan: UIPanGestureRecognizer?

        func attach(to anchor: UIView) {
            guard pan == nil, anchor.window != nil else { return }
            var v: UIView? = anchor.superview
            while let view = v, !(view is UIScrollView) { v = view.superview }
            let scrollView = v as? UIScrollView
            guard let host = scrollView ?? anchor.window else { return }
            self.anchor = anchor
            let pan = UIPanGestureRecognizer(target: self, action: #selector(handle(_:)))
            pan.delegate = self
            host.addGestureRecognizer(pan)
            scrollView?.panGestureRecognizer.require(toFail: pan)
            self.pan = pan
        }

        @objc private func handle(_ pan: UIPanGestureRecognizer) {
            let moved = pan.translation(in: pan.view)
            let dx = moved.x
            switch pan.state {
            case .began, .changed: onChanged(anchor.map { pan.location(in: $0) } ?? .zero, CGVector(dx: moved.x, dy: moved.y))
            case .ended, .cancelled, .failed: onEnded(dx, pan.velocity(in: pan.view).x)
            default: break
            }
        }

        func gestureRecognizerShouldBegin(_ gesture: UIGestureRecognizer) -> Bool {
            guard let pan = gesture as? UIPanGestureRecognizer, let anchor, !WidgetGestures.suspended else { return false }
            let place = pan.location(in: anchor)
            guard anchor.bounds.insetBy(dx: -12, dy: -12).contains(place) else { return false }
            // Which way the finger is going: by how far it has gone, or, when that still reads nothing as the pan
            // asks to begin, by its speed
            let t = pan.translation(in: pan.view)
            let way = t == .zero ? pan.velocity(in: pan.view) : t
            return begins(place, CGVector(dx: way.x, dy: way.y))
        }

        func gestureRecognizer(_ g: UIGestureRecognizer, shouldRecognizeSimultaneouslyWith other: UIGestureRecognizer) -> Bool {
            false
        }
    }
}

#Preview {
    FundRankBadge()
        .padding()
}
