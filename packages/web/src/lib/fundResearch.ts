// Research commentary on selected funds. Static for now: written by hand on
// 27 Nov 2026 from the linked pages (and, where marked computed, from core's
// NAVs to 26 Nov 2026 against the Direct plans scored in the same category).
// There is no research pipeline behind it, so it does not update itself.
// `checked` says whether the source page was opened and read; false means the
// claim rests on a search result only.

export interface ResearchSource {
  label: string;
  url: string;
  checked: boolean;
}

export type Tone = "good" | "bad" | "neutral";
export type Topic = "Portfolio" | "Valuation" | "Performance" | "Risk" | "Management" | "News" | "Costs";

export interface ResearchInsight {
  /** Whether it counts for the fund, against it, or is simply worth knowing. */
  tone: Tone;
  topic: Topic;
  title: string;
  body: string;
  /** For computed insights these are pages to compare against, not the origin of the figure. */
  sources: ResearchSource[];
  computed: boolean;
  /** Shown first, in file order (for now: management changes). */
  pinned?: boolean;
}

export interface FundResearch {
  tag: "Manager change" | "Regulatory flag";
  headline: string;
  summary: string;
  insights: ResearchInsight[];
  watch: string[];
  asOf: string;
}

const ICICI_INV: ResearchSource = { label: "ICICI Direct, 28 Jan 2026", url: "https://www.icicidirect.com/mutual-funds/news/mf/invesco-mutual-fund-announces-change-in-fund-manager-under-its-schemes/1667958", checked: true };
const ICICI_HDFC: ResearchSource = { label: "ICICI Direct, 30 Jan 2026", url: "https://www.icicidirect.com/mutual-funds/news/mf/hdfc-mutual-fund-hereby-announces-a-change-in-key-personnel-the-details-of-the-change-are-as-under/1668927", checked: true };
const UPSTOX_HDFC: ResearchSource = { label: "Upstox, 30 Jan 2026", url: "https://upstox.com/news/personal-finance/mutual-funds/hdfc-flexi-cap-fund-s-manager-changed-all-you-need-to-know/article-188614/", checked: true };
const IND_INV: ResearchSource = { label: "INDmoney fund page", url: "https://www.indmoney.com/mutual-funds/invesco-india-mid-cap-fund-direct-plan-growth-option-3101", checked: true };
const PAW: ResearchSource = { label: "PA Wealth, 31 Oct 2026", url: "https://pawealth.in/what-makes-invesco-india-mid-cap-fund-stand-out/", checked: true };
const IND_BLOG: ResearchSource = { label: "INDmoney on mid-cap valuations, 4 Sep 2026", url: "https://www.indmoney.com/blog/mutual-funds/why-mid-cap-funds-are-attracting-investors-despite-expensive-valuations", checked: true };
const IND_EDE: ResearchSource = { label: "INDmoney fund page", url: "https://www.indmoney.com/mutual-funds/fund/edelweiss-mid-cap-fund-direct-plan-growth-option/3089", checked: true };
const RIGHT: ResearchSource = { label: "RightAdvise holdings, Oct 2026", url: "https://rightadvise.com/fund/edelweiss-mid-cap-fund", checked: true };
const VR: ResearchSource = { label: "Value Research", url: "https://www.valueresearchonline.com/stories/230306/fund-manager-changes-in-two-schemes-of-edelweiss-mutual-fund/", checked: false };
const WEEK: ResearchSource = { label: "The Week, 24 Jun 2024", url: "https://www.theweek.in/news/biz-tech/2024/06/24/quant-mutual-fund-responds-after-sebi-probe-into-front-running-allegations.html", checked: true };
const BT: ResearchSource = { label: "Business Today, 25 Jun 2024", url: "https://www.businesstoday.in/personal-finance/investment/story/quant-mf-irregularities-should-investors-stop-their-sips-and-exit-funds-heres-what-experts-say-434648-2024-06-25", checked: true };
const GOOD: ResearchSource = { label: "Goodreturns, 9 Jul 2024", url: "https://www.goodreturns.in/personal-finance/quant-mutual-fund-sees-major-outflows-amidst-sebi-investigation-raises-stake-in-reliance-cuts-in-lic-1356265.html", checked: true };
const DEZ: ResearchSource = { label: "Dezerv holdings, 31 Oct 2026", url: "https://www.dezerv.in/mutual-funds/quant-flexi-cap-fund-direct-growth-inf966l01911/", checked: true };
const GROWW: ResearchSource = { label: "Groww fund page", url: "https://groww.in/mutual-funds/quant-flexi-cap-fund-direct-growth", checked: true };
const RATHI: ResearchSource = { label: "Anand Rathi, 31 Oct 2026", url: "https://anandrathi.com/mutual-funds/schemes/quant-flexi-cap-fund-g", checked: true };
const IND_AMC: ResearchSource = { label: "INDmoney fund-house page", url: "https://www.indmoney.com/mutual-funds/amc/quant-mutual-fund", checked: true };

