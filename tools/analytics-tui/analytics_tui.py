# /// script
# requires-python = ">=3.10"
# dependencies = ["textual>=1.0"]
# ///
"""GerdQuest admin in the terminal: the owner's analytics report (#21), costs,
feedback and campaign-studio access, as a Textual app.

The analytics tabs show what `npm run analytics -- --json` returns: the numbers
are fetched and tallied by that script alone (infra/cdk/scripts/report-data.ts),
this only displays them. Everything runs with your own AWS sign-in.

    aws sso login --profile gerdquest-dev
    npm run admin:tui                             # dev, last 14 days (also: analytics:tui)
    npm run admin:tui -- --stage prod --days 30
    npm run admin:tui -- --file report.json       # a saved `--json` report, no AWS

Keys: r refresh · s next stage · d days (7/14/30/90) · 1-7 tabs · f fetch costs now
· k feedback kind · q quit. Feedback tab: w mark viewed · m mark completed
· u back to new · h hide or show completed. Creators tab: a add · c creator on/off · e live
editor on/off · o admin on/off · x remove all access · p / P publish the
highlighted approved draft to dev / prod · v archive or restore the
highlighted published campaign. Click a column header to sort by it.

Each tab with numbers by day has its own graph at the top of the tab: Daily,
active players; Campaigns, campaigns started; Costs, spend; Feedback,
messages. Heroes, Counters and Creators have no daily numbers, so no graph.
A sparkline has no axes, so its label gives the total and the busiest day.

The Costs tab shows the AWS account's spend from `npm run costs -- --json`. It
loads when first opened. Cost Explorer charges $0.01 per request (two per
fetch), so a fetch is reused for 6 hours; f fetches now regardless.

The Feedback tab shows messages sent from the game's feedback form, from
`npm run feedback -- --json` (the stage's DynamoDB table, at most 90 days).
It loads when first opened; k cycles the kind shown. w, m and u set the
highlighted message's status (viewed, completed, back to new) with
`npm run feedback:mark`, kept on the message's own row; h hides completed
messages (off when the app starts). Marking is the owner's own bookkeeping,
unseen by players, so on prod too it takes one press. Messages and emails are
never to be shared outside the project (the privacy page promises it).

The Creators tab lists everyone with campaign-studio access on the stage (the
Cognito creators, editors and owners groups) with their drafts, from
`npm run studio:users -- --json`. It is the one tab that changes things: a
invites an email as a creator (they must have signed in to the game once); c,
e and o switch the highlighted person's creator, live editor (edits the game's
live campaigns) and admin (everything) levels; x removes them all. Below
it: the game's live campaigns in the studio (ADR 0011); approved drafts, which
p publishes to dev and P to prod (`npm run studio:publish`, from the stage the
draft is on); and what's published on the stage (`npm run pack:list`), where v
archives a campaign (no longer offered; players who have it keep it) or
restores it (`npm run pack:archive`).
Each runs `npm run studio:invite`; on prod, press the key twice to confirm.
Changes take effect at the person's next sign-in.

Each stage has its own colour, so prod is never mistaken for dev: the header,
a frame around the whole screen and the stage's name in the title all take
it (dev green, prod red). A new stage needs one entry in STAGES and one in
STAGE_LOOKS; a staging stage already has its colour (amber).
"""

from __future__ import annotations

import argparse
import asyncio
import json
import os
import time
from pathlib import Path
from typing import Any

from textual import work
from textual.app import App, ComposeResult
from textual.binding import Binding
from textual.containers import Horizontal, VerticalScroll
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


CONFIRM_SECONDS = 10  # how long a prod change waits for its second press

# The stages to offer, in the order `s` steps through them (infra/cdk/lib/shared/config.ts).
STAGES = ["dev", "prod"]


class StageLook:
    """How a stage looks: a colour for the header and the frame, and a title badge."""

    def __init__(self, color: str, badge: str) -> None:
        self.color = color
        self.badge = badge


# Every stage gets a colour of its own, from safe (green) to live (red). Stages
# not in STAGES yet are kept here so their colour is settled before they exist.
STAGE_LOOKS: dict[str, StageLook] = {
    "dev": StageLook("#2e7d32", "DEV"),
    "staging": StageLook("#b26a00", "STAGING"),
    "prod": StageLook("#c62828", "PROD · live players"),
}
# Any stage without a look of its own: grey, and its name in capitals.
UNKNOWN_LOOK = StageLook("#5f6368", "")


def stage_look(stage: str) -> StageLook:
    look = STAGE_LOOKS.get(stage, UNKNOWN_LOOK)
    return look if look.badge else StageLook(look.color, stage.upper())


def stage_css() -> str:
    """A screen class per stage (and one for any other): the header, its parts and the screen's frame in its colour."""
    rules = []
    for name, look in [*STAGE_LOOKS.items(), ("other", UNKNOWN_LOOK)]:
        rules.append(
            f"Screen.stage-{name} {{ border: heavy {look.color}; }}\n"
            f"Screen.stage-{name} Header, Screen.stage-{name} Header > * {{ background: {look.color}; color: white; }}"
        )
    return "\n".join(rules)


