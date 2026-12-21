import json
import os
import sys
from collections import Counter

# before або after
folder = os.path.dirname(os.path.abspath(__file__)) + "/" + sys.argv[1]

semgrep = json.load(open(folder + "/semgrep.json"))["results"]
print("SEMGREP", len(semgrep))
for x in semgrep:
    rule = x["check_id"].split(".")[-1]
    print(x["path"], x["start"]["line"], rule)

gitleaks = json.load(open(folder + "/gitleaks.json"))
print("\nGITLEAKS", len(gitleaks))
files = Counter(x["File"].replace("/src/", "", 1) for x in gitleaks)
for name, count in files.most_common():
    print(count, name)

# в одній бібліотеці може бути багато вразливостей, тому рахуємо по бібліотеках
libs = Counter()
for part in json.load(open(folder + "/trivy.json"))["Results"]:
    for x in part.get("Vulnerabilities", []):
        libs[x["PkgName"]] += 1
print("\nTRIVY", sum(libs.values()))
for name, count in libs.most_common():
    print(count, name)
