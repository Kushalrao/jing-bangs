import Foundation

/// One scheme from the list of active mutual funds in India: 1,150 Direct plan, Growth option schemes with their
/// classification, returns and NAV (a fund's Regular plan is made from its Direct one, `regularPlan`). It is the list that search and categorisation in the mutual funds pages are
/// to be built on.
///
/// The list is a copy, in `Resources/mutual_funds.json`, of the owner's sheet "Active mutual funds in India —
/// metadata and returns" (a Claude sheet of the owner's, whose link is not kept in this public repo; sheet "Active funds", read on
/// 2026-11-23 at its revision 4; its NAVs are of 20 and 22 November 2026). To refresh it, read the sheet again
/// and rewrite the file with the same keys.
///
/// The category pages list it, and the second homepage's lists are drawn from it. The first homepage
/// (`-mfHomeV1`) still draws the frames' own funds (`MutualFund`), with the figures the frames give them.
struct ListedFund: Identifiable, Decodable, Hashable {
    /// The AMFI scheme code
    let id: Int
    /// The scheme's name without its plan and option: "HDFC Small Cap Fund"
    let name: String
    /// The name as listed: "HDFC Small Cap Fund - Direct Plan - Growth"
    let listedName: String
    /// "Equity", "Debt", "Hybrid", "Solution oriented" or "Life cycle"
    let assetClass: String
    /// The SEBI category: "Small Cap Fund", "Liquid Fund", "Sectoral/ Thematic" …
    let category: String
    /// "Large cap", "Mid cap", "Small cap", "Flexi cap (any)" …, "Not cap-specific", or "n/a" outside equity
    let capFocus: String
    /// Returns in percent; the three- and five-year ones are a year (CAGR). A fund younger than a period has none.
    private(set) var oneYear: Double?
    private(set) var threeYear: Double?
    private(set) var fiveYear: Double?
    /// A year since the fund began, in percent
    private(set) var sinceInception: Double
    /// The fund house, as listed: "HDFC Mutual Fund"
    let amc: String
    /// When the Direct plan began, "yyyy-MM-dd"
    let inception: String
    let nav: Double
    /// The day the NAV is of, "yyyy-MM-dd"
    let navDate: String
    let isin: String?
    /// It is the fund's Regular plan (`regularPlan`), not the Direct one the list has
    private(set) var regular = false

    private enum CodingKeys: String, CodingKey {
        case id = "s", name = "n", listedName = "f", assetClass = "a", category = "c", capFocus = "m"
        case oneYear = "y1", threeYear = "y3", fiveYear = "y5", sinceInception = "si"
        case amc = "h", inception = "d", nav = "v", navDate = "vd", isin = "i"
    }

    /// The fund house without "Mutual Fund": "HDFC"
    var house: String {
        amc.replacingOccurrences(of: " Mutual Fund", with: "", options: .caseInsensitive)
    }

    /// The fund house's logo, an image set's name, for the houses the app has one for
    var logo: String? {
        MutualFundCatalogue.logos[amc]
    }

    /// The return to show for it: a year over three years, or over the longest shorter stretch it has run
    var headline: Double {
        threeYear ?? oneYear ?? sinceInception
    }

    /// The fund's Regular plan, the one sold through a distributor, whose commission its investors pay for each
    /// year. The list has Direct plans only, so this is made from the Direct one: the same fund with every return
    /// lower by what the plan costs more (`regularCost`). It keeps the Direct plan's scheme code, NAV and score.
    /// Its figures are sample figures, not the Regular plan's real ones.
    var regularPlan: ListedFund {
        guard !regular else { return self }
        var plan = self
        plan.regular = true
        plan.oneYear = oneYear.map { $0 - regularCost }
        plan.threeYear = threeYear.map { $0 - regularCost }
        plan.fiveYear = fiveYear.map { $0 - regularCost }
        plan.sinceInception = sinceInception - regularCost
        return plan
    }

    /// What the Regular plan costs more than the Direct one each year, in percentage points: 0.5 to 1.1, more for
    /// equity than for debt as it is in the market, and the same for a fund every time. A sample figure.
    var regularCost: Double {
        let part = Double((UInt64(truncatingIfNeeded: id) &* 2_246_822_519) >> 12 % 1000) / 1000
        let most = assetClass == "Debt" ? 0.5 : 1.1, least = assetClass == "Debt" ? 0.2 : 0.5
        return ((least + (most - least) * part) * 100).rounded() / 100
    }

