#!/usr/bin/env python3
"""
Fetch a single day's personal GitHub activity (commits pushed, PRs authored,
and releases published) via the `gh` CLI and print a concise markdown summary
grouped by repository.

Usage:
    python3 gh-day-activity.py [YYYY-MM-DD] [--tz America/New_York]
"""
from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

PR_REF_RE = re.compile(r"\(#(\d+)\)\s*$")


def run_gh(args: list[str]) -> str:
    proc = subprocess.run(
        ["gh", *args],
        capture_output=True,
        text=True,
    )
    if proc.returncode != 0:
        msg = proc.stderr.strip() or proc.stdout.strip() or f"exit code {proc.returncode}"
        raise RuntimeError(f"gh {' '.join(args)} failed: {msg}")
    return proc.stdout


def gh_json(args: list[str]):
    out = run_gh(args)
    return json.loads(out) if out.strip() else []


def parse_iso_utc(ts: str | None) -> datetime | None:
    if not ts:
        return None
    return datetime.fromisoformat(ts.replace("Z", "+00:00")).astimezone(timezone.utc)


def resolve_window(date_str: str | None, tz_name: str | None) -> tuple[str, str, datetime, datetime]:
    if tz_name:
        tz = ZoneInfo(tz_name)
        tz_label = tz_name
    else:
        local_now = datetime.now().astimezone()
        tz = local_now.tzinfo or timezone.utc
        tz_label = local_now.tzname() or "local"

    if date_str:
        target = datetime.strptime(date_str, "%Y-%m-%d").replace(tzinfo=tz)
    else:
        now = datetime.now(tz)
        target = now.replace(hour=0, minute=0, second=0, microsecond=0)

    start_utc = target.astimezone(timezone.utc)
    end_utc = (target + timedelta(days=1)).astimezone(timezone.utc)
    return target.strftime("%Y-%m-%d"), tz_label, start_utc, end_utc


def in_window(ts: datetime | None, start_utc: datetime, end_utc: datetime) -> bool:
    return ts is not None and start_utc <= ts < end_utc


def first_line(text: str | None) -> str:
    if not text:
        return ""
    return text.strip().splitlines()[0].strip()


def fetch_push_commits(repo: str, payload: dict) -> list[tuple[str, str]]:
    """Return list of (sha, subject) for a PushEvent, falling back to compare API."""
    commits = payload.get("commits") or []
    if commits:
        return [
            (c.get("sha", ""), first_line(c.get("message")))
            for c in commits
            if c.get("sha")
        ]

    before = payload.get("before", "")
    head = payload.get("head", "")
    if not head:
        return []

    try:
        if before and set(before) != {"0"}:
            data = gh_json(["api", f"repos/{repo}/compare/{before}...{head}"])
            return [
                (c.get("sha", ""), first_line((c.get("commit") or {}).get("message")))
                for c in (data.get("commits") or [])
                if c.get("sha")
            ]
        data = gh_json(["api", f"repos/{repo}/commits/{head}"])
        sha = data.get("sha", head)
        msg = first_line((data.get("commit") or {}).get("message"))
        return [(sha, msg)] if msg else []
    except RuntimeError:
        return []


def collect_events(
    login: str,
    start_utc: datetime,
    end_utc: datetime,
    repos: dict,
    seen_shas: set[str],
) -> None:
    """Scan up to 300 recent user events (covers private repos and feature branches)."""
    for page in range(1, 4):
        try:
            events = gh_json(["api", f"users/{login}/events?per_page=100&page={page}"])
        except RuntimeError:
            break
        if not events:
            break

        older_than_window = False
        for ev in events:
            created = parse_iso_utc(ev.get("created_at"))
            if created is None:
                continue
            if created >= end_utc:
                continue
            if created < start_utc:
                older_than_window = True
                break

            ev_type = ev.get("type")
            repo = (ev.get("repo") or {}).get("name", "unknown")
            payload = ev.get("payload") or {}

            if ev_type == "PushEvent":
                ref = payload.get("ref", "")
                branch = ref.removeprefix("refs/heads/") or ref or "unknown"
                for sha, subject in fetch_push_commits(repo, payload):
                    if sha and sha in seen_shas:
                        continue
                    if sha:
                        seen_shas.add(sha)
                    if subject:
                        repos[repo]["pushes"][branch].append((sha[:7], subject))

            elif ev_type == "PullRequestEvent":
                action = payload.get("action", "")
                pr = payload.get("pull_request") or {}
                pr_author = (pr.get("user") or {}).get("login")
                if pr_author and pr_author.lower() != login.lower():
                    continue
                if action not in {"opened", "reopened", "closed"}:
                    continue
                number = pr.get("number")
                if not number:
                    continue
                state = "merged" if (action == "closed" and pr.get("merged")) else action
                url = pr.get("html_url") or f"https://github.com/{repo}/pull/{number}"
                repos[repo]["prs"][number] = {
                    "number": number,
                    "title": pr.get("title", ""),
                    "state": state,
                    "url": url,
                }

            elif ev_type == "ReleaseEvent":
                if payload.get("action") == "published":
                    rel = payload.get("release") or {}
                    tag = rel.get("tag_name") or rel.get("name") or ""
                    url = rel.get("html_url") or ""
                    if tag:
                        repos[repo]["releases"].append((tag, url))

        if older_than_window or len(events) < 100:
            break


