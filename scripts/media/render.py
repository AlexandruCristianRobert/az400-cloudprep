"""Render the study diagrams as 720p H.264 with synchronized narration."""
import json
import math
import subprocess
import sys
import wave
from functools import cache

from narrate import WORK, OUT, FFMPEG, LESSONS, np
from PIL import Image, ImageDraw, ImageFont

W, H = 1280, 720
WHITE, MUTED, LINE, BLOCK = "#f4f7ff", "#adbadc", "#405179", "#1a2a4d"
SKY, LILAC, GREEN, GOLD, PINK = "#79d7ff", "#b3a5ff", "#6ae7c3", "#ffcd86", "#ff98ae"
COLORS = [SKY, LILAC, GREEN, GOLD, PINK, "#b2e68a", "#b3c5ff", "#ffae91"]
TOPICS = ["DevOps metrics", "Source control", "Azure Pipelines", "Identity", "Log Analytics",
          "Pipeline artifacts", "App Service", "Infrastructure as code"]
THEMES = ["1.2", "2.1", "3.4", "4.2", "5.2", "3.1", "3.6", "3.7"]


@cache
def typeface(px, style):
    family = {"bold": "segoeuib", "medium": "seguisb", "code": "CascadiaMono", "regular": "segoeui"}[style]
    return ImageFont.truetype(f"C:/Windows/Fonts/{family}.ttf", px)


@cache
def background(idx):
    y, x = np.ogrid[:H, :W]
    glow = np.exp(-((x - 1150) ** 2 + (y - 30) ** 2) / 390000)
    dark = np.array([14, 23, 48])
    tint = np.array([int(COLORS[idx][k:k+2], 16) for k in (1, 3, 5)])
    base = dark + glow[..., None] * tint * 0.125
    canvas = Image.fromarray(base.astype("uint8"))
    draw = ImageDraw.Draw(canvas, "RGBA")
    for x in range(72, W-66, 32):
        for y in range(215, H-153, 32):
            draw.ellipse((x-1, y-1, x+1, y+1), fill=(164, 183, 255, 24))
    return canvas