def next_stage(stage: str) -> str:
    """The stage after `stage` in STAGES, wrapping round."""
    return STAGES[(STAGES.index(stage) + 1) % len(STAGES)] if stage in STAGES else STAGES[0]
FEEDBACK_MAX_DAYS = 90  # messages expire after 90 days
FEEDBACK_KINDS = ["all", "idea", "problem", "other"]
KIND_LABEL = {"idea": "Idea", "problem": "Problem", "other": "Other"}


async def fetch_feedback(stage: str, days: int, profile: str | None) -> Report:
    """Feedback-form messages for one stage (infra/cdk/scripts/feedback-report.ts)."""
    return await run_json("feedback", ["--stage", stage, "--days", str(min(days, FEEDBACK_MAX_DAYS))], profile, "r")


async def fetch_creators(stage: str, profile: str | None) -> Report:
    """Everyone with studio access on a stage (infra/cdk/scripts/studio-users.ts)."""
    return await run_json("studio:users", ["--stage", stage], profile, "r")


async def fetch_published(stage: str, profile: str | None) -> Report:
    """What's published on a stage, archived campaigns included (infra/cdk/scripts/pack-list.ts)."""
    return await run_json("pack:list", ["--stage", stage], profile, "r")


async def published_or_note(stage: str, profile: str | None) -> Report:
    """The Published list, or why it couldn't load, so the rest of the Creators tab still shows."""
    try:
        return await fetch_published(stage, profile)
    except RuntimeError as e:
        return {"stage": stage, "published": [], "error": str(e)}


def publish_args(draft: dict[str, Any], stage: str, to: str) -> list[str]:
    """`npm run studio:publish` arguments for an approved draft on `stage`, to `to`."""
    return [draft.get("draftId", ""), "--stage", stage, "--to", to] + (["--free"] if draft.get("freeOnly", True) else [])


def archive_args(p: dict[str, Any], stage: str) -> list[str]:
    """`npm run pack:archive` arguments: archive an offered campaign, restore an archived one."""
    return [p.get("campaignId", ""), "--stage", stage] + (["--restore"] if p.get("archived") else [])


async def change_access(stage: str, email: str, group: str, remove: bool, profile: str | None) -> Report:
    """Add or remove one studio group (infra/cdk/scripts/studio-invite.ts)."""
    level = {"owners": ["--admin"], "editors": ["--editor"]}.get(group, [])
    args = [email, "--stage", stage] + level + (["--remove"] if remove else [])
    return await run_json("studio:invite", args, profile, "r")


def roles_label(u: dict[str, Any]) -> str:
    roles = [r for r, on in (("admin", u.get("owner")), ("live editor", u.get("editor")), ("creator", u.get("creator"))) if on]
    return " + ".join(roles) or "none"


def access_changes(u: dict[str, Any], key: str) -> list[tuple[str, bool]]:
    """What a key does to a person's studio groups: (group, remove) pairs."""
    if key == "c":
        return [("creators", bool(u.get("creator")))]
    if key == "e":
        return [("editors", bool(u.get("editor")))]
    if key == "o":
        return [("owners", bool(u.get("owner")))]
    if key == "x":
        return [(g, True) for g, on in (("creators", u.get("creator")), ("editors", u.get("editor")), ("owners", u.get("owner"))) if on]
    return []


def reply_label(m: dict[str, Any]) -> str:
    """Whether (and how) a message may be answered, as the player chose."""
    if not m.get("email"):
        return "anonymous"
    return f"{m['email']} · OK to reach out" if m.get("contactOk") else f"{m['email']} · don't reach out"


STATUS_LABEL = {"new": "New", "viewed": "Viewed", "completed": "Completed"}


def status_label(m: dict[str, Any]) -> str:
    """Where the owner is with a message; no status yet means new."""
    return STATUS_LABEL.get(m.get("status") or "new", m.get("status", ""))


def mark_args(m: dict[str, Any], stage: str, status: str) -> list[str]:
    """`npm run feedback:mark` arguments for one message."""
    return ["--pk", m.get("pk", ""), "--sk", m.get("sk", ""), "--status", status, "--stage", stage]


def feedback_rows(messages: list[dict[str, Any]], kind: str, hide_completed: bool = False) -> list[dict[str, Any]]:
    """Newest first, only the chosen kind ("all" for every kind), without completed ones when hidden."""
    shown = [m for m in messages if (kind == "all" or m.get("kind") == kind) and not (hide_completed and m.get("status") == "completed")]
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


def full_month_line(c: dict) -> str | None:
    """A whole month at the current rate: a change shows in full, where AWS's forecast only moves the days left."""
    f = c.get("fullMonth")
    if not f:
        return None
    return (f"A full month at the current rate [b]{money(f['atLast7Days'])}[/b] (last 7 days) · [b]{money(f['atLatestDay'])}[/b] (latest day)"
            f"  [dim]monthly charges {money(f['monthlyCharges'])} + daily spend × {f['daysInMonth']} days[/dim]")