def collect_prs_search(
    login: str,
    start_utc: datetime,
    end_utc: datetime,
    repos: dict,
) -> None:
    """Backstop via PR search for authored PRs created/updated/closed in the window."""
    utc_range = f"{start_utc.strftime('%Y-%m-%d')}..{end_utc.strftime('%Y-%m-%d')}"
    try:
        items = gh_json([
            "search", "prs",
            "--author", login,
            "--updated", utc_range,
            "--limit", "100",
            "--json", "repository,number,title,state,url,createdAt,updatedAt,closedAt",
        ])
    except RuntimeError:
        return

    for pr in items:
        created = parse_iso_utc(pr.get("createdAt"))
        updated = parse_iso_utc(pr.get("updatedAt"))
        closed = parse_iso_utc(pr.get("closedAt"))
        if not any(in_window(t, start_utc, end_utc) for t in (created, updated, closed)):
            continue

        repo = (pr.get("repository") or {}).get("nameWithOwner", "unknown")
        number = pr.get("number")
        if not number:
            continue

        if number in repos[repo]["prs"]:
            existing = repos[repo]["prs"][number]
            if not existing["title"] and pr.get("title"):
                existing["title"] = pr["title"]
            if not existing["url"] and pr.get("url"):
                existing["url"] = pr["url"]
            continue

        raw_state = (pr.get("state") or "").lower()
        if raw_state == "merged":
            state = "merged"
        elif in_window(created, start_utc, end_utc):
            state = "opened"
        elif raw_state == "closed":
            state = "closed"
        else:
            state = "updated"

        repos[repo]["prs"][number] = {
            "number": number,
            "title": pr.get("title", ""),
            "state": state,
            "url": pr.get("url") or f"https://github.com/{repo}/pull/{number}",
        }


def collect_commits_search(
    login: str,
    start_utc: datetime,
    end_utc: datetime,
    repos: dict,
    seen_shas: set[str],
) -> None:
    """Backstop via commit search for dates outside the 300-event window."""
    utc_range = f"{start_utc.strftime('%Y-%m-%d')}..{end_utc.strftime('%Y-%m-%d')}"
    try:
        items = gh_json([
            "search", "commits",
            "--author", login,
            "--author-date", utc_range,
            "--limit", "100",
            "--json", "repository,sha,commit",
        ])
    except RuntimeError:
        return

    for item in items:
        sha = item.get("sha", "")
        if not sha or sha in seen_shas:
            continue
        commit_obj = item.get("commit") or {}
        author_ts = parse_iso_utc((commit_obj.get("author") or {}).get("date"))
        committer_ts = parse_iso_utc((commit_obj.get("committer") or {}).get("date"))
        if not (in_window(author_ts, start_utc, end_utc) or in_window(committer_ts, start_utc, end_utc)):
            continue
        seen_shas.add(sha)
        repo = (item.get("repository") or {}).get("fullName", "unknown")
        subject = first_line(commit_obj.get("message"))
        if subject:
            repos[repo]["pushes"]["default"].append((sha[:7], subject))


def format_markdown(date_str: str, tz_label: str, login: str, repos: dict) -> str:
    lines = [f"# GitHub Activity — {date_str} ({tz_label}) — @{login}", ""]

    active_repos = [
        name for name, data in sorted(repos.items())
        if data["prs"] or data["pushes"] or data["releases"]
    ]
    if not active_repos:
        lines.append("_No authored commits, PRs, or releases found for this date._")
        return "\n".join(lines)

    for repo in active_repos:
        data = repos[repo]
        lines.append(f"## {repo}")

        for number in sorted(data["prs"]):
            pr = data["prs"][number]
            link = f"[#{number}]({pr['url']})" if pr["url"] else f"#{number}"
            lines.append(f"- **PR {link}** ({pr['state']}): {pr['title']}")

        for tag, url in data["releases"]:
            label = f"[{tag}]({url})" if url else tag
            lines.append(f"- **Release** {label}")

        pr_numbers = set(data["prs"].keys())
        standalone_commits: list[str] = []
        for branch, commits in sorted(data["pushes"].items()):
            for _short_sha, subject in commits:
                m = PR_REF_RE.search(subject)
                if m and int(m.group(1)) in pr_numbers:
                    continue
                standalone_commits.append(subject)

        if standalone_commits:
            lines.append("- **Other commits (no PR listed above)**:")
            for subject in standalone_commits:
                lines.append(f"  - {subject}")

        lines.append("")

    return "\n".join(lines).rstrip() + "\n"


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Summarize your own GitHub commits, PRs, and releases for a single day."
    )
    parser.add_argument(
        "date",
        nargs="?",
        help="Target date in YYYY-MM-DD (defaults to today in local timezone).",
    )
    parser.add_argument(
        "--tz",
        help="IANA timezone name (e.g. America/New_York). Defaults to system local timezone.",
    )
    args = parser.parse_args()

    try:
        date_str, tz_label, start_utc, end_utc = resolve_window(args.date, args.tz)
    except Exception as exc:
        print(f"Error parsing date/timezone: {exc}", file=sys.stderr)
        return 1

    try:
        login = run_gh(["api", "user", "--jq", ".login"]).strip()
    except RuntimeError as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1

    repos = defaultdict(lambda: {"prs": {}, "pushes": defaultdict(list), "releases": []})
    seen_shas: set[str] = set()

    collect_events(login, start_utc, end_utc, repos, seen_shas)
    collect_prs_search(login, start_utc, end_utc, repos)
    collect_commits_search(login, start_utc, end_utc, repos, seen_shas)

    print(format_markdown(date_str, tz_label, login, repos), end="")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
