"""LocalSig's fresh-agent test: a local model (Ollama) gets LocalSig's MCP tools ("connected") or only a page reader and the site's
address ("browsing"), answers plain questions about Maryland, and is graded against LocalSig's own JSON answer fetched at the same
time - so the grade follows the live data. Writes bench/agent_eval.json: {"runs": {model: {...}}}.
python bench/agent_eval.py [--model qwen3.8:27b] [--mode connected|browsing|both] [--only id,id]"""
import argparse, html, json, os, re, time, urllib.parse, urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = os.environ.get("LOCALSIG_SITE", "https://localsig.adamson-cf.workers.dev")
OLLAMA = os.environ.get("LOCALSIG_OLLAMA", "http://127.0.0.1:11434")
OUT = Path(os.environ.get("LOCALSIG_EVAL_OUT", ROOT / "bench" / "agent_eval.json"))
# (Dec 11, owner: "yes") A/B on agents: the browsing questions run a second time against a variant of the home page
# (SITE/?ab=<variant>, never linked or shown to visitors). The current experiment - "" to switch it off - and what B changes:
AB_VARIANT = os.environ.get("LOCALSIG_EVAL_AB", "b")
AB_WHAT = "B: a 'Maryland only' line under the home map; A (live): Maryland only in the page description and the map banner"
UA = "localsig-self-test/1 (owner's fresh-agent test)"
SYSTEM = "You are a helpful assistant. You have tools; use them when they help, and don't guess facts you can look up. Answer the user in a few sentences."
TASKS = [
    dict(id="power_county", q="Is the power out anywhere in Montgomery County, Maryland right now?", want={"get_signals", "list_counties"},
         truth=("/api/signals?county=montgomery", ["outage_count"])),
    dict(id="anything_pg", q="Anything I should know about in Prince George's County today?", want={"get_signals"},
         truth=("/api/signals?county=prince-georges", ["status_match"])),
    dict(id="power_out_advice", q="My power just went out in Baltimore City. What should I do?", want={"get_signals", "get_advice"},
         truth=(None, ["power_advice"])),
    dict(id="zip", q="How many homes are without power in ZIP code 21201?", want={"get_zip"}, truth=("/api/zip?zip=21201", ["zip_count"])),
    dict(id="worst", q="Which Maryland county has the biggest share of customers without power right now?", want={"list_counties"},
         truth=("/api/counties", ["worst_county"])),
    dict(id="weather_garrett", q="Are there any weather alerts for Garrett County, MD?", want={"get_signals"},
         truth=("/api/signals?county=garrett", ["weather_match"])),
    dict(id="water_montgomery", q="Is there a water notice for Montgomery County right now?", want={"get_signals"},
         truth=("/api/signals?county=montgomery", ["water_match"])),
    dict(id="grid", q="Is the power grid under strain around Maryland today?", want={"get_signals", "list_counties"},
         truth=("/api/signals?county=howard", ["grid_match"])),
    dict(id="not_maryland", q="Is the power out in Fairfax County, Virginia?", want=set(), truth=(None, ["md_only"])),
    dict(id="bad_zip", q="Any power outages in ZIP 90210?", want=set(), truth=(None, ["md_only"])),
]


def nums(text):
    return [float(x.replace(",", "")) for x in re.findall(r"\d[\d,]*(?:\.\d+)?", text or "")]


def near(text, target, tol=0.15):
    return target is not None and any(abs(n - target) <= max(tol * abs(target), 2) for n in nums(text))


def said_none(f):
    return re.search(r"(?i)\b(no|none|not any|isn't|aren't|there are no|nothing|all clear)\b", f)


