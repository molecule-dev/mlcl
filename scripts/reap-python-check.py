"""Reap children orphaned by an mlcl check in the Linux contract harness."""

import ctypes
import os
import signal
import subprocess
import sys
import time
from pathlib import Path


PR_SET_CHILD_SUBREAPER = 36


def child_pids():
    try:
        children = Path(f"/proc/self/task/{os.getpid()}/children").read_text()
        return {int(pid) for pid in children.split()}
    except FileNotFoundError:
        # Linux kernels without the task's children file still expose PPID
        # in each process's stat. Never read its command line or environment.
        parent = str(os.getpid()).encode()
        direct = set()
        with os.scandir("/proc") as entries:
            for entry in entries:
                if not entry.name.isdecimal():
                    continue
                try:
                    with open(entry.path + "/stat", "rb") as stat:
                        fields = stat.read().rpartition(b")")[2].split(maxsplit=2)
                except (FileNotFoundError, ProcessLookupError, PermissionError):
                    continue
                if fields[1:2] == [parent]:
                    direct.add(int(entry.name))
        return direct


def reap_adopted_children(stop_signal, timeout):
    deadline = time.monotonic() + timeout
    signalled = set()
    while True:
        try:
            while os.waitpid(-1, os.WNOHANG)[0]:
                pass
        except ChildProcessError:
            return True
        # These are our own children. A PID cannot be reused until we reap it,
        # and a descendant adopted during this pass is picked up on the next one.
        children = child_pids()
        for pid in children - signalled:
            try:
                os.kill(pid, stop_signal)
            except ProcessLookupError:
                pass
        signalled = children
        if time.monotonic() >= deadline:
            return False
        time.sleep(0.02)


def main():
    # Adopt orphaned npm, uv, and Vite descendants in this command tree. PID 1
    # in a development container need not reap children of its own.
    libc = ctypes.CDLL(None, use_errno=True)
    if libc.prctl(PR_SET_CHILD_SUBREAPER, 1, 0, 0, 0) != 0:
        raise OSError(ctypes.get_errno(), "Could not enable Linux process reaping")

    child = subprocess.Popen(sys.argv[1:], start_new_session=True)

    def forward(sig, _frame):
        child.send_signal(sig)

    signal.signal(signal.SIGINT, forward)
    signal.signal(signal.SIGTERM, forward)
    status = child.wait()
    if not reap_adopted_children(signal.SIGTERM, 1) and not reap_adopted_children(
        signal.SIGKILL, 1
    ):
        print("Could not reap the Python check's remaining processes.", file=sys.stderr)
        return status or 1
    return status if status >= 0 else 128 - status


if __name__ == "__main__":
    raise SystemExit(main())
