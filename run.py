"""Start the CareRoute API and web app together. Use ./run. Press Ctrl+C to stop both."""

import os
import shutil
import socket
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
BACKEND = ROOT / "backend"
FRONTEND = ROOT / "frontend"
WINDOWS = os.name == "nt"
VENV_PYTHON = BACKEND / ".venv" / ("Scripts/python.exe" if WINDOWS else "bin/python")
VITE = FRONTEND / "node_modules" / "vite" / "bin" / "vite.js"
WEB_PORT = 5173


def api_port() -> int:
    value = os.environ.get("PORT", "")
    env_file = ROOT / ".env"
    if not value and env_file.exists():
        for line in env_file.read_text(encoding="utf-8").splitlines():
            if line.startswith("PORT="):
                value = line.split("=", 1)[1].strip()
    return int(value) if value.isdigit() else 8000


def in_use(port: int) -> bool:
    try:
        with socket.create_connection(("localhost", port), timeout=0.5):
            return True
    except OSError:
        return False


def free_port(preferred: int) -> int:
    """The preferred port, or the next free one if another program holds it."""
    for port in range(preferred, preferred + 20):
        if not in_use(port):
            if port != preferred:
                print(f"Port {preferred} sedang dipakai program lain, memakai {port}.", flush=True)
            return port
    sys.exit(f"Tidak ada port kosong di sekitar {preferred}.")


def setup() -> None:
    """Install anything that is missing. Does nothing on later runs."""
    node, npm = shutil.which("node"), shutil.which("npm")
    if not node or not npm:
        sys.exit("Node.js tidak ditemukan. Pasang dari https://nodejs.org lalu jalankan ./run lagi.")

    if not VENV_PYTHON.exists():
        print("Menyiapkan lingkungan Python (hanya sekali)...", flush=True)
        subprocess.run([sys.executable, "-m", "venv", str(BACKEND / ".venv")], check=True)
    if subprocess.run([str(VENV_PYTHON), "-c", "import fastapi, uvicorn, dotenv, httpx"],
                      capture_output=True).returncode != 0:
        print("Memasang dependensi backend...", flush=True)
        subprocess.run([str(VENV_PYTHON), "-m", "pip", "install", "-r", "requirements.txt"], cwd=BACKEND, check=True)

    if not VITE.exists():
        print("Memasang dependensi frontend...", flush=True)
        subprocess.run([npm, "install"], cwd=FRONTEND, check=True)
    if not (ROOT / ".env").exists():
        shutil.copyfile(ROOT / ".env.example", ROOT / ".env")
        print("File .env dibuat dari .env.example. Isi kunci API di sana lalu jalankan ./run lagi.", flush=True)


def stop(process: subprocess.Popen) -> None:
    if process.poll() is not None:
        return
    if WINDOWS:  # also ends child processes
        subprocess.run(["taskkill", "/PID", str(process.pid), "/T", "/F"], capture_output=True)
    else:
        process.terminate()
    process.wait(timeout=10)


def main() -> int:
    setup()
    port, web_port = free_port(api_port()), free_port(WEB_PORT)

    env = {**os.environ, "PYTHONUNBUFFERED": "1", "PORT": str(port)}
    web_env = {**env, "API_PROXY_TARGET": f"http://127.0.0.1:{port}"}
    processes = []
    try:
        api = subprocess.Popen([str(VENV_PYTHON), "-m", "app"], cwd=BACKEND, env=env)
        processes.append(api)
        deadline = time.monotonic() + 30
        while not in_use(port):
            if api.poll() is not None or time.monotonic() > deadline:
                print("API gagal menyala. Lihat pesan di atas.")
                return 1
            time.sleep(0.3)
        processes.append(subprocess.Popen(
            [shutil.which("node"), str(VITE), "--strictPort", "--port", str(web_port)], cwd=FRONTEND, env=web_env))
        print(f"\nCareRoute: http://localhost:{web_port}   (API: http://127.0.0.1:{port})\nCtrl+C untuk berhenti.\n",
              flush=True)
        while all(p.poll() is None for p in processes):
            time.sleep(0.5)
        print("Salah satu server berhenti, jadi keduanya dimatikan. Lihat pesan di atas.")
        return 1
    except KeyboardInterrupt:
        print("\nMenghentikan server...")
        return 0
    finally:
        for process in processes:
            stop(process)


if __name__ == "__main__":
    sys.exit(main())