    /// How it is classed, as a list row writes it: "Direct • Equity • Small cap"
    var kindLine: String {
        var words = category.replacingOccurrences(of: " Fund", with: "").split(separator: " ").map(String.init)
        // Sentence case, as the frames write it, with initials left alone ("ELSS", "PSU")
        words = words.enumerated().map { place, word in
            word.count > 1 && word == word.uppercased() && word.contains(where: \.isLetter) ? word : place == 0 ? word.prefix(1).uppercased() + word.dropFirst().lowercased() : word.lowercased()
        }
        return "\(regular ? "Regular" : "Direct") • \(assetClass) • \(words.joined(separator: " "))"
    }

    /// How it has done beside the other funds of its SEBI category, from 1 to 5. It is made here from the list's
    /// returns, for the row's figure and dots: it is not a rating agency's rating.
    var score: Double {
        MutualFundCatalogue.scores[id] ?? 3
    }

    /// What a search is matched against, in lower case: the name, the house, and how the fund is classed
    fileprivate var haystack: String {
        "\(name) \(house) \(category) \(assetClass) \(capFocus)".lowercased()
    }
}

/// The list of active mutual funds, and the ways into it that search and categorisation need
enum MutualFundCatalogue {
    /// Every fund, in the sheet's order. Empty if the bundled file cannot be read.
    static let funds: [ListedFund] = {
        guard let url = Bundle.main.url(forResource: "mutual_funds", withExtension: "json"),
              let data = try? Data(contentsOf: url),
              let funds = try? JSONDecoder().decode([ListedFund].self, from: data) else { return [] }
        return funds
    }()

    /// The asset classes, the one with most funds first
    static let assetClasses: [String] = ranked(funds.map(\.assetClass))

    /// The fund houses, as listed, the one with most funds first
    static let amcs: [String] = ranked(funds.map(\.amc))

    /// The SEBI categories, the one with most funds first; of one asset class, or of all
    static func categories(in assetClass: String? = nil) -> [String] {
        ranked(funds.filter { assetClass == nil || $0.assetClass == assetClass }.map(\.category))
    }

    /// The funds that fit every filter given
    static func funds(assetClass: String? = nil, category: String? = nil, capFocus: String? = nil, amc: String? = nil) -> [ListedFund] {
        funds.filter {
            (assetClass == nil || $0.assetClass == assetClass) && (category == nil || $0.category == category)
                && (capFocus == nil || $0.capFocus == capFocus) && (amc == nil || $0.amc == amc)
        }
    }

    /// The funds a typed search finds, best first. Every word typed must be found, in the name, the house or
    /// how the fund is classed ("hdfc small", "liquid", "flexi parag"). A name that starts with what was typed
    /// comes first, then a name with a word that does, then the rest; within each, the better three-year return.
    ///
    /// The list has Direct plans, and those are what is found. "regular" among the words (or its start, from
    /// "reg") asks for Regular plans instead: the funds the other words find, each as its Regular plan
    /// (`ListedFund.regularPlan`), and every fund where there are no other words. No fund in the list has a word
    /// that starts so.
    static func search(_ text: String, limit: Int = 50) -> [ListedFund] {
        let all = text.lowercased().split(whereSeparator: { !$0.isLetter && !$0.isNumber }).map(String.init)
        let words = all.filter { !asksForRegular($0) }
        guard words.count == all.count else {
            let found = words.isEmpty ? ranked(funds) : search(words.joined(separator: " "), limit: limit)
            return found.prefix(limit).map(\.regularPlan)
        }
        guard !words.isEmpty else { return [] }
        let typed = words.joined(separator: " ")
        let found = funds.compactMap { fund -> (fund: ListedFund, rank: Int)? in
            let haystack = fund.haystack
            guard words.allSatisfy(haystack.contains) else { return nil }
            let name = fund.name.lowercased()
            let rank = name.hasPrefix(typed) ? 0 : words.allSatisfy { word in name.split(separator: " ").contains { $0.hasPrefix(word) } } ? 1 : 2
            return (fund, rank)
        }
        return found
            .sorted { ($0.rank, -($0.fund.threeYear ?? -.infinity), $0.fund.name) < ($1.rank, -($1.fund.threeYear ?? -.infinity), $1.fund.name) }
            .prefix(limit)
            .map(\.fund)
    }

    /// A typed word that asks for Regular plans: "regular", or its start from three letters on
    private static func asksForRegular(_ word: String) -> Bool {
        word.count >= 3 && "regular".hasPrefix(word)
    }

    /// Funds in the order a category page lists them: the better three-year return first, then the funds too
    /// young to have one, by the return they do have
    static func ranked(_ funds: [ListedFund]) -> [ListedFund] {
        funds.sorted {
            let first = ($0.threeYear != nil ? 0 : 1, -$0.headline, $0.name)
            let second = ($1.threeYear != nil ? 0 : 1, -$1.headline, $1.name)
            return first < second
        }
    }