class Diagram:
    def __init__(self, lesson, scene, cue, progress=1.0, poster=False):
        idx = THEMES.index(lesson["theme"])
        self.image = background(idx).copy()
        self.draw = ImageDraw.Draw(self.image, "RGBA")
        self.ink = COLORS[idx]
        self.s = scene
        self.c = cue
        self.p = progress
        self.poster = poster
        self.text(72, 58, "AZ-400", 24, self.ink, "bold")
        self.text(184, 58, " / ", 24, MUTED)
        self.text(228, 58, TOPICS[idx], 24, WHITE)
        if not poster:
            for step in range(6):
                x = 915 + step * 50
                self.box(x, 54, x+40, 62, self.ink if step <= scene else LINE, 4)
        self.text(72, 138, lesson["title"] if poster else lesson["scenes"][scene][0],
                  62 if poster else 54, WHITE, "bold", maxwidth=1132)
        self.line([(72, 194), (1208, 194)], LINE, 2)
        [self.metrics, self.policies, self.jobs, self.identity, self.requests,
         self.artifacts, self.slots, self.what_if][idx]()

    def text(self, x, y, string, size=28, color=WHITE, style="medium", align="l", maxwidth=1200):
        face = typeface(size, style)
        while self.draw.textlength(string, font=face) > maxwidth:
            size -= 1
            face = typeface(size, style)
        assert size >= 20, string
        self.draw.text((x, y), string, font=face, anchor=align+"m", fill=color)

    def box(self, x1, y1, x2, y2, fill, r=16, edge=None, w=2):
        self.draw.rounded_rectangle((x1, y1, x2, y2), r, fill=fill, outline=edge, width=w)

    def line(self, pts, fill, w=4):
        self.draw.line(pts, fill=fill, width=w, joint="curve")

    def dot(self, x, y, color, r=9):
        self.draw.ellipse((x-r, y-r, x+r, y+r), fill=color)

    def node(self, x, y, color, r=12):
        self.dot(x, y, color, r)
        self.dot(x, y, "#101b39", r-5)

    def arrow(self, x1, x2, y, color):
        self.line([(x1, y), (x2-4, y)], color, 4)
        self.line([(x2-15, y-12), (x2, y), (x2-15, y+12)], color, 4)

    def note(self, label, color=WHITE, y=552):
        self.text(W//2, y, label, 33, color, "medium", "m", maxwidth=1100)

    def code(self, lines, highlight, width=1136, size=32, step=48):
        height = len(lines) * step + 30
        top = 367 - height / 2
        self.box(72, top, 72+width, top+height, "#0b132c", 18, LINE)
        for i, line in enumerate(lines):
            y = top + 15 + i*step + step/2
            active = i in highlight
            if active:
                self.box(84, y-step/2, 60+width, y+step/2, BLOCK, 6)
            self.text(110, y, str(i+1), 22, MUTED, "code", "m")
            self.text(150, y, line, size, self.ink if active else WHITE, "code", maxwidth=width-94)

    def metrics(self):
        s, c, p = self.s, self.c, self.p
        last = 6 if s >= 4 else 4
        xs = [int(140 + n * 1000 / last) for n in range(last + 1)]
        for i, x in enumerate(xs):
            self.line([(x, 280), (x, 472)], LINE, 2)
            self.text(x, 244, ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][i],
                      28, WHITE, "medium", "m")
        self.line([(140, 306), (1140, 306)], LINE, 6)
        tags = {0: "Created", 2: "In progress", 4: "Closed", 5: "Reopened", 6: "Closed"}
        for i, x in enumerate(xs):
            if i in tags:
                self.node(x, 306, WHITE)
                self.text(x, 345, tags[i], 24, MUTED, "medium", "m")
        def span(a, b, y, label, color, length=1):
            x1, x2 = xs[a], xs[a] + round((xs[b] - xs[a])*length)
            self.box(x1-3, y-23, x2+3, y+23, color, 9)
            if length > .88:
                self.text((x1+x2)//2, y-1, label, 26, "#0f1934", "bold", "m")
        if s == 0:
            span(0, 2, 419, "In the queue", LILAC, p if c == 0 else 1)
            if c > 0:
                span(2, 4, 419, "In progress", GREEN, p if c == 1 else 1)
            if c >= 2:
                self.note("Every marker is at 9 a.m.")
        elif s == 3:
            span(0, 2, 420, "2 days waiting", GOLD, p if c == 0 else 1)
            span(2, 4, 420, "2 days in cycle", GREEN)
            self.note(["4 days  −  2 days  =  2 days", "Queue delay before work starts",
                       "Check for an intake bottleneck", "Build speed affects only part of the wait"][c])
        elif s == 4:
            span(2, 6, 425, "Which metric?", GOLD, p if c == 0 else 1)
            self.note("Lead time or cycle time?" if c else "Same bug, second close")
        else:
            if s != 5 or c > 0:
                span(0, last, 404, f"Lead time   /   {last} days", SKY,
                     p if (s, c) in [(1, 0), (5, 1)] else 1)
            if s >= 2:
                span(2, last, 467, f"Cycle time   /   {last-2} days", GREEN, p if c == 0 else 1)
            if s == 1:
                self.note(["Start at creation", "Stop at completion", "Friday 9 a.m.  −  Monday 9 a.m."][c])
            if s == 2:
                self.note(["Start at first activity", "Friday 9 a.m.  −  Wednesday 9 a.m.", "Review time counts too"][c])
            if s == 5:
                self.note(["Include the reopened interval", "Creation to final close",
                           "Lead time widget", "Cycle time widget"][c], SKY if c == 2 else GREEN)

    def policies(self):
        s, c, p = self.s, self.c, self.p
        if s <= 1:
            self.text(78, 291, "main", 33, WHITE, "code")
            self.text(78, 425, "feature", 33, LILAC, "code")
            self.line([(264, 292), (1125, 292)], SKY, 6)
            self.line([(308, 292), (444, 427), (838, 427)], LILAC, 6)
            for x, y, col in [(308, 292, SKY), (586, 292, SKY), (444, 427, LILAC),
                              (586, 427, LILAC), (730, 427, LILAC)]:
                self.node(x, y, col, 17)
            for i in range(10):
                y = 425 - 12*i
                self.line([(838+i*12, y), (844+i*12, y-6)], LILAC, 4)
            self.node(971, 292, GOLD, 21)
            self.text(992, 418, "Pull request", 26, LILAC)
            for x, word in [(644, "Review"), (800, "Tests")]:
                self.box(x, 263, x+125, 321, BLOCK, 12, GOLD)
                self.text(x+63, 291, word, 25, GOLD, "bold", "m")
            if s == 0:
                self.note(["Target branch    /    main", "2 approvals   +   a passing build",
                           "What should happen on a new push?"][c])
            else:
                self.note(["Repos   ›   Branches   ›   main   ›   Branch policies",
                           "One target policy for incoming changes", "Audit permissions to bypass policies"][c], LILAC)
            return
        if s in (2, 3):
            rows = [
                [("Minimum reviewers", "2"), ("Count the author's vote", "Off"),
                 ("New commits", "Reset all reviewer votes")],
                [("Build validation", "Test pipeline"), ("Trigger", "Automatic"),
                 ("Policy requirement", "Required")],
            ][s-2]
            hot = min(c, 2) if s == 2 else (0 if c == 0 else 2)
            for i, (label, setting) in enumerate(rows):
                y = 267 + i*89
                color = LILAC if i == hot else WHITE
                self.box(111, y-37, 1169, y+37, BLOCK, 13, LILAC if i == hot else LINE)
                self.text(145, y, label, 29, WHITE)
                self.text(1135, y, setting, 31, color, "bold", "r")
            self.note((["Two people must approve", "Exclude self-approval", "Invalidate old votes",
                        "A single fresh vote would fall short"] if s == 2 else [
                        "Select the validation pipeline", "Run on updates and block failures",
                        "Optional builds can fail without blocking"])[c], LILAC)
            return
        reset = (s == 4 and c > 0) or (s == 5 and c == 0)
        for i, label in enumerate(["Reviewer 1", "Reviewer 2", "Test build"]):
            x = 246 + 394*i
            waiting = reset and i < 2
            col = GOLD if waiting else GREEN
            self.text(x, 259, label, 32, WHITE, "medium", "m")
            self.node(x, 365, col, 51)
            if waiting:
                self.line([(x, 335), (x, 365), (x+24, 380)], col, 6)
            else:
                self.line([(x-26, 365), (x-7, 384), (x+26, 344)], col, 7)
            self.text(x, 459, "Vote reset" if waiting else ("Passed" if i == 2 else "Approved"), 29, col,
                      "bold", "m")
        self.note((["Revision 1", "Revision 2", "Can the author merge now?"] if s == 4 else [
                   "Blocked until both votes are renewed", "The updated code has two new approvals",
                   "Review count and review freshness", "Build validation must be required"])[c])

    def jobs(self):
        s, c, p = self.s, self.c, self.p
        if s in (0, 1, 5):
            ending = s == 5
            ready = not ending or c == 3
            col = GREEN if ready else GOLD
            for y, label in [(293, "Build"), (446, "Lint")]:
                self.box(145, y-52, 460, y+52, BLOCK, 20, GREEN, 3)
                self.text(302, y, label, 39, GREEN, "bold", "m")
                self.line([(460, y), (584, y), (660, 369)], SKY, 4)
                if s == 1 and c == 1:
                    self.dot(460 + 124*p, y, GREEN, 10)
            self.arrow(660, 819, 369, SKY)
            self.node(660, 369, SKY)
            self.box(833, 317, 1135, 421, BLOCK, 20, col, 3)
            self.text(984, 369, "Publish", 39, col, "bold", "m")
            if ending:
                self.text(984, 463, ["", "Run or skip?", "Skipped", "Run"][c], 28, col, "bold", "m")
            self.note({0: ["One stage, three jobs", "Build and Lint can run together",
                           "Require both jobs to pass on main"],
                       1: ["Jobs can run in parallel", "Two independent jobs", "Check available agents and capacity"],
                       5: ["Both pass on a feature branch", "What happens next?", "Branch test fails",
                           "Both pass on main"]}[s][c], WHITE if s != 5 else col)
            return
        lines = ["- job: Publish", "  dependsOn: [Build, Lint]"]
        if s == 2:
            self.code(lines, [1], step=66, size=38)
            self.note(["List both job names", "Publish waits for both jobs", "Default condition    /    succeeded()"][c], GREEN)
        else:
            expression = "eq(variables['Build.SourceBranch'], 'refs/heads/main')"
            if s == 3:
                self.code(lines + ["  condition: >-", "    " + expression], [2,3], step=56, size=30)
                self.note(["Check the full ref", "This overrides the default condition",
                           "Risk    /    Publish may run after failure"][c], GOLD)
            else:
                self.code(lines + ["  condition: >-", "    and(succeeded(),", "        " + expression + ")"],
                          [[3], [3,4], [1,2]][c], size=30)
                self.note(["Restore the success check", "Success   +   main", "Order   +   eligibility"][c], GREEN)

    def identity(self):
        s, c = self.s, self.c
        if s in (0, 3, 5):
            labels = ["GitHub Actions", "Entra ID", "Azure"]
            steps = ["Workflow", "Trust", "Resource"]
            if s == 3:
                steps = ["ID token", "Exchange", "Access token"]
            if s == 5:
                steps = ["Job identity", "Principal", "Role assignment"]
            focus = {0: [0,1,1], 3: [0,0,1,2], 5: [0,2,2,3]}[s][c]
            for i, label in enumerate(labels):
                x = 225 + i * 415
                col = GOLD if i == focus or focus == 3 else SKY
                self.text(x, 267, label, 32, WHITE, "bold", "m")
                self.box(x-148, 322, x+148, 421, BLOCK, 20, col, 3)
                self.text(x, 370, steps[i], 32, col, "medium", "m", maxwidth=260)
                if i < 2:
                    self.arrow(x+158, x+254, 372, col)
                    if focus == i or focus == i+1:
                        self.dot(x+158 + 89*self.p, 372, col, 8)
            self.note({0: ["GitHub Actions deploys to Azure", "The stored credential expired",
                           "How can the job sign in securely?"],
                       3: ["permissions    /    id-token: write", "Signed identity token",
                           "azure/login exchanges the token", "Client ID   +   tenant ID   +   subscription ID"],
                       5: ["Authenticate the workflow", "Azure RBAC controls resource access",
                           "Required actions at a narrow scope", "Trust   /   Token exchange   /   Access"]}[s][c], GOLD)
            return
        if s == 4:
            self.text(123, 292, "Sign-in", 38, WHITE, "bold")
            self.text(1146, 292, "Succeeded", 38, GREEN, "bold", "r")
            self.line([(123, 361), (1146, 361)], LINE, 2)
            self.text(123, 427, "Update web app", 38, WHITE, "bold")
            self.text(1146, 427, "Forbidden", 38, PINK, "bold", "r")
            self.note(["Where should you investigate?", "More GitHub permissions?"][c], GOLD)
            return
        if s == 1:
            pairs = [("Issuer", "https://token.actions.githubusercontent.com"),
                     ("Audience", "api://AzureADTokenExchange"),
                     ("Subject", "repo:octo@123/site@456:environment:production")]
            note = ["OpenID Connect", "App registration   +   service principal",
                    "Federated identity credential", "Match all three values"][c]
        else:
            pairs = [("Repository", "octo/site"), ("Job environment", "production"),
                     ("Deployment rule", "Allow only main")]
            note = ["Match the actual subject format", "Scope the subject to production", "Match the environment name",
                    "Restrict deployment branches"][c]
        for i, (key, value) in enumerate(pairs):
            y = 273 + 88*i
            focus = i == c or c == 3 if s == 1 else c == i+1 or c == 0
            self.box(75, y-37, 1205, y+37, BLOCK, 14, GOLD if focus else LINE)
            self.text(109, y, key, 29, WHITE)
            self.text(1177, y, value, 30, GOLD, "code", "r", maxwidth=812)
        self.note(note, GOLD)

    def requests(self):
        s, c = self.s, self.c
        if s in (0,4):
            points = [3, 4, 2, 4, 3, 5, 4, 2, 6, 16, 13, 9]
            coords = [(147+89*i, 488-v*15) for i, v in enumerate(points)]
            for value in [0,5,10,15]:
                y = 488 - value*15
                self.line([(127, y), (1150, y)], LINE, 2)
                self.text(106, y, str(value), 22, MUTED, "medium", "r")
            for i in [0,3,6,9,11]:
                time = ["09:30","09:45","10:00","10:15","10:25"][[0,3,6,9,11].index(i)]
                self.text(coords[i][0], 517, time, 22, WHITE, "medium", "m")
            self.text(147, 226, "Failed requests per 5 min", 25, MUTED)
            self.line([(948, 225), (948, 488)], GOLD, 3)
            self.text(920, 231, "Release", 26, GOLD, "bold", "r")
            n = math.floor(self.p*11) + 1 if c == 0 else 12
            self.line(coords[:n], PINK, 6)
            for x, y in coords[:n]:
                self.dot(x, y, PINK, 9)
            self.note((["Deployment at 10:15", "Find the spike", "Workspace   /   Logs"] if s == 0 else [
                       "| render timechart", "Start investigating at 10:15", "Timing alone cannot establish cause"])[c], WHITE, 570)
            return
        if s == 5:
            self.text(640, 263, "Failure rate", 38, PINK, "bold", "m")
            self.text(640, 348, "Failed requests", 38, WHITE, "medium", "m")
            self.line([(350, 396), (930, 396)], PINK, 5)
            self.text(640, 443, "All requests", 38, WHITE, "medium", "m")
            self.note(["Did the failure rate increase?", "Check the change in traffic",
                       "Keep both successes and failures", "Compare within the same five minutes"][c])
            return
        lines = ["AppRequests", "| where TimeGenerated > ago(1h)", "| where Success == false",
                 "| summarize Failures = sum(ItemCount)", "    by bin(TimeGenerated, 5m)"]
        if s == 1:
            self.code(lines[:2], [0] if c == 0 else [1], size=37, step=66)
            self.note(["Incoming requests", "Keep only the last hour", "Request start time"][c], PINK)
        if s == 2:
            self.code(lines[:3], [2], size=37, step=62)
            self.note(["Filter failures", "One row per stored record", "Next, group by time"][c], PINK)
        if s == 3:
            self.code(lines, [4] if c < 2 else [3], size=34, step=48)
            self.note(["Group by five-minute intervals", "10:17   →   10:15", "Weight sampled records",
                       "count() would count rows"][c], PINK)

    def artifacts(self):
        s, c = self.s, self.c
        if s in (0, 5):
            for i, (start, label, end, color) in enumerate([
                    ("Build", "Artifact", "Release", SKY),
                    ("Run 1", "Cache", "Run 2", self.ink)]):
                y = 290 + 155 * i
                self.text(230, y, start, 37, WHITE, "bold", "m")
                self.text(1050, y, end, 37, WHITE, "bold", "m")
                self.arrow(360, 486, y, color)
                self.arrow(794, 920, y, color)
                self.box(500, y-48, 780, y+48, BLOCK, 14, color, 3)
                self.text(640, y, label, 36, color, "bold", "m")
                if (s, c) in ([(0, 1), (5, 1)] if i == 0 else [(0, 0), (5, 2)]):
                    self.dot(360+119*self.p, y, color, 9)
            self.note((["8 minutes fetching packages", "Release needs the tested build",
                        "A handoff within one run   /   Reuse between runs"] if s == 0 else [
                        "What if the files disappear?", "Exact output required", "Faster repeat work",
                        "Compare time saved with transfer time"])[c], self.ink)
        if s == 1:
            self.code(["# Build job", "- publish: dist", "  artifact: site",
                       "# Dependent release job", "- download: current", "  artifact: site"],
                      [[0], [1,2], [4,5], [2,5]][c], 1136, 32, 42)
            self.note(["Build and test once", "Publish the tested directory", "Download from this run",
                       "Fail the release if the artifact is missing"][c], SKY)
        if s in (2, 3):
            self.code(["- task: Cache@2", "  inputs:", "    path: $(npm_config_cache)",
                       """    key: 'npm | "$(Agent.OS)" | package-lock.json'""", "- script: npm ci"],
                      [[4], [2], [0,2]][c] if s == 2 else [3], size=31)
            self.note((["Reuse downloaded packages", "npm_config_cache = $(Pipeline.Workspace)/.npm",
                        "Restore before install"] if s == 2 else [
                        "Package manager   +   OS   +   lock file", "The key uses a hash of the file",
                        "New lock file contents   →   new key"])[c], self.ink)
        if s == 4:
            for i, (label, col) in enumerate([("Cache miss", GOLD), ("npm ci", SKY), ("Build", GREEN)]):
                x = 225 + i * 415
                self.box(x-148, 322, x+148, 421, BLOCK, 20, col, 3)
                self.text(x, 370, label, 35, col, "medium", "m")
                if i < 2:
                    self.arrow(x+158, x+254, 372, col)
            self.note(["Stop or continue?", "Fetch missing packages", "npm ci removes node_modules",
                       "Cache package downloads instead"][c])

    def slots(self):
        s, c, p = self.s, self.c, self.p
        swap = 0
        if (s, c) == (3, 3):
            swap = p
        if s == 4 or (s == 5 and c == 0):
            swap = 1
        if s == 5 and c == 1:
            swap = 1-p
        self.text(82, 258, "Slot", 25, MUTED)
        self.text(566, 258, "Code", 25, MUTED, "medium", "m")
        self.text(1145, 258, "Connection", 25, MUTED, "medium", "r")
        for i, label in enumerate(["Production", "Staging"]):
            y = 335 + 122*i
            self.text(82, y, label, 36, WHITE, "bold")
            self.line([(302, y), (430, y)], LINE, 4)
            self.line([(702, y), (915, y)], LINE, 4)
            warm = s == 3 and c in (1, 2)
            self.text(1145, y, "Live DB" if i == 0 or warm else "Test DB", 34, self.ink, "bold", "r")
        for i, col in enumerate([GREEN, LILAC]):
            y = 335 + 122 * (swap if i == 0 else 1-swap)
            x = 566 + (158 if i == 0 else -158)*math.sin(swap*math.pi)
            self.box(x-136, y-41, x+136, y+41, BLOCK, 18, col, 3)
            empty = i == 1 and s == 1 and c < 2
            self.text(x, y, "Empty" if empty else f"Version {i+1}", 35, col, "bold", "m")
        self.note([
            ["Customers use version 1", "Test version 2 first", "Keep a route back to version 1"],
            ["Create a separate slot", "Two hostnames", "Test the staging address", "Staging traffic set to 0%"],
            ["Review app settings", "Separate connection strings", "Mark as a deployment slot setting",
             "Check the proposed swap"],
            ["Source    staging      /      Target    production", "Warm up with target settings",
             "Production stays online", "Switch routing"],
            ["Errors are climbing", "Where is version 1?"],
            ["Staging holds the previous version", "Swap back if compatible", "Version 1 serves customers",
             "Plan separately for database changes"]
        ][s][c], self.ink)

    def what_if(self):
        s, c = self.s, self.c
        if s in (0, 5):
            for i, (label, color) in enumerate([("Bicep", self.ink), ("Preview", SKY), ("Deploy", GREEN)]):
                x = 225 + i*415
                self.box(x-148, 307, x+148, 411, BLOCK, 20, color, 3)
                self.text(x, 358, label, 37, color, "bold", "m")
                self.text(x, 459, ["Template", "Live comparison", "Apply changes"][i], 26, MUTED, "medium", "m")
                if i < 2:
                    self.arrow(x+158, x+254, 359, color)
            self.note((["Pull request   /   main.bicep", "Compare against Azure", "Compilation alone is local"]
                       if s == 0 else ["Check the deployment identity", "Read diagnostics",
                                      "Look for skipped resources", "Authorize before applying changes"])[c], self.ink)
        if s == 1:
            cont = " " + chr(92)
            self.code(["az deployment group what-if"+cont, "  --resource-group rg-shop"+cont,
                       "  --template-file main.bicep"+cont, "  --parameters prod.parameters.json"],
                      [[0], [1,2], [3], [0]][c], size=36)
            self.note(["Resource group scope", "Target and template", "Match production parameters",
                       "Preview only"][c], self.ink)
        if s == 2:
            for i, (label, resource, col) in enumerate([
                    ("+   Create", "Storage account", GREEN), ("~   Modify", "Virtual network", GOLD)]):
                y = 298 + i*128
                self.box(122, y-47, 1158, y+47, BLOCK, 14, col if min(c,1) == i else LINE)
                self.text(157, y, label, 34, col, "bold")
                self.text(1107, y, resource, 34, WHITE, "medium", "r")
            self.note(["Expected addition", "Unexpected modification", "Stop and investigate",
                       "Compare current and proposed values"][c], self.ink)
        if s == 3:
            self.text(107, 268, "Azure CLI 2.76.0+", 28, MUTED)
            for i, (key, value) in enumerate([("Provider", "Check write access"),
                                              ("ProviderNoRbac", "Check read access")]):
                y = 345+95*i
                self.text(107, y, key, 38, self.ink if i == min(c,1) else WHITE, "code")
                self.text(1168, y, value, 34, WHITE, "medium", "r")
            self.note(["Default validation", "Read-only review", "--validation-level ProviderNoRbac",
                       "Provider preflight checks still run"][c], self.ink)
        if s == 4:
            self.text(640, 310, "Read-only preview passed", 52, GREEN, "bold", "m")
            self.text(640, 424, "Can the release identity write?" if c == 0 else "Write access still unverified",
                      45, WHITE, "medium", "m")
            self.note("ProviderNoRbac", self.ink)


def stills(lesson):
    name = lesson["id"]
    poster = Diagram(lesson, 0, 2, poster=True)
    poster.image.save(OUT / f"{name}.jpg", quality=91, optimize=True, subsampling=0)
    for i, (_, cues) in enumerate(lesson["scenes"]):
        for j in range(len(cues)):
            image = Diagram(lesson, i, j).image
            image.thumbnail((560, 315))
            yield image


def preview():
    for lesson in LESSONS:
        images = list(stills(lesson))
        sheet = Image.new("RGB", (560*3, 315*math.ceil(len(images)/3)))
        for k, image in enumerate(images):
            sheet.paste(image, ((k % 3)*560, (k//3)*315))
        sheet.save(WORK / f"{lesson['id']}-preview.jpg", quality=85)


def render(lesson):
    name = lesson["id"]
    times = json.loads((WORK / f"{name}.json").read_text())
    with wave.open(str(WORK / f"{name}.wav"), "rb") as wav:
        duration = wav.getnframes() / wav.getframerate()
    # Render only what changes. The concat demuxer holds each keyframe for
    # the exact cue interval before the next animation starts.
    frames = []
    previous = None
    for t, i, j in times:
        new = Diagram(lesson, i, j).image
        animate = (name in ("lead-cycle", "federation", "artifacts")
                   or (name == "slots" and (i,j) in [(3,3), (5,1)])
                   or (name == "failed-requests" and j == 0)
                   or (name == "jobs" and i == 1 and j == 1))
        for tick in range(7):
            u = 1 - (1 - tick / 6) ** 2
            current = Diagram(lesson, i, j, u).image if animate and tick < 6 else new
            if previous and tick < 3:
                current = Image.blend(previous, current, (tick+1) / 4)
            elif tick < 6 and not animate and tick != 0:
                continue
            path = f"{name}-{i}-{j}-{tick}.png"
            current.save(WORK / path, compress_level=1)
            frames.append((t+tick*0.08, path))
        previous = new
    lines = []
    for (start, path), (end, _) in zip(frames, frames[1:] + [(duration, None)]):
        lines.append(f"file '{path}'\nduration {end-start:.6f}")
    lines.append(f"file '{frames[-1][1]}'")
    (WORK / f"{name}.txt").write_text("\n".join(lines))
    subprocess.run([FFMPEG, "-hide_banner", "-loglevel", "error", "-y",
                    "-f", "concat", "-i", WORK / f"{name}.txt", "-i", WORK / f"{name}.wav",
                    "-vf", "fps=25/2,format=yuv420p", "-c:v", "libx264", "-threads", "4",
                    "-preset", "veryfast", "-crf", "19", "-c:a", "aac", "-b:a", "80k",
                    "-movflags", "+faststart", "-shortest", OUT / f"{name}.mp4"], check=True)
    print(f"Rendered {name} ({duration:.1f} s)", flush=True)


if __name__ == "__main__":
    if "preview" in sys.argv:
        preview()
    else:
        for lesson in LESSONS:
            if len(sys.argv) == 1 or lesson["id"] in sys.argv:
                list(stills(lesson))
                render(lesson)
