"""Tests for the admin viewer's graphs: each tab with daily numbers draws its own.

    python3 -m pytest tools/analytics-tui        # needs textual and pytest
"""

from __future__ import annotations

import asyncio
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

import analytics_tui  # noqa: E402
from analytics_tui import AnalyticsApp, per_day, trend_label  # noqa: E402
from textual.widgets import Sparkline, Static, TabbedContent  # noqa: E402

REPORT = {
    "stage": "dev",
    "days": 3,
    "table": "t",
    "daily": [
        {"date": "2026-12-17", "active": 2, "started": 1, "finished": 0, "pages": 5, "signedIn": 1},
        {"date": "2026-12-18", "active": 5, "started": 0, "finished": 1, "pages": 9, "signedIn": 2},
        {"date": "2026-12-19", "active": 3, "started": 2, "finished": 0, "pages": 4, "signedIn": 0},
    ],
    "campaigns": [],
    "heroes": [],
    "totals": {},
}


def app() -> AnalyticsApp:
    # A saved report: nothing is fetched from AWS.
    return AnalyticsApp(report=REPORT, file=Path("report.json"))


def test_trend_label_gives_total_and_busiest_day():
    assert trend_label("Active players per day", [2, 5, 3]) == "Active players per day · 10 in all · busiest day 5"
    assert trend_label("Spend per day", [0.1, 0.25], "$") == "Spend per day · $0.35 in all · busiest day $0.25"
    assert trend_label("Messages per day", [0, 0]) == "Messages per day · none in this window"
    assert trend_label("Messages per day", []) == "Messages per day · none in this window"


def test_per_day_counts_utc_days_oldest_first_and_skips_outside_the_window():
    isos = ["2026-12-19T08:00:00Z", "2026-12-19T23:59:00Z", "2026-12-17T01:00:00Z", "2026-12-10T00:00:00Z", ""]
    assert per_day(isos, 3, "2026-12-19") == [1, 0, 2]


def test_no_shared_graph_and_each_daily_tab_plots_its_own_measure():
    async def run():
        a = app()
        async with a.run_test() as pilot:
            assert not a.query("#spark")  # the old graph above the tabs is gone
            assert list(a.query_one("#daily-spark", Sparkline).data) == [2, 5, 3]
            assert list(a.query_one("#campaigns-spark", Sparkline).data) == [1, 0, 2]
            assert "10 in all" in str(a.query_one("#daily-trend-label", Static).render())
            # The graph lives inside its tab, so it shows only with that tab.
            assert a.query_one("#daily-spark").region.height > 0
            a.query_one("#tabs", TabbedContent).active = "campaigns"
            await pilot.pause()
            assert a.query_one("#daily-spark").region.height == 0
            assert a.query_one("#campaigns-spark").region.height > 0
            # Tabs with no daily numbers have no graph.
            for pane in ("heroes", "counters", "creators"):
                assert not a.query(f"#{pane} Sparkline")

    asyncio.run(run())


def test_feedback_tab_plots_messages_per_day():
    async def run():
        a = app()
        async with a.run_test() as pilot:
            today = analytics_tui.utc_today()
            a.feedback = {"stage": "dev", "days": 2, "messages": [{"at": f"{today}T10:00:00Z", "kind": "idea", "message": "hi"}, {"at": f"{today}T11:00:00Z", "kind": "problem", "message": "x"}]}
            a.render_feedback()
            await pilot.pause()
            assert list(a.query_one("#feedback-spark", Sparkline).data) == [0, 2]
            assert "2 in all" in str(a.query_one("#feedback-trend-label", Static).render())

    asyncio.run(run())


COSTS = {
    "fetchedAt": "2026-12-19T12:00:00Z",
    "currency": "USD",
    "monthToDate": 1.77,
    "forecast": 3.0,
    "lastMonth": 2.0,
    "budget": None,
    "daily": [{"date": "2026-12-01", "amount": 1.77}],
    "services": [
        {"service": "Amazon Route 53", "monthToDate": 1.5, "lastMonth": 1.5, "byStage": {"untagged": 1.5}, "lastMonthByStage": {"untagged": 1.5}},
        {"service": "AWS Lambda", "monthToDate": 0.27, "lastMonth": 0.5, "byStage": {"dev": 0.02, "prod": 0.25}, "lastMonthByStage": {"dev": 0.4, "prod": 0.1}},
    ],
    "stages": None,
    "stageColumns": ["dev", "prod", "untagged"],
    "stageTotals": {"monthToDate": {"dev": 0.02, "prod": 0.25, "untagged": 1.5}, "lastMonth": {"dev": 0.4, "prod": 0.1, "untagged": 1.5}},
    "fullMonth": {"atLast7Days": 4.6, "atLatestDay": 13.9, "monthlyCharges": 1.5, "daysInMonth": 31},
}


def test_full_month_line_prices_a_whole_month_at_the_current_rate():
    line = analytics_tui.full_month_line(COSTS)
    assert "A full month at the current rate [b]$4.60[/b] (last 7 days) · [b]$13.90[/b] (latest day)" in line
    assert "monthly charges $1.50 + daily spend × 31 days" in line
    # A report cached before the figure existed, or with no complete day yet: no line.
    assert analytics_tui.full_month_line({k: v for k, v in COSTS.items() if k != "fullMonth"}) is None
    assert analytics_tui.full_month_line({**COSTS, "fullMonth": None}) is None


def test_cost_table_has_a_column_per_stage_and_a_total_for_both_months():
    header, rows = analytics_tui.cost_table(COSTS)
    assert header == ["Service", "dev", "prod", "untagged", "Total", "Last mo. dev", "Last mo. prod", "Last mo. untagged", "Last month"]
    assert rows[0] == ["Amazon Route 53", "—", "—", "$1.50", "$1.50", "—", "—", "$1.50", "$1.50"]  # shared costs stay visible
    assert rows[1] == ["AWS Lambda", "$0.02", "$0.25", "—", "$0.27", "$0.40", "$0.10", "—", "$0.50"]
    # Every service together, ending with last month's overall total.
    assert rows[-1] == ["[b]All services[/b]", "$0.02", "$0.25", "$1.50", "[b]$1.77[/b]", "$0.40", "$0.10", "$1.50", "[b]$2.00[/b]"]


def test_cost_table_reads_a_report_cached_before_the_split():
    old = {k: v for k, v in COSTS.items() if k not in ("stageColumns", "stageTotals")}
    header, rows = analytics_tui.cost_table(old)
    assert header == ["Service", "This month", "Last month"]
    assert rows[1] == ["AWS Lambda", "$0.27", "$0.50"]


def test_costs_tab_shows_the_split_and_keeps_last_month():
    async def run():
        a = app()
        a.costs = COSTS  # already loaded: opening the tab fetches nothing
        async with a.run_test() as pilot:
            a.query_one("#tabs", TabbedContent).active = "costs"
            a.render_costs()
            await pilot.pause()
            t = a.query_one("#t-services")
            assert [str(c.label) for c in t.columns.values()][-1] == "Last month"
            assert t.row_count == 3
            summary = str(a.query_one("#cost-summary", Static).render())
            assert "last month $2.00" in summary
            assert "A full month at the current rate" in summary
            assert not a.query("#t-stages")

    asyncio.run(run())
