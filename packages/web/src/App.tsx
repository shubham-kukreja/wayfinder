import { useLayoutEffect, useState } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AllocationView } from "./views/AllocationView.js";
import { OverviewView } from "./views/OverviewView.js";
import { NewBacktestView } from "./views/backtest/NewBacktestView.js";
import { BacktestRunsView } from "./views/backtest/BacktestRunsView.js";
import { BacktestReportView } from "./views/backtest/BacktestReportView.js";
import { DriversView } from "./views/DriversView.js";
import { DataPointControlCenterView } from "./views/DataPointControlCenterView.js";
import { MethodologyView } from "./views/MethodologyView.js";
import { OverridesView } from "./views/OverridesView.js";
import { HistoryView } from "./views/HistoryView.js";
import { NotesView } from "./views/NotesView.js";
import { NoteEditorView } from "./views/NoteEditorView.js";
import { FundRankingsView } from "./views/funds/FundRankingsView.js";
import { StockRankingsView } from "./views/stocks/StockRankingsView.js";
import { RankingMapView } from "./views/map/RankingMapView.js";
import { ScoringHistoryView } from "./views/scoring/ScoringHistoryView.js";
import { FundView } from "./views/funds/FundView.js";
import { ClientsView } from "./views/clients/ClientsView.js";
import { ClientView } from "./views/clients/ClientView.js";
import { InvestView } from "./views/clients/InvestView.js";
import { RebalanceView } from "./views/clients/RebalanceView.js";
import { BasketsView, BasketView } from "./views/clients/BasketsView.js";
import { CoreSessionGate } from "./components/CoreSessionGate.js";
import { Sidebar } from "./components/shell/Sidebar.js";
import { TopBar } from "./components/shell/TopBar.js";
import { MobileNav } from "./components/shell/MobileNav.js";
import { DraftStatusBanner } from "./components/DraftStatusBanner.js";
import { DemoChrome } from "./demo/ui.js";
import { DemoPrefetch, EndCard, ImpactView } from "./demo/DemoScreens.js";
import { useDemo } from "./demo/demoStore.js";
import { BookGate } from "./components/BookGate.js";

// Every screen reads core-jobs-service (/v1); the legacy server is retired.
export default function App() {
  const { pathname } = useLocation();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const demoOn = useDemo();

  useLayoutEffect(() => {
    const previous = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";
    return () => {
      window.history.scrollRestoration = previous;
    };
  }, []);

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  // The demo's closing card stands alone, without the app's chrome.
  if (demoOn && pathname === "/demo/end") return <EndCard />;

  return (
    <div className="flex min-h-screen bg-paper">
      <DemoChrome />
      <Sidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed((prev) => !prev)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        <MobileNav />
        <CoreSessionGate>{(user) => (
          <>
            {pathname.startsWith("/model/") && <DraftStatusBanner />}
            {demoOn && (
              <BookGate quiet>
                <DemoPrefetch />
              </BookGate>
            )}
            <Routes>
              <Route path="/" element={<Navigate to="/clients" replace />} />
              <Route path="/allocation" element={<AllocationView />} />
              <Route path="/overview" element={<BookGate><OverviewView /></BookGate>} />
              <Route path="/funds" element={<FundRankingsView />} />
              <Route path="/funds/:code" element={<FundView />} />
              <Route path="/stocks" element={<StockRankingsView />} />
              <Route path="/rankings/map" element={<RankingMapView />} />
              <Route path="/rankings/history" element={<ScoringHistoryView />} />
              <Route path="/rankings/settings" element={<Navigate to="/rankings/history" replace />} />
              <Route path="/clients" element={<BookGate><ClientsView name={user.name ?? user.email.split("@")[0] ?? user.email} /></BookGate>} />
              <Route path="/clients/:id" element={<BookGate><ClientView /></BookGate>} />
              <Route path="/clients/:id/invest" element={<BookGate><InvestView /></BookGate>} />
              <Route path="/clients/:id/rebalance" element={<BookGate><RebalanceView /></BookGate>} />
              <Route path="/baskets" element={<BookGate><BasketsView /></BookGate>} />
              <Route path="/baskets/:id" element={<BookGate><BasketView /></BookGate>} />
              <Route path="/model" element={<Navigate to="/model/signals" replace />} />
              <Route path="/model/signals" element={<DriversView />} />
              <Route path="/model/datapoints" element={<DataPointControlCenterView />} />
              <Route path="/model/overrides" element={<OverridesView />} />
              <Route path="/model/parameters" element={<Navigate to="/model/overrides" replace />} />
              <Route path="/model/inputs" element={<Navigate to="/model/overrides" replace />} />
              <Route path="/model/methodology" element={<Navigate to="/methodology" replace />} />
              <Route path="/methodology" element={<MethodologyView />} />
              <Route path="/reviews" element={<Navigate to="/reviews/decide" replace />} />
              <Route path="/reviews/decide" element={<HistoryView section="decide" />} />
              <Route path="/reviews/history" element={<HistoryView section="history" />} />
              <Route path="/reviews/cadence" element={<HistoryView section="cadence" />} />
              <Route path="/reviews/impact" element={demoOn ? <BookGate><ImpactView /></BookGate> : <Navigate to="/reviews/decide" replace />} />
              <Route path="/notes" element={<NotesView />} />
              <Route path="/notes/:id" element={<NoteEditorView />} />
              <Route path="/backtest" element={<Navigate to="/backtest/runs" replace />} />
              <Route path="/backtest/new" element={<NewBacktestView />} />
              <Route path="/backtest/runs" element={<BacktestRunsView />} />
              <Route path="/backtest/runs/:id" element={<BacktestReportView />} />
              <Route path="*" element={<Navigate to="/clients" replace />} />
            </Routes>
          </>
        )}</CoreSessionGate>
      </div>
    </div>
  );
}