    /// Each fund's score by scheme code: where its return stands among its category's, the lowest 1 and the
    /// highest 5, to one decimal
    static let scores: [Int: Double] = {
        var scores: [Int: Double] = [:]
        for (_, group) in Dictionary(grouping: funds, by: { "\($0.assetClass)/\($0.category)" }) {
            let ordered = group.sorted { $0.headline < $1.headline }
            for (place, fund) in ordered.enumerated() {
                let standing = ordered.count > 1 ? Double(place) / Double(ordered.count - 1) : 0.5
                scores[fund.id] = ((1 + 4 * standing) * 10).rounded() / 10
            }
        }
        return scores
    }()

    /// The fund with that scheme code
    static func fund(code: Int) -> ListedFund? {
        funds.first { $0.id == code }
    }

    /// The image sets the app has for fund houses (Figma 8:2540, "AMC Logos"), by the house's listed name: every one
    /// of the list's 54. The frame has two more, for houses the list has no fund from: `MFHomeAngelOne` and
    /// `MFHomeILFS`.
    static let logos: [String: String] = [
        "360 ONE Mutual Fund": "MFHomeThreeSixtyOne", "Abakkus Mutual Fund": "MFHomeAbakkus",
        "Aditya Birla Sun Life Mutual Fund": "MFHomeAdityaBirla", "AlphaGrep Mutual Fund": "MFHomeAlphaGrep",
        "ASK MUTUAL FUND": "MFHomeASK", "Axis Mutual Fund": "MFHomeAxis", "Bajaj Finserv Mutual Fund": "MFHomeBajaj",
        "Bandhan Mutual Fund": "MFHomeBandhan", "Bank of India Mutual Fund": "MFHomeBankOfIndia",
        "Baroda BNP Paribas Mutual Fund": "MFHomeBaroda", "Canara Robeco Mutual Fund": "MFHomeCanara",
        "Capitalmind Mutual Fund": "MFHomeCapitalmind", "Carnelian Mutual Fund": "MFHomeCarnelian",
        "Choice Mutual Fund": "MFHomeChoice", "DSP Mutual Fund": "MFHomeDSP", "Edelweiss Mutual Fund": "MFHomeEdelweiss",
        "Franklin Templeton Mutual Fund": "MFHomeFranklin", "Groww Mutual Fund": "MFHomeGroww",
        "HDFC Mutual Fund": "MFHomeHDFC", "Helios Mutual Fund": "MFHomeHelios", "HSBC Mutual Fund": "MFHomeHSBC",
        "ICICI Prudential Mutual Fund": "MFHomeICICI", "Invesco Mutual Fund": "MFHomeInvesco", "ITI Mutual Fund": "MFHomeITI",
        "Jio BlackRock Mutual Fund": "MFHomeJioBlackRock", "JM Financial Mutual Fund": "MFHomeJM",
        "Kotak Mahindra Mutual Fund": "MFHomeKotak", "Lakshya Mutual Fund": "MFHomeLakshya", "LIC Mutual Fund": "MFHomeLIC",
        "Mahindra Manulife Mutual Fund": "MFHomeMahindra", "Mirae Asset Mutual Fund": "MFHomeMirae",
        "Monarch Mutual Fund": "MFHomeMonarch", "Motilal Oswal Mutual Fund": "MFHomeMotilal", "Navi Mutual Fund": "MFHomeNavi",
        "Nippon India Mutual Fund": "MFHomeNippon", "NJ Mutual Fund": "MFHomeNJ", "Old Bridge Mutual Fund": "MFHomeOldBridge",
        "PGIM India Mutual Fund": "MFHomePGIM", "PPFAS Mutual Fund": "MFHomePPFAS", "quant Mutual Fund": "MFHomeQuant",
        "Quantum Mutual Fund": "MFHomeQuantum", "Samco Mutual Fund": "MFHomeSamco", "SBI Mutual Fund": "MFHomeSBI",
        "Shriram Mutual Fund": "MFHomeShriram", "Sundaram Mutual Fund": "MFHomeSundaram", "Tata Mutual Fund": "MFHomeTata",
        "Taurus Mutual Fund": "MFHomeTaurus", "The Wealth Company Mutual Fund": "MFHomeWealthCompany",
        "Trust Mutual Fund": "MFHomeTrust", "Unifi Mutual Fund": "MFHomeUnifi", "Union Mutual Fund": "MFHomeUnion",
        "UTI Mutual Fund": "MFHomeUTI", "WhiteOak Capital Mutual Fund": "MFHomeWhiteOak",
        "Zerodha CASE Mutual Fund": "MFHomeZerodha",
    ]

    /// The values, each once, the commonest first; ties in A to Z order
    private static func ranked(_ values: [String]) -> [String] {
        Dictionary(grouping: values, by: { $0 }).sorted { ($1.value.count, $0.key) < ($0.value.count, $1.key) }.map(\.key)
    }
}
