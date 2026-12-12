# /// script
# requires-python = ">=3.10"
# dependencies = ["textual>=1.0"]
# ///
"""GerdQuest analytics in the terminal: the owner's report (#21) as a Textual app.

It shows what `npm run analytics -- --json` returns: the numbers are fetched and
tallied by that script alone (infra/cdk/scripts/report-data.ts), this only
displays them. Read-only, with your own AWS sign-in.

    aws sso login --profile gerdquest-dev
    npm run analytics:tui                         # dev, last 14 days
    npm run analytics:tui -- --stage prod --days 30
    npm run analytics:tui -- --file report.json   # a saved `--json` report, no AWS

Keys: r refresh · s dev/prod · d days (7/14/30/90) · 1-6 tabs · f fetch costs now
· k feedback kind · q quit.

The Costs tab shows the AWS account's spend from `npm run costs -- --json`. It
loads when first opened. Cost Explorer charges $0.01 per request (two per
fetch), so a fetch is reused for 6 hours; f fetches now regardless.

The Feedback tab shows messages sent from the game's feedback form, from
`npm run feedback -- --json` (the stage's DynamoDB table, at most 90 days).
It loads when first opened; k cycles the kind shown. Messages and emails are
never to be shared outside the project (the privacy page promises it).
"""

from __future__ import annotations

import argparse
import asyncio
import json
import os
from pathlib import Path
from typing import Any

from textual import work
from textual.app import App, ComposeResult
from textual.binding import Binding
from textual.containers import Horizontal, Vertical
from textual.widgets import DataTable, Footer, Header, Input, Sparkline, Static, TabbedContent, TabPane

REPO = Path(__file__).resolve().parents[2]
DAY_CHOICES = [7, 14, 30, 90]

Report = dict[str, Any]


async def run_json(script: str, args: list[str], profile: str | None, retry_key: str) -> Report:
    """Run `npm run <script> -- --json <args>` in infra/cdk; RuntimeError with a readable message on failure."""
    cmd = ["npm", "--prefix", str(REPO / "infra" / "cdk"), "run", "--silent", script, "--", "--json", *args]
    if profile:
        cmd += ["--profile", profile]
    proc = await asyncio.create_subprocess_exec(*cmd, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE)
    out, err = await proc.communicate()
    text = err.decode(errors="replace")
    if proc.returncode != 0:
        if "Token is expired" in text or ("sso" in text.lower() and "login" in text.lower()):
            who = profile or os.environ.get("AWS_PROFILE", "gerdquest-dev")
            raise RuntimeError(f"Your AWS sign-in has expired.\n\nRun  aws sso login --profile {who}  then press {retry_key}.")
        last = [line for line in text.strip().splitlines() if line.strip()][-3:]
        raise RuntimeError(f"The {script} script failed:\n\n" + "\n".join(last or ["(no output)"]))
    # Only the JSON line matters; anything else on stdout (npm notices) is skipped.
    for line in reversed(out.decode(errors="replace").splitlines()):
        if line.startswith("{"):
            return json.loads(line)
    raise RuntimeError(f"The {script} script printed no JSON.")


async def fetch_report(stage: str, days: int, profile: str | None) -> Report:
    """The analytics report (infra/cdk/scripts/report-data.ts)."""
    return await run_json("analytics", ["--stage", stage, "--days", str(days)], profile, "r")


async def fetch_costs(profile: str | None, fresh: bool) -> Report:
    """The account's AWS spend (cached for 6 hours unless fresh)."""
    return await run_json("costs", ["--fresh"] if fresh else [], profile, "f")


FEEDBACK_MAX_DAYS = 90  # messages expire after 90 days
FEEDBACK_KINDS = ["all", "idea", "problem", "other"]
KIND_LABEL = {"idea": "Idea", "problem": "Problem", "other": "Other"}


async def fetch_feedback(stage: str, days: int, profile: str | None) -> Report:
    """Feedback-form messages for one stage (infra/cdk/scripts/feedback-report.ts)."""
    return await run_json("feedback", ["--stage", stage, "--days", str(min(days, FEEDBACK_MAX_DAYS))], profile, "r")


def reply_label(m: dict[str, Any]) -> str:
    """Whether (and how) a message may be answered, as the player chose."""
    if not m.get("email"):
        return "anonymous"
    return f"{m['email']} · OK to reach out" if m.get("contactOk") else f"{m['email']} · don't reach out"