def cost_table(c: Report) -> tuple[list[str], list[list[str]]]:
    """The Costs tab's table: per service, a column per stage and the total, this month then last month."""
    services: list[dict[str, Any]] = c.get("services", [])
    cols: list[str] | None = c.get("stageColumns")
    if cols is None:  # a report cached before the stage split
        rows = [[s["service"], money(s["monthToDate"]), money(s["lastMonth"])] for s in services]
        return ["Service", "This month", "Last month"], rows or [["(no service over a cent yet)", "", ""]]
    header = ["Service", *cols, "Total", *(f"Last mo. {k}" for k in cols), "Last month"]
    cell = lambda split, k: money(split.get(k, 0.0)) if split.get(k) else "—"  # noqa: E731
    rows = [[s["service"], *(cell(s["byStage"], k) for k in cols), money(s["monthToDate"]), *(cell(s["lastMonthByStage"], k) for k in cols), money(s["lastMonth"])] for s in services]
    if not rows:
        return header, [["(no service over a cent yet)", *[""] * (len(header) - 1)]]
    totals = c.get("stageTotals", {})
    rows.append(["[b]All services[/b]", *(cell(totals.get("monthToDate", {}), k) for k in cols), f"[b]{money(c.get('monthToDate'))}[/b]", *(cell(totals.get("lastMonth", {}), k) for k in cols), f"[b]{money(c.get('lastMonth'))}[/b]"])
    return header, rows


def trend_label(title: str, data: list[float], unit: str = "") -> str:
    """A sparkline's label: what it plots, plus the total and the busiest day (it has no axes)."""
    if not data or not any(data):
        return f"{title} · none in this window"
    fmt = (lambda n: money(n)) if unit == "$" else (lambda n: f"{n:,.0f}")
    return f"{title} · {fmt(sum(data))} in all · busiest day {fmt(max(data))}"


def per_day(isos: list[str], days: int, today: str) -> list[int]:
    """How many of these ISO times fall on each of the last `days` UTC days, oldest first, ending `today`."""
    from datetime import date, timedelta

    end = date.fromisoformat(today)
    dates = [(end - timedelta(days=i)).isoformat() for i in range(days - 1, -1, -1)]
    counts = {d: 0 for d in dates}
    for iso in isos:
        if iso[:10] in counts:
            counts[iso[:10]] += 1
    return [counts[d] for d in dates]


def utc_today() -> str:
    return time.strftime("%Y-%m-%d", time.gmtime())


class Stat(Static):
    """One headline figure: the number large, its meaning beneath."""

    def __init__(self, label: str, id: str) -> None:
        super().__init__(id=id, classes="stat")
        self.label = label

    def show(self, value: str) -> None:
        self.update(f"[b]{value}[/b]\n[dim]{self.label}[/dim]")


