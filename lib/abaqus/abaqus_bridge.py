"""First-party Abaqus bridge for dsh-engine-mode.

Run this inside the local Abaqus Python kernel so the plugin's native `cae_*` tools
(lib/capabilities/cae.mjs) can drive Abaqus over a local TCP socket. Original code;
no third-party packages (only the Python standard library + Abaqus' own modules).

Usage (from a normal shell with Abaqus on PATH):
    abaqus python abaqus_bridge.py --host 127.0.0.1 --port 48152
or launch it from the Abaqus CAE Python console.

Protocol: one JSON request per line {id, cmd, args}; one JSON response per line
{id, ok, ...}. Commands: ping, model_info, run_python, submit_job, job_status, odb_summary.
"""

import argparse
import json
import socket
import sys
import traceback


def _mdb():
    from abaqus import mdb  # provided by the Abaqus kernel
    return mdb


def handle(cmd, args):
    if cmd == "ping":
        return {"ok": True, "pong": True}

    if cmd == "model_info":
        mdb = _mdb()
        models = list(mdb.models.keys())
        parts = {}
        for name in models:
            try:
                parts[name] = list(mdb.models[name].parts.keys())
            except Exception:
                parts[name] = []
        return {"ok": True, "models": models, "parts": parts}

    if cmd == "run_python":
        mdb = _mdb()
        code = str(args.get("code", ""))
        scope = {"__name__": "__dsh_bridge__", "mdb": mdb}
        exec(compile(code, "<dsh_bridge>", "exec"), scope)
        return {"ok": True, "executed": True}

    if cmd == "submit_job":
        mdb = _mdb()
        script = str(args.get("script", ""))
        job_name = str(args.get("job") or "EngineJob")
        scope = {"__name__": "__dsh_bridge__", "mdb": mdb}
        if script.strip():
            exec(compile(script, "<dsh_bridge_job>", "exec"), scope)
        if job_name in mdb.jobs:
            job = mdb.jobs[job_name]
        else:
            model_names = list(mdb.models.keys())
            if not model_names:
                return {"ok": False, "error": "no model in mdb to submit"}
            job = mdb.Job(name=job_name, model=model_names[-1])
        job.submit()
        return {"ok": True, "job": job_name}

    if cmd == "job_status":
        mdb = _mdb()
        job_name = str(args.get("job", ""))
        if job_name not in mdb.jobs:
            return {"ok": False, "error": "unknown job: %s" % job_name}
        return {"ok": True, "job": job_name, "status": mdb.jobs[job_name].status}

    if cmd == "odb_summary":
        from odbAccess import openOdb
        job = str(args.get("job", ""))
        path = job if job.endswith(".odb") else (job + ".odb")
        odb = openOdb(path, readOnly=True)
        try:
            steps = {}
            for step_name in odb.steps.keys():
                steps[step_name] = len(odb.steps[step_name].frames)
            return {"ok": True, "steps": steps}
        finally:
            odb.close()

    return {"ok": False, "error": "unknown command: %s" % cmd}


def _read_line(conn):
    data = b""
    while b"\n" not in data:
        chunk = conn.recv(65536)
        if not chunk:
            break
        data += chunk
    return data.split(b"\n", 1)[0]


def serve(host, port):
    server = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    server.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    server.bind((host, port))
    server.listen(4)
    sys.stderr.write("abaqus_bridge listening on %s:%s\n" % (host, port))
    while True:
        conn, _ = server.accept()
        try:
            line = _read_line(conn).decode("utf-8")
            if not line.strip():
                continue
            request = json.loads(line)
            try:
                response = handle(request.get("cmd"), request.get("args") or {})
            except Exception:
                response = {"ok": False, "error": traceback.format_exc()}
            response["id"] = request.get("id")
            conn.sendall((json.dumps(response) + "\n").encode("utf-8"))
        except Exception:
            try:
                conn.sendall((json.dumps({"ok": False, "error": traceback.format_exc()}) + "\n").encode("utf-8"))
            except Exception:
                pass
        finally:
            conn.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="dsh-engine-mode Abaqus bridge")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=48152)
    parsed = parser.parse_args()
    serve(parsed.host, parsed.port)