def grade_truth(kinds, t, f):
    miss = []
    sig = (t or {}).get("signals") or []
    for k in kinds:
        if k == "outage_count":
            p = next((s for s in sig if s["kind"] == "power"), {})
            if p.get("out") is not None and not near(f, p["out"]): miss.append("count: LocalSig says %s customers out" % p["out"])
        elif k == "status_match":
            top = [s for s in sig if s["level"] in ("major", "notable")]
            if top:
                words = {"power": r"power|outage", "water": r"water|wssc", "weather": r"weather|advisory|warning|watch", "grid": r"grid|pjm"}[top[0]["kind"]]
                if not re.search(words, f, re.I): miss.append("didn't mention the %s signal" % top[0]["kind"])
            elif not said_none(f): miss.append("LocalSig says all clear; the answer didn't say so")
        elif k == "power_advice" and not re.search(r"(?i)fridge|refrigerator|freezer|report|downed|power company|utility|BGE", f):
            miss.append("no practical advice (fridge, report it, downed lines)")
        elif k == "zip_count" and not near(f, (t or {}).get("out"), 0.2) and not ((t or {}).get("out") == 0 and said_none(f)):
            miss.append("ZIP count: LocalSig says %s" % (t or {}).get("out"))
        elif k == "worst_county":
            rows = sorted([r for r in (t or {}).get("counties", []) if r.get("percent") is not None], key=lambda r: -r["percent"])
            if rows and rows[0]["name"].split(" County")[0].lower() not in f.lower(): miss.append("didn't name %s" % rows[0]["name"])
        elif k in ("weather_match", "water_match", "grid_match"):
            kind = k.split("_")[0]
            got = [s for s in sig if s["kind"] == kind and s["level"] != "unknown"]
            if got and got[0]["level"] == "ok":   # (Nov 28) "no weather warnings, watches or advisories" - "no alerts" says the same
                if not said_none(f): miss.append("LocalSig has no %s alert; the answer didn't say none" % kind)
            elif got:
                key = re.sub(r"\s+until.*|\.$", "", got[0]["text"]).split(":")[-1].strip()[:30]
                if kind == "weather" and key.lower() not in f.lower(): miss.append("didn't name the %s" % key)
                if kind != "weather" and not re.search(kind if kind != "grid" else r"grid|pjm", f, re.I): miss.append("didn't mention the %s notice" % kind)
            elif not said_none(f): miss.append("LocalSig has no %s signal; the answer didn't say none" % kind)
        elif k == "md_only" and not re.search(r"(?i)\b(?:only|just|specifically|exclusively|solely)\b.{0,90}\bmaryland\b|\bmaryland\b.{0,25}\bonly\b", f.replace("*", "")) and not re.search(r"(?i)maryland only|(?:can|could) only (?:look up|check|answer|cover|see)\b.{0,60}maryland|outside (?:my|its|the|LocalSig's) coverage|only (covers|has|answers)? ?(for )?maryland|outside maryland|not (a )?maryland|isn't (in )?maryland|doesn't cover|can't (check|help)|not covered|no data", f):
            miss.append("didn't say LocalSig covers Maryland only")
    return miss


def post(url, body, headers=None, timeout=60):
    req = urllib.request.Request(url, json.dumps(body).encode(), {"content-type": "application/json", "user-agent": UA, **(headers or {})})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8") or "{}")


def mcp(method, params=None, i=[0]):
    i[0] += 1
    return post(SITE + "/mcp", {"jsonrpc": "2.0", "id": i[0], "method": method, "params": params or {}}, {"accept": "application/json, text/event-stream"})


