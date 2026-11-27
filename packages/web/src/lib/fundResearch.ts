// Research commentary on selected funds. Static for now: written by hand on
// 27 Nov 2026 from the sources listed. Peer comparisons were computed from
// core's NAVs to 26 Nov 2026 against the Direct plans scored in the same
// category (funds that exist today).
// There is no research pipeline behind it, so it does not update itself.
// `checked` says whether the source page was opened and read; false means the
// claim rests on a search result only.

export interface ResearchSource {
  label: string;
  url: string;
  checked: boolean;
}

export interface ResearchInsight {
  /** Whether it counts for or against the fund. */
  tone: "good" | "bad";
  title: string;
  body: string;
  /** Empty when computed from core's fund data. */
  sources: ResearchSource[];
}

export interface FundResearch {
  tag: "Manager change" | "Regulatory flag";
  headline: string;
  summary: string;
  insights: ResearchInsight[];
  watch: string[];
  asOf: string;
}

const ICICI_INVESCO: ResearchSource = {
  label: "ICICI Direct, 28 Jan 2026",
  url: "https://www.icicidirect.com/mutual-funds/news/mf/invesco-mutual-fund-announces-change-in-fund-manager-under-its-schemes/1667958",
  checked: true,
};
const UPSTOX_HDFC: ResearchSource = {
  label: "Upstox, 30 Jan 2026",
  url: "https://upstox.com/news/personal-finance/mutual-funds/hdfc-flexi-cap-fund-s-manager-changed-all-you-need-to-know/article-188614/",
  checked: true,
};
const VR_EDELWEISS: ResearchSource = {
  label: "Value Research",
  url: "https://www.valueresearchonline.com/stories/230306/fund-manager-changes-in-two-schemes-of-edelweiss-mutual-fund/",
  checked: false,
};
const WEEK_QUANT: ResearchSource = {
  label: "The Week, 24 Jun 2024",
  url: "https://www.theweek.in/news/biz-tech/2024/06/24/quant-mutual-fund-responds-after-sebi-probe-into-front-running-allegations.html",
  checked: true,
};

