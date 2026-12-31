#!/usr/bin/env python3
"""
Flag suspicious links that a pull request adds. Prints them, never opens them.

Compares HEAD with a base commit and checks every link that is new, in any
file: known malware or phishing domain, program or archive download, link
shortener, address that hides its real host. A flagged link is not proof of
harm: look at it before merging.

Usage:
  python3 scripts/check_links.py origin/main

Exit code 0 = nothing flagged, 1 = look at the printed links (or the domain
list could not be loaded).
"""
import ipaddress
import json
import re
import subprocess
import sys
import urllib.request
from urllib.parse import parse_qsl, unquote, urlsplit

CATALOGUE = "data/raw/catalogue.jsonl"
LINK_FIELDS = ("source_url", "official_website")
# CI regenerates these from the catalogue and fails on any difference.
GENERATED = ("data/catalogue_merged.csv", "src/data/catalogue.json")
# Malware, phishing and scam domains, updated daily. Listed domains include their subdomains.
THREAT_LIST = "https://raw.githubusercontent.com/hagezi/dns-blocklists/main/wildcard/tif-onlydomains.txt"
MIN_THREATS = 100_000  # fewer lines mean a broken download
# Official websites the list names by mistake. Only that exact list entry is ignored.
TRUSTED = {"baringa.com"}

LINK = re.compile(r"(?:[a-z][a-z0-9+.-]*://|(?:javascript|vbscript):)[^\s\"'<>`\\]+", re.I)
SHORTENERS = {"bit.ly", "buff.ly", "cutt.ly", "goo.gl", "is.gd", "lnkd.in", "ow.ly", "rb.gy", "rebrand.ly",
              "shorturl.at", "t.co", "t.ly", "tiny.cc", "tinyurl.com"}
PROGRAM = re.compile(r"\.(apk|appimage|bat|cmd|deb|dll|dmg|docm|exe|hta|iso|jar|js|lnk|msi|pkg|pptm|ps1|rpm|scr|sh|vbs|xlsm)$", re.I)
ARCHIVE = re.compile(r"\.(7z|bz2|gz|rar|tar|tgz|xz|zip)$", re.I)


def git(*args):
    return subprocess.run(["git", *args], check=True, capture_output=True).stdout.decode("utf-8", "replace")


def links(text):
    """Links in a text, also when JSON escapes hide them (https:\\/\\/, \\u0068ttps://)."""
    text = re.sub(r"\\u([0-9a-fA-F]{4})", lambda m: chr(int(m[1], 16)), text).replace("\\/", "/")
    found = set()
    for link in LINK.findall(text):
        link = link.rstrip(".,;:!?*]}")
        while link.endswith(")") and link.count(")") > link.count("("):
            link = link[:-1].rstrip(".,;:")
        if not link.endswith("://"):
            found.add(link)
    return found


def row_links(line):
    """Links of a catalogue row, plus its link fields whatever they contain."""
    try:
        row = json.loads(line)
    except json.JSONDecodeError:  # validate_dataset.py reports it
        return links(line)
    fields = {str(row[f]).strip() for f in LINK_FIELDS if row.get(f)} if isinstance(row, dict) else set()
    return links(line) | fields


def new_links(base):
    """{link: file} for links in added lines that the base neither has in the catalogue nor in a removed line."""
    # --text and --no-ext-diff: a .gitattributes entry in the pull request must not hide a file.
    diff = git("-c", "core.quotePath=false", "diff", "--text", "--no-ext-diff", "--no-textconv", "--no-renames", "--no-color",
               "--src-prefix=a/", "--dst-prefix=b/", "-U0", base, "HEAD", "--", ".", *(f":(exclude){f}" for f in GENERATED))
    added, removed, path, header = {}, set(), "", False
    for line in diff.split("\n"):
        if line.startswith("diff --git "):
            path, header = line.split(" b/", 1)[-1], True
        elif line.startswith("@@"):
            header = False
        elif not header and line[:1] in ("+", "-"):
            found = row_links(line[1:]) if path == CATALOGUE else links(line[1:])
            if line[0] == "-":
                removed |= found
            else:
                for link in found:
                    added.setdefault(link, path)
    if not added:
        return {}
    known = set().union(removed, *map(row_links, git("show", f"{base}:{CATALOGUE}").split("\n")))
    return {link: path for link, path in added.items() if link not in known}


def host_of(link):
    try:
        return (urlsplit(link).hostname or "").rstrip(".").lower()
    except ValueError:
        return ""


def is_ip(host):
    """Also the short forms browsers accept: 2130706433, 0x7f.1."""
    try:
        ipaddress.ip_address(host)
        return True
    except ValueError:
        return re.fullmatch(r"(0x[0-9a-f]*|\d+)(\.(0x[0-9a-f]*|\d+))*", host) is not None


def problems(link, path=""):
    """What is suspicious about the link itself."""
    host = host_of(link)
    if not re.match(r"https?://", link, re.I) or not host:
        return ["not a web address"]
    parts, found = urlsplit(link), []
    if path == "package-lock.json" and parts.path.endswith(".tgz"):
        return [] if host == "registry.npmjs.org" and parts.scheme == "https" else ["package from outside the npm registry"]
    if "@" in parts.netloc:
        found.append("text before @ can pose as the real site")
    if not host.isascii() or "xn--" in host:
        found.append("special characters in the domain can imitate another site")
    if is_ip(host):
        found.append("IP address instead of a domain")
    if host.removeprefix("www.") in SHORTENERS:
        found.append("link shortener hides the target")
    names = [unquote(parts.path), *(value for _, value in parse_qsl(parts.query))]
    if any(PROGRAM.search(n) for n in names):
        found.append("program or script download")
    if any(ARCHIVE.search(n) for n in names):
        found.append("archive download")
    return found


def with_parents(host):
    labels = host.split(".")
    return {".".join(labels[i:]) for i in range(len(labels) - 1)}


def threats_among(domains):
    """The given domains that are on the threat list."""
    hits, lines = set(), 0
    with urllib.request.urlopen(THREAT_LIST, timeout=60) as response:
        for raw in response:
            domain = raw.decode("utf-8", "replace").strip().lower()
            if domain and not domain.startswith("#"):
                lines += 1
                if domain in domains:
                    hits.add(domain)
    if lines < MIN_THREATS:
        raise OSError(f"only {lines} entries")
    return hits


def report(message):
    """One line per finding, as an annotation in GitHub Actions. Links are made unclickable."""
    message = re.sub(r"[\x00-\x1f\x7f]", " ", message).replace("%", "%25")
    print("::error title=Check before merging::" + re.sub("http", "hxxp", message, flags=re.I))


def main():
    if len(sys.argv) != 2:
        print(__doc__)
        return 2
    new = new_links(sys.argv[1])
    print(f"{len(new)} new link(s)")
    if not new:
        return 0
    flagged = {link: problems(link, path) for link, path in new.items()}
    failed = False
    try:
        threats = threats_among(set().union(*(with_parents(host_of(link)) for link in new)))
        for link in new:
            if with_parents(host_of(link)) & threats - TRUSTED:
                flagged[link].append("domain is on a malware/phishing list")
    except OSError as error:
        failed = True
        report(f"The malware/phishing list could not be loaded ({error}): run this check again.")
    for link, why in sorted(flagged.items()):
        if why:
            failed = True
            report(f"{'; '.join(why)}: {link} (in {new[link]})")
    if not failed:
        print("Nothing suspicious.")
    return int(failed)


if __name__ == "__main__":
    raise SystemExit(main())