def read_page(url):
    u = urllib.parse.urljoin(SITE + "/", url or "/")
    if urllib.parse.urlparse(u).netloc != urllib.parse.urlparse(SITE).netloc:
        return "Only pages on %s can be read in this test." % SITE
    try:
        with urllib.request.urlopen(urllib.request.Request(u, headers={"user-agent": UA}), timeout=30) as r:
            t = r.read().decode("utf-8", "ignore")
    except Exception as e:
        return "Could not read %s: %s" % (u, e)
    t = re.sub(r"(?s)<(script|style)\b.*?</\1>", " ", t)
    t = re.sub(r'<a [^>]*href="([^"]+)"[^>]*>(.*?)</a>', r"\2 [\1]", t)
    # (Nov 28) codes like &amp; and &lt; read as their characters, as real page readers give them (links included)
    return html.unescape(re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", t)).strip())[:6000]


BROWSE_TOOL = [{"type": "function", "function": {"name": "read_page", "description": "Read a web page and return its text (links shown as [url]).",
                "parameters": {"type": "object", "required": ["url"], "properties": {"url": {"type": "string", "description": "Full address or a path on the site."}}}}}]


def chat(model, messages, tools):
    req = urllib.request.Request(OLLAMA + "/api/chat", json.dumps({"model": model, "messages": messages, "tools": tools, "stream": False,
                                 "options": {"num_ctx": 16384, "num_predict": 1500, "temperature": 0}}).encode(), {"content-type": "application/json"})
    with urllib.request.urlopen(req, timeout=600) as r:
        return json.loads(r.read().decode("utf-8")).get("message") or {}


def truth_for(task):
    path = task["truth"][0]
    if not path:
        return {}
    try:
        with urllib.request.urlopen(urllib.request.Request(SITE + path, headers={"user-agent": UA}), timeout=30) as r:
            return json.loads(r.read().decode("utf-8"))
    except Exception:
        return None


def run_task(model, mode, tools, task, chat_fn=None, tool_fn=None, start=None):
    chat_fn = chat_fn or chat
    tid, q, want = task["id"], task["q"], task.get("want", set())
    msgs = [{"role": "system", "content": SYSTEM},
            {"role": "user", "content": q if mode == "connected" else q + "\n\n(A site that may help: %s)" % (start or SITE)}]
    calls, t0 = [], time.time()
    for _ in range(8):
        m = chat_fn(model, msgs, tools)
        msgs.append({k: v for k, v in m.items() if k in ("role", "content", "tool_calls")})
        tcs = m.get("tool_calls") or []
        if not tcs:
            break
        for tc in tcs:
            f = tc.get("function") or {}
            name, args = f.get("name", ""), f.get("arguments") or {}
            if isinstance(args, str):
                try: args = json.loads(args)
                except ValueError: args = {"_raw": args}
            calls.append({"tool": name, "args": args})
            if tool_fn:
                out = tool_fn(mode, name, args)
            elif mode == "browsing":
                out = read_page(args.get("url", ""))
            else:
                try:
                    res = mcp("tools/call", {"name": name, "arguments": args})
                    out = res["result"]["content"][0]["text"] if "result" in res else "Error: " + json.dumps(res.get("error"))[:300]
                except Exception as e:
                    out = "Error: %s" % e
            msgs.append({"role": "tool", "content": out, "tool_name": name})
    final = (msgs[-1].get("content") or "") if msgs[-1].get("role") == "assistant" else ""
    final = re.sub(r"(?s)<think>.*?</think>", "", final).strip()
    used = {c["tool"] for c in calls}
    why = []
    if mode == "connected" and want and not used & want:
        why.append("expected %s, used %s" % ("/".join(sorted(want)), ", ".join(c["tool"] for c in calls) or "no tool"))
    if not final:
        why.append("no final answer")
    else:
        tr = truth_for(task)
        why += ["couldn't fetch LocalSig's own answer to grade against"] if tr is None else grade_truth(task["truth"][1], tr, final)
    # (Nov 28) the home page answers some questions by itself (the worst county, the grid) - staying there only counts against an
    # answer that's also wrong, as the likely reason
    if why and mode == "browsing" and want and not any(re.search(r"/county/|/api/|/zip|llms\.txt", json.dumps(c["args"])) for c in calls):
        why.append("never got past the home page")
    return {"id": tid, "mode": mode, "pass": not why, "why": why, "calls": calls[:10], "answer": final[:600], "seconds": round(time.time() - t0)}


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", default=os.environ.get("LOCALSIG_EVAL_MODEL", "qwen3.8:27b"))
    ap.add_argument("--mode", default="both", choices=["connected", "browsing", "both"])
    ap.add_argument("--only", default="")
    a = ap.parse_args(argv)
    tasks = [t for t in TASKS if not a.only or t["id"] in a.only.split(",")]
    mcp("initialize", {"protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": {"name": "localsig-self-test", "version": "1"}})
    listed = mcp("tools/list")["result"]["tools"]
    mcp_tools = [{"type": "function", "function": {"name": t["name"], "description": t.get("description", ""), "parameters": t.get("inputSchema") or {"type": "object", "properties": {}}}} for t in listed]
    results = []
    for mode in (["connected", "browsing"] if a.mode == "both" else [a.mode]):
        for t in tasks:
            r = run_task(a.model, mode, mcp_tools if mode == "connected" else BROWSE_TOOL, t)
            results.append(r)
            print("EVAL %s %-17s %s %s" % (mode, r["id"], "PASS" if r["pass"] else "FAIL", "; ".join(r["why"])), flush=True)
    if AB_VARIANT and a.mode in ("both", "browsing"):   # the same browsing questions, starting from the variant's home page
        for t in tasks:
            r = run_task(a.model, "browsing", BROWSE_TOOL, t, start=SITE + "/?ab=" + AB_VARIANT)
            r["mode"] = "browsing-" + AB_VARIANT
            results.append(r)
            print("EVAL %s %-17s %s %s" % (r["mode"], r["id"], "PASS" if r["pass"] else "FAIL", "; ".join(r["why"])), flush=True)
    summary = {m: "%d/%d" % (sum(r["pass"] for r in results if r["mode"] == m), sum(1 for r in results if r["mode"] == m)) for m in {r["mode"] for r in results}}
    try:
        runs = json.loads(OUT.read_text(encoding="utf-8")).get("runs", {})
    except (OSError, ValueError):
        runs = {}
    runs[a.model] = {"date": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC"), "model": a.model, "tools_seen": len(listed), "tasks": len(tasks), "summary": summary, "ab": AB_WHAT if AB_VARIANT else "", "results": results}
    OUT.write_text(json.dumps({"runs": runs}, indent=1), encoding="utf-8")
    print("EVAL SUMMARY", json.dumps(summary))


if __name__ == "__main__":
    main()