def feedback_rows(messages: list[dict[str, Any]], kind: str) -> list[dict[str, Any]]:
    """Newest first, only the chosen kind ("all" for every kind)."""
    shown = [m for m in messages if kind == "all" or m.get("kind") == kind]
    return sorted(shown, key=lambda m: m.get("at", ""), reverse=True)


def money(n: float | None) -> str:
    return "—" if n is None else f"${n:,.2f}"


def ago(iso: str) -> str:
    from datetime import datetime, timezone

    try:
        then = datetime.fromisoformat(iso.replace("Z", "+00:00"))
    except ValueError:
        return iso
    mins = int((datetime.now(timezone.utc) - then).total_seconds() // 60)
    return "just now" if mins < 1 else f"{mins} min ago" if mins < 60 else f"{mins // 60} h {mins % 60} min ago"


def pct(part: float, whole: float) -> str:
    return f"{round(part / whole * 100)}%" if whole else "—"


def bar(share: float, width: int = 20) -> str:
    filled = round(share * width)
    return "█" * filled + "·" * (width - filled)


class Stat(Static):
    """One headline figure: the number large, its meaning beneath."""

    def __init__(self, label: str, id: str) -> None:
        super().__init__(id=id, classes="stat")
        self.label = label

    def show(self, value: str) -> None:
        self.update(f"[b]{value}[/b]\n[dim]{self.label}[/dim]")


class AnalyticsApp(App[None]):
    TITLE = "GerdQuest analytics"
    CSS = """
    #stats { height: 4; margin: 1 1 0 1; }
    .stat { width: 1fr; height: 4; content-align: center middle; text-align: center; border: round $primary 40%; }
    #trend { height: 5; margin: 0 1; }
    #trend-label { color: $text-muted; margin: 0 2; }
    Sparkline { height: 3; margin: 0 1; }
    #message { display: none; margin: 2 4; padding: 1 2; border: round $error; }
    #message.shown { display: block; }
    #counter-filter { margin: 0 0 1 0; }
    DataTable { height: 1fr; }
    #cost-summary { height: auto; margin: 1 1 0 1; }
    #cost-trend-label { color: $text-muted; margin: 0 1; }
    #cost-note { color: $text-muted; margin: 0 1 1 1; }
    #t-services { height: 1fr; }
    #t-stages { height: auto; max-height: 6; }
    #feedback-summary { height: auto; margin: 1 1 0 1; }
    #t-feedback { height: 1fr; }
    #feedback-detail { height: auto; max-height: 12; margin: 0 1 1 1; padding: 0 1; border: round $primary 40%; }
    """
    BINDINGS = [
        Binding("r", "refresh", "Refresh"),
        Binding("s", "toggle_stage", "Dev/prod"),
        Binding("d", "cycle_days", "Days"),
        Binding("1", "tab('daily')", "Daily", show=False),
        Binding("2", "tab('campaigns')", "Campaigns", show=False),
        Binding("3", "tab('heroes')", "Heroes", show=False),
        Binding("4", "tab('counters')", "Counters", show=False),
        Binding("5", "tab('costs')", "Costs", show=False),
        Binding("6", "tab('feedback')", "Feedback", show=False),
        Binding("f", "fetch_costs", "Fetch costs"),
        Binding("k", "cycle_kind", "Feedback kind"),
        Binding("q", "quit", "Quit"),
    ]

    def __init__(self, stage: str = "dev", days: int = 14, profile: str | None = None, file: Path | None = None, report: Report | None = None) -> None:
        super().__init__()
        self.stage = stage
        self.days = days
        self.profile = profile
        self.file = file
        self.report: Report | None = report
        self.costs: Report | None = None
        self.feedback: Report | None = None
        self.kind = "all"

    def compose(self) -> ComposeResult:
        yield Header()
        with Horizontal(id="stats"):
            yield Stat("active (visits)", id="s-active")
            yield Stat("campaigns started", id="s-started")
            yield Stat("campaigns finished", id="s-finished")
            yield Stat("finish rate", id="s-rate")
            yield Stat("pages played", id="s-pages")
            yield Stat("sign-ins", id="s-signed")
        with Vertical(id="trend"):
            yield Static("Active players per day", id="trend-label")
            yield Sparkline([], id="spark")
        yield Static(id="message")
        with TabbedContent(id="tabs"):
            with TabPane("Daily", id="daily"):
                yield DataTable(id="t-daily", zebra_stripes=True)
            with TabPane("Campaigns", id="campaigns"):
                yield DataTable(id="t-campaigns", zebra_stripes=True)
            with TabPane("Heroes", id="heroes"):
                yield DataTable(id="t-heroes", zebra_stripes=True)
            with TabPane("Counters", id="counters"):
                yield Input(placeholder="Filter counters, e.g. santa or hero_chosen", id="counter-filter")
                yield DataTable(id="t-counters", zebra_stripes=True)
            with TabPane("Costs", id="costs"):
                yield Static("Open this tab to load the AWS account's spend.", id="cost-summary")
                yield Static("Spend per day (this month and last)", id="cost-trend-label")
                yield Sparkline([], id="cost-spark")
                yield DataTable(id="t-stages", zebra_stripes=True)
                yield DataTable(id="t-services", zebra_stripes=True)
                yield Static("", id="cost-note")
            with TabPane("Feedback", id="feedback"):
                yield Static("Open this tab to load feedback-form messages.", id="feedback-summary")
                yield DataTable(id="t-feedback", zebra_stripes=True, cursor_type="row")
                yield Static("", id="feedback-detail")
        yield Footer()

    def on_mount(self) -> None:
        self.query_one("#t-daily", DataTable).add_columns("Date", "Active", "Started", "Finished", "Pages", "Signed in")
        self.query_one("#t-campaigns", DataTable).add_columns("Campaign", "Started", "Finished", "Finish rate", "Rating")
        self.query_one("#t-heroes", DataTable).add_columns("Campaign", "Hero", "Start", "Carry on", "Share", "")
        self.query_one("#t-counters", DataTable).add_columns("Counter", "Count")
        self.query_one("#t-services", DataTable).add_columns("Service", "This month", "Last month")
        self.query_one("#t-stages", DataTable).add_columns("Stage", "This month")
        self.query_one("#t-feedback", DataTable).add_columns("When (UTC)", "Kind", "Version", "Reply", "Message")
        if self.report is not None:
            self.render_report()
        else:
            self.action_refresh()

    # ---------- loading ----------

    def action_refresh(self) -> None:
        if self.file:
            try:
                self.report = json.loads(self.file.read_text())
                self.render_report()
            except (OSError, ValueError) as e:
                self.show_message(f"Couldn’t read {self.file}: {e}")
            return
        self.load()
        if self.feedback is not None:
            self.load_feedback()

    @work(exclusive=True)
    async def load(self) -> None:
        self.sub_title = f"{self.stage} · last {self.days} days · loading…"
        self.query_one("#tabs").loading = True
        try:
            self.report = await fetch_report(self.stage, self.days, self.profile)
        except RuntimeError as e:
            self.sub_title = f"{self.stage} · last {self.days} days"
            self.show_message(str(e))
        else:
            self.render_report()
        finally:
            self.query_one("#tabs").loading = False

    def action_toggle_stage(self) -> None:
        if self.file:
            return
        self.stage = "prod" if self.stage == "dev" else "dev"
        self.feedback = None
        self.load()
        if self.query_one("#tabs", TabbedContent).active == "feedback":
            self.load_feedback()

    def action_cycle_days(self) -> None:
        if self.file:
            return
        later = [d for d in DAY_CHOICES if d > self.days]
        self.days = later[0] if later else DAY_CHOICES[0]
        self.load()
        if self.feedback is not None:
            self.load_feedback()

    def action_tab(self, tab: str) -> None:
        self.query_one("#tabs", TabbedContent).active = tab

    # ---------- costs (account-wide, not per stage or day range) ----------

    def on_tabbed_content_tab_activated(self, event: TabbedContent.TabActivated) -> None:
        # Costs load only when looked at: each fresh fetch is billed by AWS.
        if event.pane.id == "costs" and self.costs is None:
            self.load_costs(fresh=False)
        if event.pane.id == "feedback" and self.feedback is None and not self.file:
            self.load_feedback()

    def action_fetch_costs(self) -> None:
        self.query_one("#tabs", TabbedContent).active = "costs"
        self.load_costs(fresh=True)

    @work(exclusive=True, group="costs")
    async def load_costs(self, fresh: bool) -> None:
        pane = self.query_one("#costs")
        pane.loading = True
        try:
            self.costs = await fetch_costs(self.profile, fresh)
        except RuntimeError as e:
            self.query_one("#cost-summary", Static).update(f"[b]Couldn’t load costs[/b]\n{e}")
        else:
            self.render_costs()
        finally:
            pane.loading = False

    def render_costs(self) -> None:
        c = self.costs or {}
        mtd = c.get("monthToDate", 0.0)
        budget = c.get("budget")
        lines = [f"[b]{money(mtd)}[/b] this month so far · forecast [b]{money(c.get('forecast'))}[/b] · last month {money(c.get('lastMonth'))}"]
        if budget and budget.get("limit"):
            share = min(1.0, mtd / budget["limit"])
            lines.append(f"Budget {bar(share, 30)} {money(mtd)} of {money(budget['limit'])}  [dim](alerts at $1, $5, $10)[/dim]")
        self.query_one("#cost-summary", Static).update("\n".join(lines))
        self.query_one("#cost-spark", Sparkline).data = [d["amount"] for d in c.get("daily", [])] or [0]

        t = self.query_one("#t-stages", DataTable)
        t.clear()
        if c.get("stages"):
            for s in c["stages"]:
                t.add_row(s["stage"], money(s["monthToDate"]))
        else:
            t.add_row("dev and prod together", "turn on the stage cost tag in Billing to split them")

        t = self.query_one("#t-services", DataTable)
        t.clear()
        for s in c.get("services", []):
            t.add_row(s["service"], money(s["monthToDate"]), money(s["lastMonth"]))
        if not c.get("services"):
            t.add_row("(no service over a cent yet)", "", "")

        self.query_one("#cost-note", Static).update(
            f"Account-wide (dev and prod share one AWS account). Fetched {ago(c.get('fetchedAt', ''))}; "
            "AWS updates costs a few times a day. f fetches now (Cost Explorer bills about $0.02 a fetch)."
        )

    # ---------- feedback (per stage; reads the feedback table) ----------

    @work(exclusive=True, group="feedback")
    async def load_feedback(self) -> None:
        pane = self.query_one("#feedback")
        pane.loading = True
        try:
            self.feedback = await fetch_feedback(self.stage, self.days, self.profile)
        except RuntimeError as e:
            self.query_one("#feedback-summary", Static).update(f"[b]Couldn’t load feedback[/b]\n{e}")
        else:
            self.render_feedback()
        finally:
            pane.loading = False

    def action_cycle_kind(self) -> None:
        self.kind = FEEDBACK_KINDS[(FEEDBACK_KINDS.index(self.kind) + 1) % len(FEEDBACK_KINDS)]
        self.query_one("#tabs", TabbedContent).active = "feedback"
        if self.feedback is not None:
            self.render_feedback()

    def render_feedback(self) -> None:
        f = self.feedback or {}
        messages: list[dict[str, Any]] = f.get("messages", [])
        shown = feedback_rows(messages, self.kind)
        counts = {k: sum(1 for m in messages if m.get("kind") == k) for k in KIND_LABEL}
        reach = sum(1 for m in messages if m.get("email") and m.get("contactOk"))
        lines = [
            f"[b]{len(messages)}[/b] message{'s' if len(messages) != 1 else ''} · {f.get('stage', self.stage)} · last {f.get('days', min(self.days, FEEDBACK_MAX_DAYS))} days · "
            + " · ".join(f"{KIND_LABEL[k]} {n}" for k, n in counts.items())
            + f" · {reach} OK to reach out",
            f"[dim]Showing: {self.kind} (k to change) · never share messages or emails outside the project[/dim]",
        ]
        if f.get("capped"):
            lines.append(f"[b]Daily limit reached[/b] on {', '.join(f['capped'])}: later messages those days were refused (possible flood).")
        self.query_one("#feedback-summary", Static).update("\n".join(lines))

        t = self.query_one("#t-feedback", DataTable)
        t.clear()
        self.feedback_shown = shown
        for m in shown:
            first = m.get("message", "").splitlines()[0] if m.get("message") else ""
            t.add_row(m.get("at", "")[:16].replace("T", " "), KIND_LABEL.get(m.get("kind", ""), m.get("kind", "")), m.get("version", ""), reply_label(m), first[:80] + ("…" if len(first) > 80 or "\n" in m.get("message", "") else ""))
        if not shown:
            t.add_row("(no feedback in this window)", "", "", "", "")
        self.show_feedback_detail(0)
        if self.query_one("#tabs", TabbedContent).active == "feedback":
            t.focus()  # arrow keys move through messages straight away

    def show_feedback_detail(self, row: int) -> None:
        shown = getattr(self, "feedback_shown", [])
        detail = self.query_one("#feedback-detail", Static)
        if not shown or row >= len(shown):
            detail.update("")
            return
        m = shown[row]
        detail.update(f"[b]{KIND_LABEL.get(m.get('kind', ''), m.get('kind', ''))}[/b] · {m.get('at', '')} · v{m.get('version', '')} · {reply_label(m)}\n\n{m.get('message', '')}")

    def on_data_table_row_highlighted(self, event: DataTable.RowHighlighted) -> None:
        if event.data_table.id == "t-feedback":
            self.show_feedback_detail(event.cursor_row)

    # ---------- showing ----------

    def show_message(self, text: str) -> None:
        msg = self.query_one("#message", Static)
        msg.update(text)
        msg.add_class("shown")

    def render_report(self) -> None:
        r = self.report or {}
        self.query_one("#message").remove_class("shown")
        self.sub_title = f"{r.get('stage', self.stage)} · last {r.get('days', self.days)} days (UTC) · {r.get('table', '')}"
        daily: list[dict[str, Any]] = r.get("daily", [])
        total = {k: sum(d[k] for d in daily) for k in ("active", "started", "finished", "pages", "signedIn")}

        self.query_one("#s-active", Stat).show(f"{total['active']:,}")
        self.query_one("#s-started", Stat).show(f"{total['started']:,}")
        self.query_one("#s-finished", Stat).show(f"{total['finished']:,}")
        self.query_one("#s-rate", Stat).show(pct(total["finished"], total["started"]))
        self.query_one("#s-pages", Stat).show(f"{total['pages']:,}")
        self.query_one("#s-signed", Stat).show(f"{total['signedIn']:,}")
        self.query_one("#spark", Sparkline).data = [d["active"] for d in daily] or [0]

        t = self.query_one("#t-daily", DataTable)
        t.clear()
        for d in reversed(daily):  # newest first
            t.add_row(d["date"], d["active"], d["started"], d["finished"], d["pages"], d["signedIn"])

        t = self.query_one("#t-campaigns", DataTable)
        t.clear()
        for c in r.get("campaigns", []):
            stars = c.get("stars")
            rating = "—" if stars is None else f"{stars:.1f}★ ({c.get('ratings', 0)})"
            t.add_row(c["campaign"], c["started"], c["finished"], pct(c["finished"], c["started"]), rating)
        if not r.get("campaigns"):
            t.add_row("(no campaigns started or finished yet)", "", "", "", "")

        t = self.query_one("#t-heroes", DataTable)
        t.clear()
        shown = ""
        for h in r.get("heroes", []):
            t.add_row(h["campaign"] if h["campaign"] != shown else "", h["hero"], h["start"], h["carryOn"], f"{round(h['share'] * 100)}%", bar(h["share"]))
            shown = h["campaign"]

        self.fill_counters(self.query_one("#counter-filter", Input).value)

    def fill_counters(self, needle: str) -> None:
        t = self.query_one("#t-counters", DataTable)
        t.clear()
        needle = needle.strip().lower()
        for k, n in (self.report or {}).get("totals", {}).items():
            label = k.replace("#", " / ")
            if needle in label.lower():
                t.add_row(label, n)

    def on_input_changed(self, event: Input.Changed) -> None:
        if event.input.id == "counter-filter":
            self.fill_counters(event.value)


def main() -> None:
    p = argparse.ArgumentParser(description="GerdQuest analytics in the terminal.")
    p.add_argument("--stage", choices=["dev", "prod"], default="dev")
    p.add_argument("--days", type=int, default=14, help="days to show, 1-400 (default 14)")
    p.add_argument("--profile", help="AWS profile (default $AWS_PROFILE or gerdquest-dev)")
    p.add_argument("--file", type=Path, help="show a saved `npm run analytics -- --json` report instead of fetching")
    a = p.parse_args()
    AnalyticsApp(stage=a.stage, days=max(1, min(400, a.days)), profile=a.profile, file=a.file).run()


if __name__ == "__main__":
    main()
