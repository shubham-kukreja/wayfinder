// Research commentary on selected funds. Static for now: written by hand on
// 27 Nov 2026 from the sources listed, with figures from core's fund data.
// There is no research pipeline behind it, so it does not update itself.
// `checked` says whether the source page was opened and read; false means the
// claim rests on a search result only.

export interface ResearchSource {
  label: string;
  url: string;
  checked: boolean;
}

export interface ResearchPoint {
  title: string;
  body: string;
  sources: ResearchSource[];
}

export interface FundResearch {
  tag: "Manager change" | "Regulatory flag";
  headline: string;
  summary: string;
  points: ResearchPoint[];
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
    summary:
      "The record is strong and the fund is cheap, but the team running it has changed twice since August. Judge the long-term numbers with that in mind.",
    points: [
      {
        title: "November: Sahil Shah in place of Sumanta Khan",
        body: "Reported as effective 23 November 2026, with Trideep Bhattacharya, Dhruv Bhatia and Mehul Dalmia staying. The vendor feed still lists Khan.",
        sources: [VR_EDELWEISS],
      },
      {
        title: "August: Mehul Dalmia in place of Raj Koradia",
        body: "Reported as effective 3 August 2026.",
        sources: [VR_EDELWEISS],
      },
      {
        title: "What the numbers say",
        body: "Rank 2 of 16 mid-cap funds. The 10-year rolling return of 20.5% is the best in the category and the 0.70% expense ratio is among the lowest. It is weaker on falls: a 36.8% maximum drawdown over 10 years, in the bottom quarter of the category.",
        sources: [],
      },
    ],
    watch: [
      "Whether Bhattacharya and Bhatia stay: they are the continuity in the team",
      "Portfolio turnover over the next two monthly disclosures",
      "Edelweiss's own notice for the November change",
    ],
    asOf: "2026-11-27",
  },
  "120403": {
    tag: "Manager change",
    headline: "Co-manager left in January; one manager is now listed",
    summary:
      "The top-ranked mid-cap fund lost Amit Ganatra, Invesco's head of equities, in late January. Aditya Khemani continued and is the only manager listed, which concentrates key-person risk.",
    points: [
      {
        title: "Ganatra came off the fund on 28 January 2026",
        body: "Invesco's notice moved the fund from Aditya Khemani and Amit Ganatra to Khemani alone. The same notice removed Ganatra from several other Invesco schemes.",
        sources: [ICICI_INVESCO],
      },
      {
        title: "He moved to HDFC",
        body: "HDFC AMC appointed Ganatra from 28 January 2026, and he took over HDFC Flexi Cap Fund from 1 February.",
        sources: [UPSTOX_HDFC],
      },
      {
        title: "What the numbers say",
        body: "Rank 1 of 16. Alpha over 10 years of 3.3 is the best in the category and the 25.8% maximum drawdown is among the shallowest. Khemani has been on the fund since November 2023, so much of the 10-year record predates the current setup.",
        sources: [],
      },
    ],
    watch: ["Whether a co-manager is named", "Performance against the Nifty Midcap 150 from February 2026", "Further departures from Invesco's equity team"],
    asOf: "2026-11-27",
  },
  "120843": {
    tag: "Regulatory flag",
    headline: "The fund house has faced a SEBI front-running investigation",
    summary:
      "The score is built from returns, risk and cost and does not account for this. The investigation concerns Quant Mutual Fund as a firm, not this scheme alone. Its current status is not confirmed.",
    points: [
      {
        title: "June 2024: SEBI inquiry into alleged front-running",
        body: "SEBI was reported to have searched Quant's offices in Mumbai and Hyderabad, with alleged front-running profits of about ₹20 crore. These are allegations. Quant said it had received inquiries, is a regulated entity and was fully committed to cooperating.",
        sources: [WEEK_QUANT],
      },
      {
        title: "Status today",
        body: "We found no published final order. That is not evidence the matter is closed, or that it is open: check SEBI's enforcement orders before relying on either.",
        sources: [],
      },
      {
        title: "What the numbers say",
        body: "Rank 2 of 19 flexi-cap funds, with the category's best 10-year rolling return (20.8%) and alpha. Over one year it returned 9.8% against 1.4% for its benchmark. The risk side is weaker: a 33.1% maximum drawdown over 10 years and a 1.12% expense ratio, above most peers.",
        sources: [],
      },
    ],
    watch: ["Any SEBI order, settlement or show-cause notice", "Fund-house inflows and outflows", "Concentration in a few holdings"],
    asOf: "2026-11-27",
  },
};

export const researchFor = (schemeCode: string): FundResearch | null => FUND_RESEARCH[schemeCode] ?? null;
