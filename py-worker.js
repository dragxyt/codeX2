/* Runs real Python (Pyodide) off the main thread so a runaway loop can be stopped. */
importScripts('pyodide/pyodide.js');
const HARNESS = `
import sys, io, ast, json, os, shutil, builtins, random

class NeedInput(BaseException):
    pass

class Capped(io.StringIO):
    def write(self, s):
        if self.tell() > 20000:
            raise RuntimeError("too much output")
        return super().write(s)

def _simple(v):
    return not (callable(v) or type(v).__name__ == "module")

def run(payload):
    p = json.loads(payload)
    folder = "/tmp/work"
    os.chdir("/tmp")
    shutil.rmtree(folder, ignore_errors=True)
    os.makedirs(folder)
    os.chdir(folder)
    if folder not in sys.path:
        sys.path.insert(0, folder)
    for f in p["files"]:
        with open(f["name"], "w") as h:
            h.write(f["code"])
        sys.modules.pop(f["name"][:-3], None)
    random.seed(p["seed"])
    name, src = p["main"], p["source"]
    out, answers, trace = Capped(), list(p["inputs"]), []
    state = {"need": None, "last": None}
    seen = {}

    def fake_input(prompt=""):
        print(prompt, end="")
        if answers:
            v = answers.pop(0)
            print(v)
            return v
        state["need"] = str(prompt)
        raise NeedInput()

    def guard():
        if state["need"] is not None:
            raise NeedInput()

    builtins.input = fake_input
    builtins._cs_guard = guard

    def tracer(frame, event, arg):
        if frame.f_code.co_filename != name:
            return None
        if event in ("line", "return"):
            if state["last"] is not None and len(trace) < 400:
                shown = {}
                for k, v in list(frame.f_locals.items()):
                    if not k.startswith("__") and _simple(v):
                        try:
                            shown[k] = repr(v)[:60]
                        except Exception:
                            pass
                        seen.setdefault(k, set()).add(shown.get(k))
                trace.append({"line": state["last"], "vars": shown, "out": out.tell()})
            state["last"] = frame.f_lineno if event == "line" else None
        return tracer

    ns = {"__name__": "__main__", "__builtins__": builtins}
    result = {"error": None, "need": None, "checks": []}
    old = sys.stdout, sys.stderr
    sys.stdout = sys.stderr = out
    try:
        tree = ast.parse(src, name)
        for node in ast.walk(tree):
            if isinstance(node, ast.ExceptHandler) and (node.type is None or getattr(node.type, "id", "") == "BaseException"):
                call = ast.Expr(ast.Call(ast.Name("_cs_guard", ast.Load()), [], []))
                node.body.insert(0, ast.copy_location(call, node.body[0]))
        ast.fix_missing_locations(tree)
        code = compile(tree, name, "exec")
        sys.settrace(tracer)
        try:
            exec(code, ns)
        finally:
            sys.settrace(None)
    except NeedInput:
        result["need"] = state["need"]
    except SystemExit:
        pass
    except BaseException as e:
        line = getattr(e, "lineno", None) if isinstance(e, SyntaxError) else None
        tb = e.__traceback__
        while tb:
            if tb.tb_frame.f_code.co_filename == name:
                line = tb.tb_lineno
            tb = tb.tb_next
        msg = e.msg if isinstance(e, SyntaxError) else str(e)
        result["error"] = {"type": type(e).__name__, "msg": msg, "line": line}
    finally:
        sys.stdout, sys.stderr = old

    result["out"] = out.getvalue()
    result["trace"] = trace
    if not result["error"] and result["need"] is None:
        for expr in p["checks"]:
            env = dict(ns)
            env["_out"] = result["out"]
            env["_src"] = src
            env["_seen"] = lambda k, v: repr(v) in seen.get(k, set())
            sys.stdout = io.StringIO()
            try:
                result["checks"].append(bool(eval(expr, env)))
            except BaseException:
                result["checks"].append(False)
            finally:
                sys.stdout = old[0]
    return json.dumps(result)
`;
let run;
const ready = (async () => {
  const py = await loadPyodide({ indexURL: new URL('pyodide/', self.location.href).href });
  py.runPython(HARNESS);
  run = py.globals.get('run');
  postMessage({ ready: true });
})().catch(e => postMessage({ failed: String(e) }));
onmessage = async e => {
  await ready;
  try { postMessage({ id: e.data.id, result: JSON.parse(run(JSON.stringify(e.data))) }); }
  catch (err) { postMessage({ id: e.data.id, result: { out: '', trace: [], checks: [], need: null, error: { type: 'RunnerError', msg: String(err).slice(-200), line: null } } }); }
};