export const FUND_RESEARCH: Record<string, FundResearch> = {
  "120403": {
    tag: "Manager change",
    headline: "Category-leading returns, from a concentrated and expensive portfolio",
    summary: "Far ahead of peers since January, with 43 stocks, nearly half the money in ten of them and one listed manager. The strength and the risk come from the same place.",
    insights: [
      { tone: "bad", topic: "Portfolio", title: "Half the money in ten stocks", body: "43 stocks, with the top ten at 49.1% of the fund on 30 September.", sources: [PAW], computed: false },
      { tone: "bad", topic: "Portfolio", title: "Two names are over 15%", body: "Max Healthcare 7.9% and Prestige Estates 7.7% on 31 October. With Federal Bank, the top three are about 21.6%.", sources: [IND_INV], computed: false },
      { tone: "bad", topic: "Valuation", title: "Priced for growth", body: "Weighted P/E of 37.7 on FY27 estimates and P/B of 4.2. A rich price leaves less room for earnings to disappoint.", sources: [PAW], computed: false },
      { tone: "bad", topic: "Valuation", title: "The whole category is expensive", body: "The Nifty Midcap 150 traded at a P/E of 29.4 against 20.4 for the Nifty 50 on 31 August, about 45% higher. Not on the same basis as the fund's forward P/E.", sources: [IND_BLOG], computed: false },
      { tone: "bad", topic: "Portfolio", title: "13% in new-age consumer platforms", body: "Eternal, Meesho, Nykaa and Swiggy together were 12.9%, a bet that can move sharply on sentiment.", sources: [PAW], computed: false },
      { tone: "bad", topic: "Portfolio", title: "Sensitive to interest rates", body: "Financial services were 31.9% on 14 November, with health 18.7%, consumer cyclicals 17% and real estate 8.9%.", sources: [IND_INV, PAW], computed: false },
      { tone: "neutral", topic: "Portfolio", title: "Adding healthcare and auto parts", body: "From August to October it raised Manipal Health from 0.5% to 4.4%, Bharat Forge from 1.3% to 2.8% and Max Healthcare from 6.2% to 7.2%.", sources: [IND_INV], computed: false },
      { tone: "neutral", topic: "Portfolio", title: "Not purely mid cap", body: "60.8% mid cap, 17.4% small cap and 15.9% large cap on 14 November.", sources: [IND_INV], computed: false },
      { tone: "good", topic: "Performance", title: "Ahead over one, three and five years", body: "12.5% against 1.0% for the index and 4.8% for the category over one year; 23.9% against 13.1% over three; 19.8% against 15.0% over five.", sources: [IND_INV], computed: false },
      { tone: "bad", topic: "Performance", title: "Thinner edge over seven years", body: "22.0% a year against 21.4% for the BSE 150 Midcap TRI: most of the lead is recent.", sources: [PAW], computed: false },
      { tone: "good", topic: "Performance", title: "Best in category since January", body: "Up 21.8% since 28 January against a 9.4% median: 1st of 30.", sources: [IND_INV, PAW], computed: true },
      { tone: "good", topic: "Performance", title: "Two strong calendar years", body: "1st of 28 in 2024 and 3rd in 2025.", sources: [IND_INV], computed: true },
      { tone: "bad", topic: "Performance", title: "Below median 2021 to 2023", body: "Ranked 18th of 27 in 2023.", sources: [IND_INV], computed: true },
      { tone: "bad", topic: "Performance", title: "A very sharp last month", body: "Up 14.6% against 7.3% for the median, the best of 33 funds. Moves this large can reverse.", sources: [IND_INV], computed: true },
      { tone: "good", topic: "Performance", title: "Rewarded SIP investors", body: "A ₹10,000 monthly SIP over ten years earned an XIRR of 19.2% against 17.3% for the benchmark.", sources: [PAW], computed: false },
      { tone: "good", topic: "Risk", title: "Return well paid for the risk", body: "Three-year alpha of 7.1, information ratio 1.25 and beta 1.03.", sources: [IND_INV], computed: false },
      { tone: "bad", topic: "Risk", title: "Bumpier than peers", body: "One-year volatility of 17.9% against a 16.2% median.", sources: [IND_INV], computed: true },
      { tone: "good", topic: "Risk", title: "Held up in past falls", body: "Fell 34.1% in the 2020 crash against a 35.7% median, and 20.1% in 2024–25 against 21.2%.", sources: [IND_INV], computed: true },
      { tone: "bad", topic: "Management", title: "One manager since January", body: "Aditya Khemani has run it alone since Amit Ganatra came off on 28 January 2026.", sources: [ICICI_INV, PAW], computed: false, pinned: true },
      { tone: "bad", topic: "Management", title: "Head of equities left for a rival", body: "Ganatra joined HDFC AMC from 28 January and took over HDFC Flexi Cap and Focused funds.", sources: [ICICI_HDFC, UPSTOX_HDFC], computed: false, pinned: true },
      { tone: "bad", topic: "Management", title: "Long record, newer manager", body: "Khemani joined in November 2023, so the seven and ten-year figures include earlier managers.", sources: [PAW], computed: false },
      { tone: "good", topic: "Costs", title: "Low churn", body: "Turnover is reported at about 0.27 to 28% a year, so trading costs stay modest.", sources: [PAW, IND_INV], computed: false },
      { tone: "good", topic: "Costs", title: "Cheaper than most", body: "Direct expense ratio of 0.74% against a 0.94% median (Regular 1.84%). Sources differ slightly on the figure.", sources: [IND_INV], computed: true },
    ],
    watch: ["Whether a co-manager is named", "Max Healthcare and Prestige Estates: over 15% between them", "Whether the very strong last month holds", "Mid-cap valuations"],
    asOf: "2026-11-27",
  },
  "140228": {
    tag: "Manager change",
    headline: "A diversified, steady fund in the middle of a team reshuffle",
    summary: "103 stocks and a consistent record, but two of four managers arrived in 2026, assets have slipped for two months and this year has lagged.",
    insights: [
      { tone: "good", topic: "Portfolio", title: "Widely spread", body: "103 stocks; the top five are 13.8% and the top ten 23.7%, so no single holding can do much damage.", sources: [RIGHT], computed: false },
      { tone: "neutral", topic: "Portfolio", title: "Largest holdings", body: "Federal Bank 3.5%, MCX 3.4%, Coforge 2.4%, Persistent 2.4% and Solar Industries 2.1% in October.", sources: [RIGHT, IND_EDE], computed: false },
      { tone: "neutral", topic: "Portfolio", title: "Busy October", body: "Two new stocks (Sagility, One 97) and five exits including BSE, previously 1.9%. 42 positions raised and 49 cut.", sources: [RIGHT], computed: false },
      { tone: "neutral", topic: "Portfolio", title: "Moving from IT toward pharma", body: "Persistent fell from 4.9% to 2.0% and Coforge from 2.5% to 2.0% between August and October, while pharma rose from 6.0% to 7.6% in October, led by Laurus Labs.", sources: [IND_EDE, RIGHT], computed: false },
      { tone: "bad", topic: "Portfolio", title: "A third in financials", body: "Financial services were 31.9% on 14 November, followed by industrials at 15.5%.", sources: [IND_EDE], computed: false },
      { tone: "neutral", topic: "Portfolio", title: "Mostly mid cap", body: "69.5% mid cap, 14.3% small and 13.7% large, with 2.2% in debt and cash.", sources: [IND_EDE], computed: false },
      { tone: "bad", topic: "Valuation", title: "The whole category is expensive", body: "The Nifty Midcap 150 traded at a P/E of 29.4 against 20.4 for the Nifty 50 on 31 August, about 45% higher.", sources: [IND_BLOG], computed: false },
      { tone: "good", topic: "Performance", title: "Ahead over one, three and five years", body: "4.9% against 2.1% for the index over one year; 18.4% against 13.0% over three; 17.4% against 14.3% over five.", sources: [IND_EDE], computed: false },
      { tone: "good", topic: "Performance", title: "Above the median six years running", body: "Beat the median mid-cap fund every calendar year from 2020 to 2025; only by 0.1 points in 2022.", sources: [RIGHT], computed: true },
      { tone: "bad", topic: "Performance", title: "Lagging in 2026", body: "Up 4.0% so far against a 5.5% median (22nd of 30), and 21st of 32 over six months.", sources: [RIGHT], computed: true },
      { tone: "good", topic: "Performance", title: "Five-year holders have not lost", body: "Every rolling five-year window has been positive; 97% of three-year and 84% of one-year windows.", sources: [RIGHT], computed: false },
      { tone: "good", topic: "Risk", title: "Return well paid for the risk", body: "Three-year alpha of 4.8, beta 0.97 and information ratio 1.22.", sources: [IND_EDE], computed: false },
      { tone: "bad", topic: "Risk", title: "Deep falls happen", body: "Down 36.8% in the 2020 crash (recovered in eight months), 17.4% in 2022 and 20.1% in 2024–25. It lost 14.6% in calendar 2018.", sources: [RIGHT], computed: false },
      { tone: "bad", topic: "Risk", title: "Weaker than peers on the way down", body: "Its ten-year maximum drawdown sits in the bottom quarter of the category.", sources: [RIGHT], computed: true },
      { tone: "bad", topic: "Management", title: "Two of four managers are new", body: "Mehul Dalmia since 3 August and Sumanta Khan since 14 October 2026.", sources: [IND_EDE], computed: false, pinned: true },
      { tone: "bad", topic: "Management", title: "Another change reported for 23 November", body: "Sahil Shah is reported to replace Khan. Not yet shown by the data vendors.", sources: [VR], computed: false, pinned: true },
      { tone: "good", topic: "Management", title: "Two long-standing names remain", body: "Trideep Bhattacharya has been on the fund since October 2021 and Dhruv Bhatia since October 2024.", sources: [IND_EDE], computed: false },
      { tone: "bad", topic: "News", title: "Assets slipped two months running", body: "₹19,900 crore in August, ₹19,300 crore in September and ₹18,700 crore in October. Price falls can explain part of this.", sources: [IND_EDE], computed: false },
      { tone: "bad", topic: "Costs", title: "Large for a mid-cap fund", body: "About 2.8 times the median fund's assets on core's data, which can limit how nimbly it trades.", sources: [IND_EDE], computed: true },
      { tone: "good", topic: "Costs", title: "Cheaper than most", body: "Direct expense ratio near 0.70% against a 0.94% median (Regular 1.87%).", sources: [IND_EDE], computed: true },
      { tone: "neutral", topic: "Costs", title: "Moderate churn", body: "Turnover of 39.9%.", sources: [IND_EDE], computed: false },
    ],
    watch: ["Edelweiss's notice for the November change", "Whether assets keep falling", "The cut to IT holdings", "Returns against peers over two quarters"],
    asOf: "2026-11-27",
  },
  "120843": {
    tag: "Regulatory flag",
    headline: "Concentrated bets, a regulatory shadow and weak returns since 2024",
    summary: "About 23% in Adani group names and 37% in five stocks, from a fund house that faced a SEBI inquiry. Long-term returns remain far ahead of the category.",
    insights: [
      { tone: "bad", topic: "Portfolio", title: "About 23% in Adani group companies", body: "Adani Power 7.6%, Enterprises 7.3%, Green 3.8% and Energy Solutions 4.3% including futures, on 31 October. Our total of the listed lines.", sources: [DEZ, GROWW], computed: false },
      { tone: "bad", topic: "Portfolio", title: "Five stocks are 37%", body: "Samvardhana Motherson 9.1%, Adani Power 7.6%, Adani Enterprises 7.3%, Aurobindo 7.1% and Bharti Airtel 6.2%.", sources: [DEZ, RATHI], computed: false },
      { tone: "bad", topic: "Portfolio", title: "Heavy in power", body: "Power generation and distribution was 21.6% of the fund, then pharma 16.4% and auto parts 13.9%.", sources: [RATHI], computed: false },
      { tone: "neutral", topic: "Portfolio", title: "Read the cash line carefully", body: "15.2% sits in overnight repo, offset by net payables of 14.2%, so net cash is small.", sources: [DEZ, GROWW], computed: false },
      { tone: "neutral", topic: "Portfolio", title: "Uses futures", body: "Positions include Glenmark and Adani Energy Solutions futures.", sources: [DEZ], computed: false },
      { tone: "neutral", topic: "Portfolio", title: "Tilted to large caps", body: "59.5% large, 26.2% mid and 6.9% small cap.", sources: [DEZ], computed: false },
      { tone: "bad", topic: "News", title: "SEBI inquiry into alleged front-running", body: "In June 2024 SEBI was reported to have searched Quant's offices, with alleged profits of about ₹20 crore. These are allegations; Quant said it was cooperating. We found no published final order.", sources: [WEEK], computed: false },
      { tone: "bad", topic: "News", title: "Investors pulled money out", body: "Net outflows of about ₹2,800 crore across the fund house in the week to 30 June 2024, including ₹338 crore from this fund.", sources: [GOOD], computed: false },
      { tone: "neutral", topic: "News", title: "Advisers were split at the time", body: "Most experts quoted advised staying invested; one told clients to exit Quant's equity and hybrid funds.", sources: [BT], computed: false },
      { tone: "bad", topic: "News", title: "Fund-house assets fell in October", body: "Down about ₹2,930 crore from September to October 2026. This fund was not among the largest flows either way.", sources: [IND_AMC], computed: false },
      { tone: "good", topic: "Performance", title: "Far ahead over ten years", body: "19.9% a year against a 14.0% category average; 14.3% against 11.0% over five years and 15.1% against 12.2% over three.", sources: [DEZ], computed: false },
      { tone: "good", topic: "Performance", title: "Exceptional 2020 to 2022", body: "Ranked 1st, 1st and 2nd among flexi-cap funds.", sources: [GROWW], computed: true },
      { tone: "bad", topic: "Performance", title: "Trailed most peers since the inquiry", body: "Up 6.6% since 24 June 2024 against a 15.9% median: 35th of 38.", sources: [WEEK, DEZ], computed: true },
      { tone: "bad", topic: "Performance", title: "Near the bottom over six months", body: "Up 1.0% against 8.8% for the median: 43rd of 44.", sources: [GROWW], computed: true },
      { tone: "good", topic: "Performance", title: "Better so far in 2026", body: "Up 10.8% against a 6.4% median: 7th of 43.", sources: [GROWW], computed: true },
      { tone: "bad", topic: "Risk", title: "Much more volatile than the category", body: "Standard deviation of 19.4% against 15.9%.", sources: [DEZ], computed: false },
      { tone: "good", topic: "Risk", title: "Still more return per unit of risk", body: "Sharpe ratio of 0.49 against 0.37 for the category.", sources: [DEZ], computed: false },
      { tone: "bad", topic: "Risk", title: "Deeper fall, slow recovery", body: "Fell 24.7% from September 2024 against an 18.2% median, and regained that high only in August 2026.", sources: [DEZ], computed: true },
      { tone: "neutral", topic: "Management", title: "A large and recently changed team", body: "Eight managers, several added since February 2025; Jignesh Shah joined in February 2026. CEO Sandeep Tandon also manages money.", sources: [DEZ, GROWW], computed: false, pinned: true },
      { tone: "bad", topic: "Costs", title: "Costlier than peers", body: "Direct expense ratio of 1.12% against a 0.93% median (Regular 2.10%).", sources: [DEZ, GROWW], computed: true },
      { tone: "neutral", topic: "Costs", title: "Exit load: sources disagree", body: "Two fund pages list 1% only if redeemed within 15 days; core's vendor data shows 0%. Confirm before telling a client.", sources: [GROWW, RATHI], computed: false },
    ],
    watch: ["Any SEBI order, settlement or notice", "Adani group weight", "Fund-house flows", "Whether the 2026 improvement lasts"],
    asOf: "2026-11-27",
  },
};

export const researchFor = (schemeCode: string): FundResearch | null => FUND_RESEARCH[schemeCode] ?? null;
