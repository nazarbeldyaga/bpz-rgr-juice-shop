# запуск регресійних тестів
# before - на коді до виправлень, after - на поточному
import os
import shutil
import subprocess
import sys

mode = sys.argv[1]
here = os.path.dirname(os.path.abspath(__file__))
project = os.path.abspath(here + "/../..")
code = project

if mode == "before":
    # беру чистий juice shop і кладу туди наші тести
    code = "/tmp/rgr-before"
    shutil.rmtree(code, ignore_errors=True)
    os.makedirs(code)
    subprocess.run("git archive v20.5.0 | tar -x -C " + code, shell=True, cwd=project, check=True)
    shutil.copytree(project + "/test/rgr", code + "/test/rgr")
    shutil.copytree(project + "/build", code + "/build")
    shutil.copytree(project + "/frontend/dist", code + "/frontend/dist")

result = subprocess.run([
    "docker", "run", "--rm", "--network", "none", "-u", str(os.getuid()),
    "-v", code + ":/app", "-v", project + "/node_modules:/app/node_modules", "-w", "/app", "node:24",
    "node", "--import", "./test/api/helpers/test-env.mjs", "--import", "tsx", "--test", "--test-force-exit",
    "--test-reporter=spec", "test/rgr/regression.test.ts",
], capture_output=True, text=True)

log = result.stdout + result.stderr
open(here + "/" + mode + ".txt", "w").write(log)

# на екран тільки результат, повний журнал у файлі
print("тести:", mode)
for line in log.split("failing tests:")[0].split("\n"):
    if "T-" in line and ("✔" in line or "✖" in line) or line.startswith(("ℹ pass", "ℹ fail")):
        print(line)
