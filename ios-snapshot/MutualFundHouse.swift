import SwiftUI

/// The fund house's card at the foot of a fund's page (Figma `sub7vIn6sMBlHb4SIWHyek` node 286:10328), 474 tall:
/// the house's logo, its name on two lines, when it was incorporated, three facts (what it manages, its phone and
/// its address) and two outlined pills, "View fund" and "Fund obkective", as the frame writes them.
///
/// The logo and the name are the house of the fund whose page it is. The app has nothing else on a house, so the
/// date and the three facts are the frame's own (Mahindra Manulife's, as written) for every house: samples. The
/// pills do nothing yet: no frame draws what they open.
struct FundHouseCard: View {
    /// The house's name without "Mutual Fund": "Kotak Mahindra"
    let house: String
    /// The house's logo, an image set's name
    let logo: String

    var body: some View {
        Surface(surface: .surfaceWidget, radius: .radius23) {
            VStack(spacing: 0) {
                // 286:10331: the logo on its tile, 51 across
                FundHouseLogo(name: logo, side: 51, house: house)
                    .accessibilityHidden(true)
                // 286:10329, 251 across. Gap: Reckless Medium 35/39 has no text style (H2 is Regular 35/51)
                GapText(house, family: .reckless, medium: true, size: 35, lineHeight: 39, color: ColorScale.contentPrimary)
                    .multilineTextAlignment(.center)
                    .fixedSize(horizontal: false, vertical: true)
                    .frame(width: 251)
                    .accessibilityAddTraits(.isHeader)
                    .padding(.top, 12.5) // Gap: 12.5 under the logo, no spacing token
                // 286:10330. Gap: P4 on the 21 pt line this file gives it (the token's line is 23)
                GapText("Date of incorporation: 5 Aug 1994", family: .walsheim, medium: false, size: 15, lineHeight: 21, color: ColorScale.contentTertiary)
                    .fixedSize()
                    .padding(.top, 11) // Gap: 11 under the name, no spacing token
                VStack(alignment: .leading, spacing: 21) { // Gap: the facts are 50 apart, 21 under each; no spacing token
                    fact("Total AUM") { figure("Rs51,91,100 Cr") }
                    fact("Phone") { figure("022-61152100") }
                    fact("Address") {
                        // 286:10346, 176 across, as written. Gap: P4 on the 21 pt line this file gives it
                        GapText("The capital Building, Behind ICICI Bank, G Bloack", family: .walsheim, medium: false, size: 15, lineHeight: 21, color: ColorScale.contentTertiary)
                            .fixedSize(horizontal: false, vertical: true)
                            .frame(width: 176, alignment: .leading)
                    }
                }
                .padding(.leading, 49) // Gap: the facts' names start 49 in, no spacing token
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.top, 24) // Gap: 24 under the date, no spacing token
                // 286:10334: the two pills share the row, 17 apart
                HStack(spacing: 17) { // Gap: 17 between the pills, no spacing token
                    pill("View fund")
                    pill("Fund obkective")
                }
                .padding(.horizontal, 27) // Gap: 27 from the card's edges, no spacing token
                .padding(.top, 22) // Gap: 22 under the address, no spacing token
            }
            .padding(.top, 20.5) // Gap: 20.5 over the logo, no spacing token
            .padding(.bottom, 24.6) // Gap: 24.6 under the pills, no spacing token
            .frame(maxWidth: .infinity)
        }
    }

    /// 286:10341: a fact's name, in a column 125 across, and what it is after it
    private func fact<Value: View>(_ name: String, @ViewBuilder value: () -> Value) -> some View {
        HStack(alignment: .top, spacing: 0) {
            // Gap: P2 on the 27 pt line this file gives it (the token's line is 29)
            GapText(name, family: .walsheim, medium: false, size: 19, lineHeight: 27, color: ColorScale.contentTertiary)
                .fixedSize()
                .frame(width: 125, alignment: .leading)
            value()
        }
        .accessibilityElement(children: .combine)
    }

    /// 286:10344. Gap: Rg 21/29 has no text style
    private func figure(_ written: String) -> some View {
        GapText(written, family: .walsheim, medium: false, size: 21, lineHeight: 29, color: ColorScale.contentPrimary)
            .fixedSize()
    }

    /// 541:11062, 541:11065 (286:10335 before them, which had a chevron after the words): an outlined pill 46.4
    /// tall with its words in the middle. The two share the row evenly
    private func pill(_ title: String) -> some View {
        Button {
            Haptics.tap()
        } label: {
            // Gap: the frame gives the outline a shadow, which a 0.7 pt line with nothing inside it does not show
            Surface(shape: .capsule, border: .borderStrong, shadow: .none) {
                DsText(title, variant: .h6)
                    .lineLimit(1)
                    .minimumScaleFactor(0.85)
                    .padding(.horizontal, SpacingScale.spaceMdLg)
                    .frame(maxWidth: .infinity)
                    .frame(height: 46.4)
            }
            .contentShape(Capsule())
        }
        .buttonStyle(.plain)
        .frame(maxWidth: .infinity)
    }
}