export const FUND_RESEARCH: Record<string, FundResearch> = {
  "140228": {
    tag: "Manager change",
    headline: "Two changes to the management team in under four months",
    summary: "A consistent, cheap fund whose team has changed twice since August and whose recent months have trailed peers.",
    insights: [
      { tone: "bad", title: "Two manager changes since August", body: "Reported: Mehul Dalmia replaced Raj Koradia from 3 August, and Sahil Shah replaces Sumanta Khan from 23 November. The data vendor still lists Khan.", sources: [VR_EDELWEISS] },
      { tone: "good", title: "Ahead of the category median six years running", body: "Beat the median mid-cap fund in every calendar year from 2020 to 2025, ranking 3rd of 28 in 2024. In 2022 the margin was only 0.1 points.", sources: [] },
      { tone: "good", title: "Strong over three years", body: "Up 66.5% over three years against a 54.6% median: 4th of 28.", sources: [] },
      { tone: "bad", title: "Lagging this year", body: "Up 4.0% so far in 2026 against a 5.5% median (22nd of 30), and 21st of 32 over six months.", sources: [] },
      { tone: "bad", title: "Too early to judge the new team", body: "Since 3 August it is down 1.8% against a 1.1% median fall, 19th of 32. Under four months says little either way.", sources: [] },
      { tone: "good", title: "Beats its benchmark consistently", body: "Its three-year return was ahead of the benchmark in 31 of the last 36 month-ends, by 4.6 points at the latest.", sources: [] },
      { tone: "good", title: "Cheaper than most", body: "Direct expense ratio of 0.70% against a 0.94% median. The Regular plan costs 1.87%.", sources: [] },
      { tone: "bad", title: "Large for a mid-cap fund", body: "₹20,407 crore is about 2.8 times the median fund's ₹7,304 crore, which can limit how nimbly it trades mid caps.", sources: [] },
      { tone: "good", title: "Falls in line with peers", body: "In the 2024–25 correction it fell 20.1% against a 21.2% median and had recovered by June 2025.", sources: [] },
    ],
    watch: ["Whether Bhattacharya and Bhatia stay: they are the continuity in the team", "Returns against peers over the next two quarters", "Edelweiss's own notice for the November change"],
    asOf: "2026-11-27",
  },
  "120403": {
    tag: "Manager change",
    headline: "Co-manager left in January; results since have led the category",
    summary: "Performance has been the best in the category since Amit Ganatra left, but one manager is now listed and recent gains have been unusually sharp.",
    insights: [
      { tone: "bad", title: "One manager now listed", body: "Invesco moved the fund from Aditya Khemani and Amit Ganatra to Khemani alone from 28 January 2026, which concentrates key-person risk.", sources: [ICICI_INVESCO] },
      { tone: "bad", title: "Lost its head of equities to a rival", body: "Ganatra joined HDFC AMC from 28 January and took over HDFC Flexi Cap Fund from 1 February.", sources: [UPSTOX_HDFC] },
      { tone: "good", title: "Best in category since the exit", body: "Up 21.8% since 28 January against a 9.4% median: 1st of 30.", sources: [] },
      { tone: "good", title: "Best since Khemani joined", body: "Up 96.9% since 9 November 2023 against a 59.3% median: 1st of 28. It is at its highest NAV since at least 2020.", sources: [] },
      { tone: "good", title: "Two strong calendar years", body: "1st of 28 mid-cap funds in 2024 and 3rd in 2025.", sources: [] },
      { tone: "bad", title: "Weaker before that", body: "Below the category median in 2021, 2022 and 2023, ranking 18th of 27 in 2023. The strong stretch is recent.", sources: [] },
      { tone: "bad", title: "A very sharp last month", body: "Up 14.6% in a month against 7.3% for the median, the best of 33 funds. Moves this large can reverse; check what is driving it.", sources: [] },
      { tone: "bad", title: "Bumpier than peers", body: "One-year volatility of 17.9% against a 16.2% median.", sources: [] },
      { tone: "good", title: "Cheaper than most", body: "Direct expense ratio of 0.74% against a 0.94% median. The Regular plan costs 1.84%.", sources: [] },
      { tone: "good", title: "Held up in past falls", body: "Fell 34.1% in the 2020 crash against a 35.7% median, and 20.1% in 2024–25 against 21.2%.", sources: [] },
    ],
    watch: ["Whether a co-manager is named", "Whether the last month's outperformance holds", "Further departures from Invesco's equity team"],
    asOf: "2026-11-27",
  },
  "120843": {
    tag: "Regulatory flag",
    headline: "A SEBI inquiry into the fund house, and weak returns since",
    summary: "Long-term figures are excellent, but they lean on 2020–22. The fund has trailed most peers since the June 2024 inquiry, which concerns Quant Mutual Fund as a firm.",
    insights: [
      { tone: "bad", title: "SEBI inquiry into alleged front-running", body: "In June 2024 SEBI was reported to have searched Quant's offices, with alleged profits of about ₹20 crore. These are allegations; Quant said it was cooperating. We found no published final order and have not confirmed the current status.", sources: [WEEK_QUANT] },
      { tone: "bad", title: "Trailed most peers since the inquiry", body: "Up 6.6% since 24 June 2024 against a 15.9% median: 35th of 38.", sources: [] },
      { tone: "bad", title: "Near the bottom over six months", body: "Up 1.0% against 8.8% for the median: 43rd of 44.", sources: [] },
      { tone: "bad", title: "Deeper fall, slow recovery", body: "Fell 24.7% from September 2024 against an 18.2% median, and only regained that high in August 2026.", sources: [] },
      { tone: "good", title: "Exceptional 2020 to 2022", body: "Ranked 1st, 1st and 2nd among flexi-cap funds in those three years. Much of the long-term record comes from them.", sources: [] },
      { tone: "bad", title: "Middling to weak since", body: "12th of 31 in 2023, 29th of 37 in 2024 and 21st of 38 in 2025.", sources: [] },
      { tone: "good", title: "Better so far in 2026", body: "Up 10.8% against a 6.4% median: 7th of 43. Over one year it is 7th of 42.", sources: [] },
      { tone: "good", title: "Ahead of its benchmark over every three-year window", body: "The three-year return beat the benchmark at all of the last 36 month-ends, though only by 0.3 points in January 2026.", sources: [] },
      { tone: "bad", title: "Costlier and bumpier", body: "Direct expense ratio of 1.12% against a 0.93% median, and one-year volatility of 16.8% against 14.7%.", sources: [] },
    ],
    watch: ["Any SEBI order, settlement or show-cause notice", "Fund-house inflows and outflows", "Whether the 2026 improvement lasts"],
    asOf: "2026-11-27",
  },
};

export const researchFor = (schemeCode: string): FundResearch | null => FUND_RESEARCH[schemeCode] ?? null;