class AnalyticsApp(App[None]):
    TITLE = "GerdQuest admin"
    CSS = """
    #stats { height: 4; margin: 1 1 0 1; }
    .stat { width: 1fr; height: 4; content-align: center middle; text-align: center; border: round $primary 40%; }
    .trend-label { color: $text-muted; margin: 1 1 0 1; }
    Sparkline { height: 3; margin: 0 1; }
    #message { display: none; margin: 2 4; padding: 1 2; border: round $error; }
    #message.shown { display: block; }
    #counter-filter { margin: 0 0 1 0; }
    DataTable { height: 1fr; }
    #cost-summary { height: auto; margin: 1 1 0 1; }
    #cost-note { color: $text-muted; margin: 0 1 1 1; }
    #t-services { height: 1fr; }
    #feedback-summary { height: auto; margin: 1 1 0 1; }
    #t-feedback { height: 1fr; }
    #feedback-detail { height: auto; max-height: 12; margin: 0 1 1 1; padding: 0 1; border: round $primary 40%; }
    #creators-summary { height: auto; margin: 1 1 0 1; }
    #creator-add { margin: 0 1; display: none; }
    #creator-add.shown { display: block; }
    #creators-scroll { height: 1fr; }
    #t-creators { height: auto; max-height: 14; }
    #creator-detail { height: auto; max-height: 10; margin: 0 1 1 1; padding: 0 1; border: round $primary 40%; }
    .table-label { height: auto; margin: 1 1 0 1; }
    #t-live, #t-ready, #t-published { height: auto; max-height: 14; }
    """ + stage_css()
    BINDINGS = [
        Binding("r", "refresh", "Refresh"),
        Binding("s", "toggle_stage", "Next stage"),
        Binding("d", "cycle_days", "Days"),
        Binding("1", "tab('daily')", "Daily", show=False),
        Binding("2", "tab('campaigns')", "Campaigns", show=False),
        Binding("3", "tab('heroes')", "Heroes", show=False),
        Binding("4", "tab('counters')", "Counters", show=False),
        Binding("5", "tab('costs')", "Costs", show=False),
        Binding("6", "tab('feedback')", "Feedback", show=False),
        Binding("7", "tab('creators')", "Creators", show=False),
        Binding("f", "fetch_costs", "Fetch costs"),
        Binding("k", "cycle_kind", "Feedback kind"),
        Binding("w", "mark('viewed')", "Mark viewed", show=False),
        Binding("m", "mark('completed')", "Mark completed", show=False),
        Binding("u", "mark('new')", "Back to new", show=False),
        Binding("h", "toggle_completed", "Hide completed", show=False),
        Binding("a", "add_creator", "Add creator", show=False),
        Binding("c", "access('c')", "Creator on/off", show=False),
        Binding("e", "access('e')", "Live editor on/off", show=False),
        Binding("o", "access('o')", "Admin on/off", show=False),
        Binding("p", "publish('dev')", "Publish to dev", show=False),
        Binding("P", "publish('prod')", "Publish to prod", show=False),
        Binding("v", "archive", "Archive / restore", show=False),
        Binding("x", "access('x')", "Remove access", show=False),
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
        self.hide_completed = False
        self.creators: Report | None = None
        self.creators_shown: list[dict[str, Any]] = []
        self.published: Report | None = None
        self.sorted_by: dict[str, tuple[Any, bool]] = {}
        # A prod change waiting for its second press: (key, email, when). It lasts CONFIRM_SECONDS.
        self.confirm: tuple[str, str, float] | None = None

    def compose(self) -> ComposeResult:
        yield Header()
        with Horizontal(id="stats"):
            yield Stat("active (visits)", id="s-active")
            yield Stat("campaigns started", id="s-started")
            yield Stat("campaigns finished", id="s-finished")
            yield Stat("finish rate", id="s-rate")
            yield Stat("pages played", id="s-pages")
            yield Stat("sign-ins", id="s-signed")
        yield Static(id="message")
        with TabbedContent(id="tabs"):
            with TabPane("Daily", id="daily"):
                yield Static("Active players per day", id="daily-trend-label", classes="trend-label")
                yield Sparkline([], id="daily-spark")
                yield DataTable(id="t-daily", zebra_stripes=True)
            with TabPane("Campaigns", id="campaigns"):
                yield Static("Campaigns started per day", id="campaigns-trend-label", classes="trend-label")
                yield Sparkline([], id="campaigns-spark")
                yield DataTable(id="t-campaigns", zebra_stripes=True)
            with TabPane("Heroes", id="heroes"):
                yield DataTable(id="t-heroes", zebra_stripes=True)
            with TabPane("Counters", id="counters"):
                yield Input(placeholder="Filter counters, e.g. santa or hero_chosen", id="counter-filter")
                yield DataTable(id="t-counters", zebra_stripes=True)
            with TabPane("Costs", id="costs"):
                yield Static("Open this tab to load the AWS account's spend.", id="cost-summary")
                yield Static("Spend per day (this month and last)", id="cost-trend-label", classes="trend-label")
                yield Sparkline([], id="cost-spark")
                yield DataTable(id="t-services", zebra_stripes=True)
                yield Static("", id="cost-note")
            with TabPane("Feedback", id="feedback"):
                yield Static("Open this tab to load feedback-form messages.", id="feedback-summary")
                yield Static("Messages per day", id="feedback-trend-label", classes="trend-label")
                yield Sparkline([], id="feedback-spark")
                yield DataTable(id="t-feedback", zebra_stripes=True, cursor_type="row")
                yield Static("", id="feedback-detail")
            with TabPane("Creators", id="creators"):
                yield Static("Open this tab to load who has campaign-studio access.", id="creators-summary")
                yield Input(placeholder="Email to invite as a creator (they must have signed in once) · Enter to add · Esc to cancel", id="creator-add")
                with VerticalScroll(id="creators-scroll"):
                    yield DataTable(id="t-creators", zebra_stripes=True, cursor_type="row")
                    yield Static("", id="creator-detail")
                    yield Static("[b]Live campaigns[/b] in the studio: the game's own, for live editors and admins to edit", id="live-label", classes="table-label")
                    yield DataTable(id="t-live", zebra_stripes=True, cursor_type="row")
                    yield Static("[b]Approved, ready to publish[/b] · p publish to dev · P publish to prod", id="ready-label", classes="table-label")
                    yield DataTable(id="t-ready", zebra_stripes=True, cursor_type="row")
                    yield Static("[b]Published[/b] · v archive (no longer offered; players who have it keep it) or restore", id="published-label", classes="table-label")
                    yield DataTable(id="t-published", zebra_stripes=True, cursor_type="row")
        yield Footer()

    def on_mount(self) -> None:
        self.query_one("#t-daily", DataTable).add_columns("Date", "Active", "Started", "Finished", "Pages", "Signed in")
        self.query_one("#t-campaigns", DataTable).add_columns("Campaign", "Started", "Finished", "Pages", "Finish rate", "Rating")
        self.query_one("#t-heroes", DataTable).add_columns("Campaign", "Hero", "Start", "Carry on", "Share", "")
        self.query_one("#t-counters", DataTable).add_columns("Counter", "Count")
        self.query_one("#t-feedback", DataTable).add_columns("When (UTC)", "Kind", "Status", "Version", "Reply", "Message")
        self.query_one("#t-creators", DataTable).add_columns("Email", "Creator", "Live editor", "Admin", "Drafts", "In review", "Approved", "Last saved (UTC)", "Account")
        self.query_one("#t-live", DataTable).add_columns("Campaign", "Title", "Status", "Saves", "To fix", "Last saved (UTC)")
        self.query_one("#t-ready", DataTable).add_columns("Title", "By", "Price", "Approved (UTC)", "Draft")
        self.query_one("#t-published", DataTable).add_columns("Campaign", "Title", "Price", "Version", "Published (UTC)", "State")
        self.apply_stage_look()
        if self.report is not None:
            self.render_report()
        else:
            self.action_refresh()

    def apply_stage_look(self) -> None:
        """Colours the header and frames the screen in the stage's colour, with its name in the title."""
        self.title = f"GerdQuest admin · {stage_look(self.stage).badge}"
        for name in [*STAGE_LOOKS, "other"]:
            self.screen.remove_class(f"stage-{name}")
        self.screen.add_class(f"stage-{self.stage if self.stage in STAGE_LOOKS else 'other'}")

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
        if self.creators is not None:
            self.load_creators()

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
        self.stage = next_stage(self.stage)
        self.apply_stage_look()
        self.feedback = None
        self.creators = None
        self.published = None
        self.confirm = None
        self.load()
        active = self.query_one("#tabs", TabbedContent).active
        if active == "feedback":
            self.load_feedback()
        if active == "creators":
            self.load_creators()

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
        if event.pane.id == "creators" and self.creators is None and not self.file:
            self.load_creators()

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
        full = full_month_line(c)
        if full:
            lines.append(full)
        if budget and budget.get("limit"):
            share = min(1.0, mtd / budget["limit"])
            lines.append(f"Budget {bar(share, 30)} {money(mtd)} of {money(budget['limit'])}  [dim](alerts at $1, $5, $10)[/dim]")
        self.query_one("#cost-summary", Static).update("\n".join(lines))
        spend = [d["amount"] for d in c.get("daily", [])]
        self.query_one("#cost-trend-label", Static).update(trend_label("Spend per day (this month and last)", spend, "$"))
        self.query_one("#cost-spark", Sparkline).data = spend or [0]

        t = self.query_one("#t-services", DataTable)
        header, rows = cost_table(c)
        t.clear(columns=True)
        t.add_columns(*header)
        for row in rows:
            t.add_row(*row)

        untagged_only = c.get("stageColumns") == ["untagged"]
        self.query_one("#cost-note", Static).update(
            f"Account-wide (dev and prod share one AWS account), split by each resource's stage tag. "
            + ("[b]Everything is untagged:[/b] activate the stage cost allocation tag in Billing; AWS splits only costs from then on. " if untagged_only else "Untagged: shared costs that can't carry a stage (Route 53 zones, Cost Explorer) and costs from before the tag was active. ")
            + f"Fetched {ago(c.get('fetchedAt', ''))}; AWS updates costs a few times a day. f fetches now (Cost Explorer bills about $0.02 a fetch)."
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

    def render_feedback(self, note: str = "", keep_row: int = 0) -> None:
        f = self.feedback or {}
        messages: list[dict[str, Any]] = f.get("messages", [])
        shown = feedback_rows(messages, self.kind, self.hide_completed)
        counts = {k: sum(1 for m in messages if m.get("kind") == k) for k in KIND_LABEL}
        reach = sum(1 for m in messages if m.get("email") and m.get("contactOk"))
        lines = [
            f"[b]{len(messages)}[/b] message{'s' if len(messages) != 1 else ''} · {f.get('stage', self.stage)} · last {f.get('days', min(self.days, FEEDBACK_MAX_DAYS))} days · "
            + " · ".join(f"{KIND_LABEL[k]} {n}" for k, n in counts.items())
            + f" · {reach} OK to reach out · "
            + " · ".join(f"{label} {sum(1 for m in messages if (m.get('status') or 'new') == key)}" for key, label in STATUS_LABEL.items()),
            f"[dim]Showing: {self.kind} (k to change), completed {'hidden' if self.hide_completed else 'shown'} (h) · w viewed · m completed · u new · never share messages or emails outside the project[/dim]",
        ]
        if f.get("capped"):
            lines.append(f"[b]Daily limit reached[/b] on {', '.join(f['capped'])}: later messages those days were refused (possible flood).")
        if note:
            lines.append(note)
        self.query_one("#feedback-summary", Static).update("\n".join(lines))
        # Every message in the window, whatever kind or status is shown below.
        per = per_day([m.get("at", "") for m in messages], f.get("days", min(self.days, FEEDBACK_MAX_DAYS)), utc_today())
        self.query_one("#feedback-trend-label", Static).update(trend_label("Messages per day", per))
        self.query_one("#feedback-spark", Sparkline).data = per or [0]

        t = self.query_one("#t-feedback", DataTable)
        t.clear()
        self.feedback_shown = shown
        for m in shown:
            first = m.get("message", "").splitlines()[0] if m.get("message") else ""
            t.add_row(m.get("at", "")[:16].replace("T", " "), KIND_LABEL.get(m.get("kind", ""), m.get("kind", "")), status_label(m), m.get("version", ""), reply_label(m), first[:80] + ("…" if len(first) > 80 or "\n" in m.get("message", "") else ""))
        if not shown:
            t.add_row("(no feedback in this window)", "", "", "", "", "")
        row = min(keep_row, max(len(shown) - 1, 0))
        if shown and row:
            t.move_cursor(row=row)
        self.show_feedback_detail(row)
        if self.query_one("#tabs", TabbedContent).active == "feedback":
            t.focus()  # arrow keys move through messages straight away

    def show_feedback_detail(self, row: int) -> None:
        shown = getattr(self, "feedback_shown", [])
        detail = self.query_one("#feedback-detail", Static)
        if not shown or row >= len(shown):
            detail.update("")
            return
        m = shown[row]
        detail.update(f"[b]{KIND_LABEL.get(m.get('kind', ''), m.get('kind', ''))}[/b] · {status_label(m)} · {m.get('at', '')} · v{m.get('version', '')} · {reply_label(m)}\n\n{m.get('message', '')}")

    def action_toggle_completed(self) -> None:
        if self.query_one("#tabs", TabbedContent).active != "feedback" or self.feedback is None:
            return
        self.hide_completed = not self.hide_completed
        self.render_feedback()

    def action_mark(self, status: str) -> None:
        if self.file or self.query_one("#tabs", TabbedContent).active != "feedback":
            return
        shown = getattr(self, "feedback_shown", [])
        row = self.query_one("#t-feedback", DataTable).cursor_row
        if not shown or row >= len(shown) or not shown[row].get("pk"):
            return
        m = shown[row]
        if (m.get("status") or "new") == status:
            return
        self.mark_feedback(m, status, row)

    @work(exclusive=True, group="feedback")
    async def mark_feedback(self, m: dict[str, Any], status: str, row: int) -> None:
        try:
            out = await run_json("feedback:mark", mark_args(m, self.stage, status), self.profile, "r")
        except RuntimeError as e:
            self.render_feedback(f"[b]That didn’t work:[/b] {e}", row)
            return
        # Only this message changed: update it here rather than reading the whole table again.
        if status == "new":
            m.pop("status", None)
            m.pop("statusAt", None)
        else:
            m["status"] = status
            m["statusAt"] = out.get("statusAt")
        self.render_feedback(f"Marked {STATUS_LABEL[status].lower()} on {self.stage}.", row)

    def on_data_table_row_highlighted(self, event: DataTable.RowHighlighted) -> None:
        if event.data_table.id == "t-feedback":
            self.show_feedback_detail(event.cursor_row)
        if event.data_table.id == "t-creators":
            self.show_creator_detail(event.cursor_row)

    # ---------- creators (per stage; the studio's Cognito groups) ----------

    @work(exclusive=True, group="creators")
    async def load_creators(self, note: str = "") -> None:
        pane = self.query_one("#creators")
        pane.loading = True
        try:
            self.creators, self.published = await asyncio.gather(fetch_creators(self.stage, self.profile), published_or_note(self.stage, self.profile))
        except RuntimeError as e:
            self.query_one("#creators-summary", Static).update(f"[b]Couldn’t load studio access[/b]\n{e}")
        else:
            self.render_creators(note)
        finally:
            pane.loading = False

    def render_creators(self, note: str = "") -> None:
        users: list[dict[str, Any]] = (self.creators or {}).get("users", [])
        self.creators_shown = users
        admins = sum(1 for u in users if u.get("owner"))
        editors = sum(1 for u in users if u.get("editor"))
        lines = [
            f"[b]{len(users)}[/b] with studio access on {self.stage} · {admins} admin{'s' if admins != 1 else ''} · {editors} live editor{'s' if editors != 1 else ''} · {sum(u.get('submitted', 0) for u in users)} draft(s) waiting for review",
            "[dim]a add · c creator on/off · e live editor on/off · o admin on/off · x remove all access · changes apply at their next sign-in · Tab to the tables below · click a header to sort[/dim]",
        ]
        missing = (self.creators or {}).get("missingGroups", [])
        if missing:
            names = {"creators": "Creator", "editors": "Live editor", "owners": "Admin"}
            lines.append(f"[b]Not on {self.stage} yet:[/b] {', '.join(names.get(g, g) for g in missing)} (its backend deploy hasn't run)")
        if note:
            lines.append(note)
        self.query_one("#creators-summary", Static).update("\n".join(lines))
        t = self.query_one("#t-creators", DataTable)
        keep = t.cursor_row
        t.clear()
        tick = lambda on: "✓" if on else ""  # noqa: E731
        for u in users:
            last = (u.get("lastSaved") or "")[:16].replace("T", " ") or "—"
            t.add_row(u.get("email", ""), tick(u.get("creator")), tick(u.get("editor")), tick(u.get("owner")), u.get("drafts", 0), u.get("submitted", 0), u.get("approved", 0), last, "active" if u.get("enabled", True) else "disabled", key=u.get("email", ""))
        if not users:
            t.add_row("(nobody yet: press a to invite someone)", "", "", "", "", "", "", "", "")
        if 0 < keep < len(users):
            t.move_cursor(row=keep)  # stay on the person just changed
        self.show_creator_detail(t.cursor_row)
        self.fill_studio_tables()
        # Keep focus on whichever studio table it's in (a second press must land on the same one).
        if self.query_one("#tabs", TabbedContent).active == "creators" and not (isinstance(self.focused, DataTable) and self.focused.id in ("t-live", "t-ready", "t-published")):
            t.focus()

    def row_item(self, table_id: str, items: list[dict[str, Any]], field: str, row: int | None = None) -> dict[str, Any] | None:
        """The item behind a table row (by its key, so it still matches after sorting)."""
        t = self.query_one(f"#{table_id}", DataTable)
        row = t.cursor_row if row is None else row
        if not (0 <= row < t.row_count):
            return None
        key = t.coordinate_to_cell_key((row, 0)).row_key.value
        return next((x for x in items if x.get(field) == key), None)

    def fill_studio_tables(self) -> None:
        c = self.creators or {}
        short = lambda iso: (iso or "")[:16].replace("T", " ") or "—"  # noqa: E731
        t = self.query_one("#t-live", DataTable)
        t.clear()
        for l in c.get("live", []):
            t.add_row(l["campaignId"], l["title"], l["status"], l["saves"], l["problems"] or "—", short(l["updated"]), key=l["campaignId"])
        if not c.get("live"):
            t.add_row("(none: npm run studio:seed puts them here)", "", "", "", "", "")
        t = self.query_one("#t-ready", DataTable)
        t.clear()
        for r in c.get("ready", []):
            t.add_row(r["title"], r["owner"], "free only" if r["freeOnly"] else "free or paid", short(r["updated"]), r["draftId"], key=r["draftId"])
        if not c.get("ready"):
            t.add_row("(nothing approved and waiting)", "", "", "", "")
        published = (self.published or {}).get("published", [])
        t = self.query_one("#t-published", DataTable)
        t.clear()
        for p in published:
            state = f"archived {p['archived'][:10]}" if p.get("archived") else "offered"
            t.add_row(p["campaignId"], p["title"], "free" if p["free"] else "paid", p["version"], short(p["updated"]), state, key=p["campaignId"])
        if not published:
            err = (self.published or {}).get("error")
            t.add_row(f"(couldn’t load: {err.splitlines()[-1]})" if err else f"(nothing published on {self.stage})", "", "", "", "", "")
        self.query_one("#published-label", Static).update(f"[b]Published on {self.stage}[/b] · v archive (no longer offered; players who have it keep it) or restore")
        for tid, (col, rev) in self.sorted_by.items():
            try:
                self.query_one(f"#{tid}", DataTable).sort(col, reverse=rev)
            except Exception:  # a column that no longer exists
                pass

    def on_data_table_header_selected(self, event: DataTable.HeaderSelected) -> None:
        """Sort a table by the clicked column; clicking it again reverses."""
        tid = event.data_table.id or ""
        col, rev = self.sorted_by.get(tid, (None, True))
        rev = not rev if col == event.column_key else False
        self.sorted_by[tid] = (event.column_key, rev)
        event.data_table.sort(event.column_key, key=lambda v: (str(v).lower() if not isinstance(v, (int, float)) else v), reverse=rev)

    def show_creator_detail(self, row: int) -> None:
        detail = self.query_one("#creator-detail", Static)
        u = self.row_item("t-creators", self.creators_shown, "email", row)
        if u is None:
            detail.update("")
            return
        titles = u.get("titles", [])
        detail.update(
            f"[b]{u.get('email', '')}[/b] · {roles_label(u)} · account {'active' if u.get('enabled', True) else 'disabled'}\n"
            f"Drafts: {', '.join(titles) if titles else '(none)'}"
        )

    def highlighted_creator(self) -> dict[str, Any] | None:
        return self.row_item("t-creators", self.creators_shown, "email")

    def action_add_creator(self) -> None:
        if self.file:
            return
        self.query_one("#tabs", TabbedContent).active = "creators"
        box = self.query_one("#creator-add", Input)
        box.add_class("shown")
        box.value = ""
        box.focus()

    def on_input_submitted(self, event: Input.Submitted) -> None:
        if event.input.id != "creator-add":
            return
        email = event.value.strip()
        event.input.remove_class("shown")
        self.query_one("#t-creators", DataTable).focus()
        if "@" in email:
            self.apply_access(email, [("creators", False)], f"Added {email} as a creator on {self.stage}.")

    def on_key(self, event: Any) -> None:
        box = self.query_one("#creator-add", Input)
        if event.key == "escape" and box.has_class("shown"):
            box.remove_class("shown")
            self.query_one("#t-creators", DataTable).focus()

    def action_access(self, key: str) -> None:
        if self.file or self.query_one("#tabs", TabbedContent).active != "creators":
            return
        u = self.highlighted_creator()
        if not u:
            return
        changes = access_changes(u, key)
        if not changes:
            return
        email = u.get("email", "")
        what = {"c": "creator level", "e": "live editor level", "o": "admin level", "x": "studio access"}[key]
        now = time.monotonic()
        confirmed = self.confirm is not None and self.confirm[:2] == (key, email) and now - self.confirm[2] <= CONFIRM_SECONDS
        if self.stage == "prod" and not confirmed:
            # Prod changes real people's access: the same key again, on the same person, soon after, confirms.
            self.confirm = (key, email, now)
            verb = "remove all" if key == "x" else ("take away the" if changes[0][1] else "give the")
            self.render_creators(f"[b]Prod:[/b] within {CONFIRM_SECONDS} seconds, press {key} again to {verb} {what} {'from' if changes[0][1] or key == 'x' else 'to'} {email}.")
            return
        self.confirm = None
        self.apply_access(email, changes, f"Changed {what} for {email} on {self.stage}.")

    @work(exclusive=True, group="creators")
    async def apply_access(self, email: str, changes: list[tuple[str, bool]], done: str) -> None:
        pane = self.query_one("#creators")
        pane.loading = True
        try:
            for group, remove in changes:
                await change_access(self.stage, email, group, remove, self.profile)
            self.creators = await fetch_creators(self.stage, self.profile)
        except RuntimeError as e:
            self.render_creators(f"[b]That didn’t work:[/b] {e}")
        else:
            self.render_creators(done)
        finally:
            pane.loading = False

    def second_press(self, key: str, target: str, ask: str) -> bool:
        """True on the confirming press; on the first, says what a second press within the time will do."""
        now = time.monotonic()
        if self.confirm is not None and self.confirm[:2] == (key, target) and now - self.confirm[2] <= CONFIRM_SECONDS:
            self.confirm = None
            return True
        self.confirm = (key, target, now)
        self.render_creators(f"[b]{ask}[/b] Press {key} again within {CONFIRM_SECONDS} seconds.")
        return False

    def action_publish(self, to: str) -> None:
        if self.file or self.query_one("#tabs", TabbedContent).active != "creators" or self.focused is not self.query_one("#t-ready", DataTable):
            return
        d = self.row_item("t-ready", (self.creators or {}).get("ready", []), "draftId")
        if not d:
            return
        key = "P" if to == "prod" else "p"
        # Publishing to prod puts it in front of players: always the second press. On dev, only when the draft is on prod.
        if (to == "prod" or self.stage == "prod") and not self.second_press(key, d["draftId"], f"Publish “{d['title']}” from {self.stage} to {to}?"):
            return
        self.run_studio_change("studio:publish", publish_args(d, self.stage, to), f"Published “{d['title']}” to {to}.")

    def action_archive(self) -> None:
        if self.file or self.query_one("#tabs", TabbedContent).active != "creators" or self.focused is not self.query_one("#t-published", DataTable):
            return
        p = self.row_item("t-published", (self.published or {}).get("published", []), "campaignId")
        if not p:
            return
        verb = "Restore" if p.get("archived") else "Archive"
        if self.stage == "prod" and not self.second_press("v", p["campaignId"], f"Prod: {verb.lower()} “{p['title']}”?"):
            return
        self.run_studio_change("pack:archive", archive_args(p, self.stage), f"{verb}d “{p['title']}” on {self.stage}.")

    @work(exclusive=True, group="creators")
    async def run_studio_change(self, script: str, args: list[str], done: str) -> None:
        pane = self.query_one("#creators")
        pane.loading = True
        try:
            await run_json(script, args, self.profile, "r")
            self.creators, self.published = await asyncio.gather(fetch_creators(self.stage, self.profile), published_or_note(self.stage, self.profile))
        except RuntimeError as e:
            self.render_creators(f"[b]That didn’t work:[/b] {e}")
        else:
            self.render_creators(done)
        finally:
            pane.loading = False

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
        for tab, key, title in (("daily", "active", "Active players per day"), ("campaigns", "started", "Campaigns started per day")):
            data = [d[key] for d in daily]
            self.query_one(f"#{tab}-trend-label", Static).update(trend_label(title, data))
            self.query_one(f"#{tab}-spark", Sparkline).data = data or [0]

        t = self.query_one("#t-daily", DataTable)
        t.clear()
        for d in reversed(daily):  # newest first
            t.add_row(d["date"], d["active"], d["started"], d["finished"], d["pages"], d["signedIn"])

        t = self.query_one("#t-campaigns", DataTable)
        t.clear()
        for c in r.get("campaigns", []):
            stars = c.get("stars")
            rating = "—" if stars is None else f"{stars:.1f}★ ({c.get('ratings', 0)})"
            t.add_row(c["campaign"], c["started"], c["finished"], c.get("pages", 0), pct(c["finished"], c["started"]), rating)
        if not r.get("campaigns"):
            t.add_row("(no campaigns played yet)", "", "", "", "", "")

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
    p = argparse.ArgumentParser(description="GerdQuest admin in the terminal: analytics, costs, feedback and studio access.")
    p.add_argument("--stage", choices=STAGES, default=STAGES[0])
    p.add_argument("--days", type=int, default=14, help="days to show, 1-400 (default 14)")
    p.add_argument("--profile", help="AWS profile (default $AWS_PROFILE or gerdquest-dev)")
    p.add_argument("--file", type=Path, help="show a saved `npm run analytics -- --json` report instead of fetching")
    a = p.parse_args()
    AnalyticsApp(stage=a.stage, days=max(1, min(400, a.days)), profile=a.profile, file=a.file).run()


if __name__ == "__main__":
    main()
