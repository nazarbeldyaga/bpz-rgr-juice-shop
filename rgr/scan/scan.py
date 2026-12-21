import os
import subprocess
import sys

# before або after
folder = sys.argv[1]
image = "bkimminich/juice-shop:v20.5.0"
if len(sys.argv) > 2:
    image = sys.argv[2]

here = os.path.dirname(os.path.abspath(__file__))
project = os.path.abspath(here + "/../..")
os.makedirs(here + "/" + folder, exist_ok=True)


def run(name, command):
    print("запускаю", name)
    with open(here + "/" + folder + "/" + name + ".json", "w") as f:
        subprocess.run(command, stdout=f, stderr=subprocess.DEVNULL)


docker = ["docker", "run", "--rm", "-v", project + ":/src:ro", "-w", "/src"]

# код
run("semgrep", docker + [
    "semgrep/semgrep:1.189.0", "semgrep", "scan", "--json", "--metrics=off",
    "--config", "p/security-audit", "--config", "p/nodejs", "--config", "p/typescript",
    "--config", "p/javascript", "--config", "p/owasp-top-ten", "--config", "p/jwt",
    "--config", "rgr/scan/rules.yml",
    "--exclude", "test", "--exclude", "frontend", "--exclude", "rgr",
    "--exclude", "data/static", "--exclude", "vagrant", "--exclude", ".github", ".",
])

# секрети, самі значення в звіт не пишемо
run("gitleaks", docker + [
    "zricethezav/gitleaks:v8.30.1", "dir", "/src", "--redact",
    "--report-format", "json", "--report-path", "-",
])

# бібліотеки
subprocess.run(["docker", "save", image, "-o", "/tmp/juice.tar"])
run("trivy", [
    "docker", "run", "--rm", "-v", "/tmp/juice.tar:/juice.tar:ro", "-v", "trivy-cache:/root/.cache",
    "aquasec/trivy:0.77.0", "image", "--input", "/juice.tar", "--scanners", "vuln", "--format", "json",
])
os.remove("/tmp/juice.tar")
